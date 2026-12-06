import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server-auth';
import { sendPurchaseNotificationEmails } from '@/lib/server-notifications';

export async function POST(request: Request) {
  const authCheck = await verifyAdminRequest(request);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  try {
    const body = (await request.json()) as { emails?: string[] };
    const emails = Array.isArray(body.emails) ? body.emails : [];
    if (emails.length === 0) {
      return NextResponse.json(
        { error: 'Agrega al menos un correo electrónico antes de enviar una prueba.' },
        { status: 400 }
      );
    }

    if (!process.env.RESEND_API_KEY?.trim()) {
      return NextResponse.json(
        {
          error: 'RESEND_NOT_CONFIGURED',
          message:
            'Los correos quedaron guardados en Firestore. Para envío automático de emails, agrega RESEND_API_KEY en Cloud Run (gratis en resend.com) o habilita la extensión Firebase Trigger Email.',
        },
        { status: 503 }
      );
    }

    const result = await sendPurchaseNotificationEmails({
      recipients: emails,
      payload: {
        orderId: `test_${Date.now().toString().slice(-6)}`,
        itemTitle: 'Correo de Prueba — Maso Games Logística',
        quantity: 1,
        totalAmountClp: 49990,
        buyerName: 'Cliente de Prueba',
        buyerEmail: 'cliente@ejemplo.cl',
        shippingMethodName: 'Despacho Región Metropolitana',
        shippingAddressText: 'Av. Providencia 1234, Santiago, Chile',
        mpPaymentId: 'TEST-123456789',
      },
    });

    if (!result.sentViaResend) {
      return NextResponse.json(
        { error: result.error || 'No se pudo enviar el correo de prueba.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, recipientsCount: emails.length });
  } catch (err) {
    console.error('Test notification error:', err);
    return NextResponse.json(
      { error: 'Error al enviar correo de prueba.' },
      { status: 500 }
    );
  }
}
