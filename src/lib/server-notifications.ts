/**
 * Dispatches purchase-completed email notifications to all emails configured in
 * Firestore `settings/logistics.notificationEmails`.
 *
 * Supports:
 * 1. Resend HTTP API (set `RESEND_API_KEY` + optional `NOTIFICATION_FROM_EMAIL` on Cloud Run)
 * 2. Firestore `mail` collection (compatible with Firebase Trigger Email extension)
 */

export interface PurchaseNotificationPayload {
  orderId: string;
  itemTitle: string;
  quantity: number;
  totalAmountClp: number;
  buyerName: string;
  buyerEmail: string;
  shippingMethodName?: string;
  shippingAddressText?: string;
  mpPaymentId?: string;
}

function formatClp(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-CL')} CLP`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendPurchaseNotificationEmails(params: {
  recipients: string[];
  payload: PurchaseNotificationPayload;
  projectId?: string;
  gcpToken?: string | null;
}): Promise<{ sentViaResend: boolean; queuedInFirestore: boolean; error?: string }> {
  const cleanRecipients = Array.from(
    new Set(
      params.recipients
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@'))
    )
  );

  if (cleanRecipients.length === 0) {
    return { sentViaResend: false, queuedInFirestore: false };
  }

  const { payload } = params;
  const safeOrderId = escapeHtml(payload.orderId);
  const safeItemTitle = escapeHtml(payload.itemTitle);
  const safeBuyerName = escapeHtml(payload.buyerName);
  const safeBuyerEmail = escapeHtml(payload.buyerEmail);
  const safeShippingMethod = payload.shippingMethodName
    ? escapeHtml(payload.shippingMethodName)
    : '';
  const safeAddress = payload.shippingAddressText
    ? escapeHtml(payload.shippingAddressText)
    : '';
  const safeMpId = payload.mpPaymentId ? escapeHtml(payload.mpPaymentId) : '';

  const subject = `🎮 Nueva compra completada #${payload.orderId.slice(0, 10)} — ${formatClp(payload.totalAmountClp)}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #111827;">
      <div style="background: #23272e; color: #ffffff; padding: 20px; border-radius: 10px 10px 0 0;">
        <h2 style="margin: 0; font-size: 20px;">
          <span style="color: #dc2626;">Maso</span> games — Compra Completada
        </h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #cbd5e1;">
          Orden #${safeOrderId}
        </p>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; padding: 20px; border-radius: 0 0 10px 10px;">
        <p style="margin-top: 0;">Se ha confirmado un nuevo pago aprobado mediante <strong>MercadoPago</strong>:</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #64748b;">Artículo:</td><td style="padding: 6px 0; font-weight: bold;">${safeItemTitle} (×${payload.quantity})</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Total Pagado:</td><td style="padding: 6px 0; font-weight: bold; color: #059669;">${formatClp(payload.totalAmountClp)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Comprador:</td><td style="padding: 6px 0;">${safeBuyerName} (${safeBuyerEmail})</td></tr>
          ${safeShippingMethod ? `<tr><td style="padding: 6px 0; color: #64748b;">Envío:</td><td style="padding: 6px 0;">${safeShippingMethod}</td></tr>` : ''}
          ${safeAddress ? `<tr><td style="padding: 6px 0; color: #64748b;">Dirección:</td><td style="padding: 6px 0;">${safeAddress}</td></tr>` : ''}
          ${safeMpId ? `<tr><td style="padding: 6px 0; color: #64748b;">ID MercadoPago:</td><td style="padding: 6px 0; font-family: monospace;">${safeMpId}</td></tr>` : ''}
        </table>
        <p style="margin-top: 18px; font-size: 12px; color: #64748b;">
          Ingresa al módulo <strong>Logística y Pedidos</strong> en el panel de administración para preparar el despacho e imprimir la etiqueta.
        </p>
      </div>
    </div>
  `;

  let sentViaResend = false;
  let queuedInFirestore = false;
  let error: string | undefined;

  // 1. Send directly via Resend API if RESEND_API_KEY is configured
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.NOTIFICATION_FROM_EMAIL?.trim() || 'Maso games <onboarding@resend.dev>';

  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: cleanRecipients,
          subject,
          html,
        }),
        cache: 'no-store',
      });
      if (res.ok) {
        sentViaResend = true;
      } else {
        const errBody = await res.text();
        error = `Resend HTTP ${res.status}: ${errBody}`;
        console.error('Resend notification error:', error);
      }
    } catch (e) {
      error = e instanceof Error ? e.message : 'Resend request failed';
    }
  }

  // 2. Also enqueue in Firestore `mail` collection (Firebase Trigger Email extension support)
  if (params.projectId && params.gcpToken) {
    try {
      const mailRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          params.projectId
        )}/databases/(default)/documents/mail`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${params.gcpToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              to: {
                arrayValue: {
                  values: cleanRecipients.map((email) => ({ stringValue: email })),
                },
              },
              message: {
                mapValue: {
                  fields: {
                    subject: { stringValue: subject },
                    html: { stringValue: html },
                  },
                },
              },
              createdAt: { integerValue: String(Date.now()) },
            },
          }),
          cache: 'no-store',
        }
      );
      if (mailRes.ok) queuedInFirestore = true;
    } catch {
      // Non-fatal
    }
  }

  return { sentViaResend, queuedInFirestore, error };
}
