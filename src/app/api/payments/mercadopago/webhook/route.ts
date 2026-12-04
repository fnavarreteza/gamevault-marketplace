import { NextResponse } from 'next/server';

/**
 * Fetches a Google Cloud service account access token from the Cloud Run metadata server
 * so the webhook can update Firestore orders & inventory securely without a static JSON key.
 */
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

    if (payment.status === 'approved') {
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

      // Update listing stock or auction status
      const listingId = payment.metadata?.listing_id;
      const orderType = payment.metadata?.order_type;
      const qty = Number(payment.metadata?.quantity) || 1;

      if (listingId) {
        const lRes = await fetch(`${baseDocUrl}/listings/${encodeURIComponent(listingId)}`, {
          headers: { Authorization: `Bearer ${gcpToken}` },
          cache: 'no-store',
        });

        if (lRes.ok) {
          const lDoc = (await lRes.json()) as {
            fields?: { stock?: { integerValue?: string } };
          };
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
            const currentStock = Number(lDoc.fields?.stock?.integerValue ?? 1);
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
    } else if (payment.status === 'rejected' || payment.status === 'cancelled') {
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
              status: { stringValue: 'CANCELLED' },
              mpPaymentId: { stringValue: String(payment.id) },
              updatedAt: { integerValue: String(now) },
            },
          }),
        }
      );
    }

    return NextResponse.json({ received: true, status: payment.status });
  } catch (err) {
    console.error('MercadoPago webhook error:', err);
    return NextResponse.json({ received: true });
  }
}
