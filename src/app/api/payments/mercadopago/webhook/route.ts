import { NextResponse } from 'next/server';
import { sendPurchaseNotificationEmails } from '@/lib/server-notifications';

interface FsField {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  mapValue?: { fields?: Record<string, FsField> };
  arrayValue?: { values?: FsField[] };
}

function fsNum(f?: FsField): number {
  if (!f) return 0;
  if (typeof f.doubleValue === 'number') return f.doubleValue;
  if (typeof f.integerValue === 'string') return Number(f.integerValue);
  return 0;
}

function fsStr(f?: FsField): string {
  return f?.stringValue ?? '';
}

async function getCloudRunAccessToken(): Promise<string | null> {
  try {
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      {
        headers: { 'Metadata-Flavor': 'Google' },
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string };
    return json.access_token ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const mpAccessToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (!mpAccessToken || !projectId) {
    return NextResponse.json({ received: true, skipped: 'not_configured' });
  }

  try {
    const url = new URL(request.url);
    const body = (await request.json().catch(() => ({}))) as {
      type?: string;
      topic?: string;
      data?: { id?: string | number };
      id?: string | number;
    };

    const topic = body.type || body.topic || url.searchParams.get('type') || url.searchParams.get('topic');
    const paymentId =
      body.data?.id ||
      body.id ||
      url.searchParams.get('data.id') ||
      url.searchParams.get('id');

    if (topic !== 'payment' || !paymentId) {
      return NextResponse.json({ received: true, ignored: true });
    }

    // 1. Verify payment directly with MercadoPago API
    const mpRes = await fetch(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(paymentId))}`,
      {
        headers: { Authorization: `Bearer ${mpAccessToken}` },
        cache: 'no-store',
      }
    );

    if (!mpRes.ok) {
      console.error('MercadoPago payment lookup failed:', mpRes.status);
      return NextResponse.json({ received: true });
    }

    const payment = (await mpRes.json()) as {
      id: number | string;
      status: string;
      currency_id?: string;
      transaction_amount?: number;
      external_reference?: string;
      metadata?: {
        listing_id?: string;
        order_type?: string;
        quantity?: number;
      };
    };

    const orderId = payment.external_reference;
    if (!orderId) {
      return NextResponse.json({ received: true });
    }

    const gcpToken = await getCloudRunAccessToken();
    if (!gcpToken) {
      console.warn('MercadoPago webhook: no Cloud Run metadata token available.');
      return NextResponse.json({ received: true });
    }

    const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents`;
    const now = Date.now();

    // Fetch existing order doc to inspect stockReserved & buyer/item details
    const orderRes = await fetch(`${baseDocUrl}/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${gcpToken}` },
      cache: 'no-store',
    });
    const orderDoc = orderRes.ok
      ? ((await orderRes.json()) as { fields?: Record<string, FsField> })
      : null;
    const of = orderDoc?.fields ?? {};
    const prevStatus = fsStr(of.status);
    const wasStockReserved = Boolean(of.stockReserved?.booleanValue);
    const listingId = fsStr(of.listingId) || payment.metadata?.listing_id || '';
    const orderType = fsStr(of.orderType) || payment.metadata?.order_type || 'BUY_NOW';
    const qty = fsNum(of.quantity) || Number(payment.metadata?.quantity) || 1;

    if (payment.status === 'approved') {
      const expectedTotal = Math.round(fsNum(of.totalAmount));
      const paidAmount = Math.round(Number(payment.transaction_amount ?? 0));
      const paidCurrency = (payment.currency_id || '').toUpperCase();

      if (
        expectedTotal > 0 &&
        (paidCurrency !== 'CLP' || paidAmount < expectedTotal - 1)
      ) {
        console.error(
          `MercadoPago amount/currency mismatch for order ${orderId}: expected ${expectedTotal} CLP, got ${paidAmount} ${paidCurrency}`
        );
        return NextResponse.json({ received: true, rejected: 'amount_mismatch' });
      }

      if (prevStatus !== 'PAID') {
        // Mark order PAID
        await fetch(
          `${baseDocUrl}/orders/${encodeURIComponent(
            orderId
          )}?updateMask.fieldPaths=status&updateMask.fieldPaths=mpPaymentId&updateMask.fieldPaths=updatedAt`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${gcpToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              fields: {
                status: { stringValue: 'PAID' },
                mpPaymentId: { stringValue: String(payment.id) },
                updatedAt: { integerValue: String(now) },
              },
            }),
          }
        );

        // Decrement stock ONLY if not already reserved at preference creation
        if (listingId && !wasStockReserved) {
          const lRes = await fetch(`${baseDocUrl}/listings/${encodeURIComponent(listingId)}`, {
            headers: { Authorization: `Bearer ${gcpToken}` },
            cache: 'no-store',
          });
          if (lRes.ok) {
            const lDoc = (await lRes.json()) as { fields?: Record<string, FsField> };
            if (orderType === 'AUCTION_WIN') {
              await fetch(
                `${baseDocUrl}/listings/${encodeURIComponent(
                  listingId
                )}?updateMask.fieldPaths=status&updateMask.fieldPaths=auctionOrderCreated&updateMask.fieldPaths=updatedAt`,
                {
                  method: 'PATCH',
                  headers: {
                    Authorization: `Bearer ${gcpToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    fields: {
                      status: { stringValue: 'SOLD' },
                      auctionOrderCreated: { booleanValue: true },
                      updatedAt: { integerValue: String(now) },
                    },
                  }),
                }
              );
            } else {
              const currentStock = fsNum(lDoc.fields?.stock);
              const nextStock = Math.max(0, currentStock - qty);
              await fetch(
                `${baseDocUrl}/listings/${encodeURIComponent(
                  listingId
                )}?updateMask.fieldPaths=stock&updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`,
                {
                  method: 'PATCH',
                  headers: {
                    Authorization: `Bearer ${gcpToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    fields: {
                      stock: { integerValue: String(nextStock) },
                      status: { stringValue: nextStock === 0 ? 'SOLD' : 'ACTIVE' },
                      updatedAt: { integerValue: String(now) },
                    },
                  }),
                }
              );
            }
          }
        }

        // Send purchase-completed notification emails to all configured logistics recipients
        const logRes = await fetch(`${baseDocUrl}/settings/logistics`, {
          headers: { Authorization: `Bearer ${gcpToken}` },
          cache: 'no-store',
        });
        if (logRes.ok) {
          const logDoc = (await logRes.json()) as { fields?: Record<string, FsField> };
          const recipients = (logDoc.fields?.notificationEmails?.arrayValue?.values ?? [])
            .map((v) => fsStr(v))
            .filter(Boolean);

          if (recipients.length > 0) {
            const addr = of.shippingAddress?.mapValue?.fields ?? {};
            const addressText = [
              fsStr(addr.street),
              fsStr(addr.city),
              fsStr(addr.state),
              fsStr(addr.country),
            ]
              .filter(Boolean)
              .join(', ');

            await sendPurchaseNotificationEmails({
              recipients,
              projectId,
              gcpToken,
              payload: {
                orderId,
                itemTitle:
                  fsStr(of.listingTitle?.mapValue?.fields?.es) ||
                  fsStr(of.listingTitle?.mapValue?.fields?.en) ||
                  'Artículo Maso Games',
                quantity: qty,
                totalAmountClp: fsNum(of.totalAmount),
                buyerName: fsStr(of.buyerName) || 'Comprador',
                buyerEmail: fsStr(of.buyerEmail),
                shippingMethodName: fsStr(of.shippingMethodName),
                shippingAddressText: addressText,
                mpPaymentId: String(payment.id),
              },
            });
          }
        }
      }
    } else if (
      (payment.status === 'rejected' || payment.status === 'cancelled') &&
      prevStatus === 'PENDING_PAYMENT'
    ) {
      // Cancel order & restore reserved stock immediately
      await fetch(
        `${baseDocUrl}/orders/${encodeURIComponent(
          orderId
        )}?updateMask.fieldPaths=status&updateMask.fieldPaths=mpPaymentId&updateMask.fieldPaths=cancelReason&updateMask.fieldPaths=updatedAt`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${gcpToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              status: { stringValue: 'CANCELLED' },
              mpPaymentId: { stringValue: String(payment.id) },
              cancelReason: { stringValue: `Pago ${payment.status} en MercadoPago` },
              updatedAt: { integerValue: String(now) },
            },
          }),
        }
      );

      if (listingId && wasStockReserved) {
        const lRes = await fetch(`${baseDocUrl}/listings/${encodeURIComponent(listingId)}`, {
          headers: { Authorization: `Bearer ${gcpToken}` },
          cache: 'no-store',
        });
        if (lRes.ok) {
          const lDoc = (await lRes.json()) as { fields?: Record<string, FsField> };
          if (orderType === 'AUCTION_WIN') {
            await fetch(
              `${baseDocUrl}/listings/${encodeURIComponent(
                listingId
              )}?updateMask.fieldPaths=status&updateMask.fieldPaths=auctionOrderCreated&updateMask.fieldPaths=updatedAt`,
              {
                method: 'PATCH',
                headers: {
                  Authorization: `Bearer ${gcpToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  fields: {
                    status: { stringValue: 'ENDED' },
                    auctionOrderCreated: { booleanValue: false },
                    updatedAt: { integerValue: String(now) },
                  },
                }),
              }
            );
          } else {
            const restoredStock = fsNum(lDoc.fields?.stock) + qty;
            await fetch(
              `${baseDocUrl}/listings/${encodeURIComponent(
                listingId
              )}?updateMask.fieldPaths=stock&updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`,
              {
                method: 'PATCH',
                headers: {
                  Authorization: `Bearer ${gcpToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  fields: {
                    stock: { integerValue: String(restoredStock) },
                    status: { stringValue: 'ACTIVE' },
                    updatedAt: { integerValue: String(now) },
                  },
                }),
              }
            );
          }
        }
      }
    }

    return NextResponse.json({ received: true, status: payment.status });
  } catch (err) {
    console.error('MercadoPago webhook error:', err);
    return NextResponse.json({ received: true });
  }
}
