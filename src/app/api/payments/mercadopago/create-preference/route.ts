import { NextResponse } from 'next/server';
import { verifyUserRequest } from '@/lib/server-auth';
import { ShippingAddress } from '@/types/marketplace';

interface FirestoreField {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  mapValue?: { fields?: Record<string, FirestoreField> };
  arrayValue?: { values?: FirestoreField[] };
}

function readNumber(field?: FirestoreField): number {
  if (!field) return 0;
  if (typeof field.doubleValue === 'number') return field.doubleValue;
  if (typeof field.integerValue === 'string') return Number(field.integerValue);
  return 0;
}

function readString(field?: FirestoreField): string {
  return field?.stringValue ?? '';
}

export async function POST(request: Request) {
  const userCheck = await verifyUserRequest(request);
  if (!userCheck.ok) {
    return NextResponse.json({ error: userCheck.error }, { status: userCheck.status });
  }

  const mpAccessToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!mpAccessToken) {
    return NextResponse.json(
      {
        error: 'MERCADOPAGO_NOT_CONFIGURED',
        message:
          'MercadoPago no está configurado en el servidor. Configura MERCADOPAGO_ACCESS_TOKEN con ./deploy/06-set-api-keys.sh (o en .env.local).',
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      listingId?: string;
      orderType?: 'BUY_NOW' | 'AUCTION_WIN';
      quantity?: number;
      shippingMethodId?: string;
      shippingAddress?: ShippingAddress;
    };

    const listingId = (body.listingId || '').trim();
    const orderType = body.orderType === 'AUCTION_WIN' ? 'AUCTION_WIN' : 'BUY_NOW';
    const quantity = orderType === 'AUCTION_WIN' ? 1 : Math.floor(Number(body.quantity) || 1);
    const shippingAddress = body.shippingAddress;

    if (!listingId || quantity < 1 || !shippingAddress?.fullName || !shippingAddress?.street) {
      return NextResponse.json(
        { error: 'Datos de compra o dirección de envío incompletos.' },
        { status: 400 }
      );
    }

    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    if (!projectId) {
      return NextResponse.json({ error: 'Firebase no configurado.' }, { status: 503 });
    }

    // 1. Read authoritative listing from Firestore
    const listingRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/listings/${encodeURIComponent(listingId)}`,
      { cache: 'no-store' }
    );

    if (!listingRes.ok) {
      return NextResponse.json({ error: 'Artículo no encontrado.' }, { status: 404 });
    }

    const listingDoc = (await listingRes.json()) as {
      fields?: Record<string, FirestoreField>;
    };
    const f = listingDoc.fields ?? {};

    const listingType = readString(f.listingType);
    const status = readString(f.status);
    const titleEs =
      readString(f.title?.mapValue?.fields?.es) ||
      readString(f.title?.mapValue?.fields?.en) ||
      'Artículo Maso Games';
    const titleEn = readString(f.title?.mapValue?.fields?.en) || titleEs;
    const firstImage = readString(f.images?.arrayValue?.values?.[0]);

    let unitPriceClp = 0;

    if (orderType === 'BUY_NOW') {
      const stock = readNumber(f.stock);
      if (listingType !== 'BUY_NOW' || status !== 'ACTIVE' || stock < quantity) {
        return NextResponse.json(
          { error: 'Stock insuficiente o artículo ya no disponible.' },
          { status: 409 }
        );
      }
      unitPriceClp = Math.round(readNumber(f.price));
    } else {
      const highestBidderId = readString(f.highestBidderId);
      const auctionOrderCreated = Boolean(f.auctionOrderCreated?.booleanValue);
      const auctionEndTime = readNumber(f.auctionEndTime);
      const isEnded = status === 'ENDED' || auctionEndTime <= Date.now();

      if (
        listingType !== 'AUCTION' ||
        !isEnded ||
        highestBidderId !== userCheck.uid ||
        auctionOrderCreated
      ) {
        return NextResponse.json(
          { error: 'No estás habilitado para pagar esta subasta.' },
          { status: 403 }
        );
      }
      unitPriceClp = Math.round(readNumber(f.currentBid) || readNumber(f.startingBid));
    }

    if (unitPriceClp <= 0) {
      return NextResponse.json({ error: 'Precio inválido.' }, { status: 400 });
    }

    // Load admin payment & logistics settings from Firestore (fallback to defaults if not created yet)
    const [payRes, logRes] = await Promise.all([
      fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/settings/payments`,
        { cache: 'no-store' }
      ),
      fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/settings/logistics`,
        { cache: 'no-store' }
      ),
    ]);

    let mpStatementDescriptor = 'MASO GAMES';
    let mpMaxInstallments = 6;
    let mpBinaryMode = false;
    let mpExcludeCash = false;
    let mpMode: 'sandbox' | 'production' = mpAccessToken.startsWith('TEST-')
      ? 'sandbox'
      : 'production';

    if (payRes.ok) {
      const pDoc = (await payRes.json()) as { fields?: Record<string, FirestoreField> };
      const pf = pDoc.fields ?? {};
      if (pf.enabled?.booleanValue === false) {
        return NextResponse.json(
          { error: 'Los pagos con MercadoPago están temporalmente deshabilitados por el administrador.' },
          { status: 503 }
        );
      }
      if (readString(pf.statementDescriptor)) {
        mpStatementDescriptor = readString(pf.statementDescriptor);
      }
      if (readNumber(pf.maxInstallments) > 0) {
        mpMaxInstallments = Math.min(24, Math.max(1, Math.round(readNumber(pf.maxInstallments))));
      }
      mpBinaryMode = Boolean(pf.binaryMode?.booleanValue);
      mpExcludeCash = Boolean(pf.excludeCashPayments?.booleanValue);
      if (readString(pf.mode) === 'production' || readString(pf.mode) === 'sandbox') {
        mpMode = readString(pf.mode) as 'sandbox' | 'production';
      }
    }

    const subtotalClp = unitPriceClp * quantity;
    let shippingCostClp = 0;
    let shippingMethodName = 'Despacho Estándar';

    if (logRes.ok) {
      const lDoc = (await logRes.json()) as { fields?: Record<string, FirestoreField> };
      const lf = lDoc.fields ?? {};
      const freeEnabled = Boolean(lf.freeShippingEnabled?.booleanValue);
      const freeThreshold = readNumber(lf.freeShippingThresholdClp);
      const rawMethods = lf.methods?.arrayValue?.values ?? [];
      const matched =
        rawMethods.find(
          (v) => readString(v.mapValue?.fields?.id) === body.shippingMethodId
        ) ?? rawMethods[0];
      if (matched?.mapValue?.fields) {
        const mf = matched.mapValue.fields;
        shippingMethodName = readString(mf.name) || shippingMethodName;
        const isPickup = Boolean(mf.isPickup?.booleanValue);
        const rawCost = Math.round(readNumber(mf.costClp));
        shippingCostClp =
          isPickup || (freeEnabled && subtotalClp >= freeThreshold) ? 0 : rawCost;
      }
    }

    const totalAmountClp = subtotalClp + shippingCostClp;
    const orderId = `mp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Resolve site origin for MercadoPago redirect URLs & webhook
    const reqUrl = new URL(request.url);
    const proto = request.headers.get('x-forwarded-proto') || reqUrl.protocol.replace(':', '');
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || reqUrl.host;
    const origin = `${proto}://${host}`;
    const isHttps = proto === 'https';

    // 2. Create MercadoPago Checkout Pro Preference (CLP)
    const mpItems: Record<string, unknown>[] = [
      {
        id: listingId,
        title: titleEs.slice(0, 250),
        quantity,
        currency_id: 'CLP',
        unit_price: unitPriceClp,
        picture_url: firstImage || undefined,
      },
    ];
    if (shippingCostClp > 0) {
      mpItems.push({
        id: 'shipping',
        title: `Envío: ${shippingMethodName}`,
        quantity: 1,
        currency_id: 'CLP',
        unit_price: shippingCostClp,
      });
    }

    const nowMs = Date.now();
    const expiresAtMs = nowMs + 15 * 60 * 1000; // 15-minute payment window
    const mpPayload: Record<string, unknown> = {
      items: mpItems,
      payer: {
        email: userCheck.email,
        name: shippingAddress.fullName,
      },
      payment_methods: {
        installments: mpMaxInstallments,
        ...(mpExcludeCash
          ? { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] }
          : {}),
      },
      binary_mode: mpBinaryMode,
      expires: true,
      expiration_date_from: new Date(nowMs).toISOString(),
      expiration_date_to: new Date(expiresAtMs).toISOString(),
      external_reference: orderId,
      metadata: {
        order_id: orderId,
        listing_id: listingId,
        buyer_id: userCheck.uid,
        order_type: orderType,
        quantity,
      },
      back_urls: {
        success: `${origin}/es/account?payment=success&order=${orderId}`,
        failure: `${origin}/es/account?payment=failure&order=${orderId}`,
        pending: `${origin}/es/account?payment=pending&order=${orderId}`,
      },
      statement_descriptor: mpStatementDescriptor,
    };

    if (isHttps) {
      mpPayload.auto_return = 'approved';
      mpPayload.notification_url = `${origin}/api/payments/mercadopago/webhook`;
    }

    const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(mpPayload),
      cache: 'no-store',
    });

    if (!mpRes.ok) {
      const mpErr = await mpRes.text();
      console.error('MercadoPago preference error:', mpRes.status, mpErr);
      return NextResponse.json(
        { error: 'No se pudo iniciar el pago con MercadoPago. Verifica tu MERCADOPAGO_ACCESS_TOKEN.' },
        { status: 502 }
      );
    }

    const mpData = (await mpRes.json()) as {
      id: string;
      init_point: string;
      sandbox_init_point?: string;
    };

    // 3. Reserve product stock immediately for 15 minutes (released if unpaid after 15m)
    let stockReserved = false;
    if (orderType === 'BUY_NOW') {
      const currentStock = Math.round(readNumber(f.stock));
      const nextStock = Math.max(0, currentStock - quantity);
      const reserveRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/listings/${encodeURIComponent(
          listingId
        )}?updateMask.fieldPaths=stock&updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${userCheck.idToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              stock: { integerValue: String(nextStock) },
              status: { stringValue: nextStock === 0 ? 'SOLD' : 'ACTIVE' },
              updatedAt: { integerValue: String(nowMs) },
            },
          }),
          cache: 'no-store',
        }
      );
      stockReserved = reserveRes.ok;
    } else {
      const reserveRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/listings/${encodeURIComponent(
          listingId
        )}?updateMask.fieldPaths=status&updateMask.fieldPaths=auctionOrderCreated&updateMask.fieldPaths=updatedAt`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${userCheck.idToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              status: { stringValue: 'SOLD' },
              auctionOrderCreated: { booleanValue: true },
              updatedAt: { integerValue: String(nowMs) },
            },
          }),
          cache: 'no-store',
        }
      );
      stockReserved = reserveRes.ok;
    }

    // 4. Create PENDING_PAYMENT order in Firestore with 15-min expiresAt
    const now = nowMs;
    const orderDocPayload = {
      fields: {
        listingId: { stringValue: listingId },
        listingTitle: {
          mapValue: {
            fields: {
              es: { stringValue: titleEs },
              en: { stringValue: titleEn },
            },
          },
        },
        listingImage: { stringValue: firstImage },
        buyerId: { stringValue: userCheck.uid },
        buyerEmail: { stringValue: userCheck.email },
        buyerName: { stringValue: shippingAddress.fullName },
        orderType: { stringValue: orderType },
        quantity: { integerValue: String(quantity) },
        unitPrice: { integerValue: String(unitPriceClp) },
        shippingCost: { integerValue: String(shippingCostClp) },
        shippingMethodId: { stringValue: body.shippingMethodId || 'standard' },
        shippingMethodName: { stringValue: shippingMethodName },
        totalAmount: { integerValue: String(totalAmountClp) },
        status: { stringValue: 'PENDING_PAYMENT' },
        paymentProvider: { stringValue: 'MERCADOPAGO' },
        mpPreferenceId: { stringValue: mpData.id },
        mpPaymentId: { nullValue: null },
        stockReserved: { booleanValue: stockReserved },
        expiresAt: { integerValue: String(expiresAtMs) },
        cancelReason: { nullValue: null },
        trackingNumber: { nullValue: null },
        carrier: { nullValue: null },
        shippingAddress: {
          mapValue: {
            fields: {
              fullName: { stringValue: shippingAddress.fullName },
              street: { stringValue: shippingAddress.street },
              city: { stringValue: shippingAddress.city },
              state: { stringValue: shippingAddress.state },
              postalCode: { stringValue: shippingAddress.postalCode },
              country: { stringValue: shippingAddress.country || 'Chile' },
            },
          },
        },
        createdAt: { integerValue: String(now) },
        updatedAt: { integerValue: String(now) },
      },
    };

    const createOrderRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/orders?documentId=${encodeURIComponent(orderId)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${userCheck.idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderDocPayload),
        cache: 'no-store',
      }
    );

    if (!createOrderRes.ok) {
      const errBody = await createOrderRes.text();
      console.error('Failed to persist pending order:', createOrderRes.status, errBody);
      return NextResponse.json(
        { error: 'No se pudo registrar la orden pendiente.' },
        { status: 500 }
      );
    }

    const useSandbox = mpMode === 'sandbox' || mpAccessToken.startsWith('TEST-');
    return NextResponse.json({
      orderId,
      preferenceId: mpData.id,
      initPoint: useSandbox && mpData.sandbox_init_point ? mpData.sandbox_init_point : mpData.init_point,
    });
  } catch (err) {
    console.error('Create MercadoPago preference error:', err);
    return NextResponse.json(
      { error: 'Error interno al crear la preferencia de pago.' },
      { status: 500 }
    );
  }
}
