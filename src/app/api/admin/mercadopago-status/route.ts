import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server-auth';

export async function GET(request: Request) {
  const authCheck = await verifyAdminRequest(request);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() || '';
  const configured = Boolean(token);
  const tokenType = !configured
    ? 'missing'
    : token.startsWith('TEST-')
    ? 'sandbox'
    : 'production';

  const url = new URL(request.url);
  const shouldTest = url.searchParams.get('test') === '1';

  if (!configured || !shouldTest) {
    return NextResponse.json({
      configured,
      tokenType,
    });
  }

  try {
    const mpRes = await fetch('https://api.mercadopago.com/users/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    if (!mpRes.ok) {
      return NextResponse.json({
        configured,
        tokenType,
        connectionOk: false,
        connectionError: `MercadoPago respondió HTTP ${mpRes.status}. Verifica tu Access Token.`,
      });
    }

    const me = (await mpRes.json()) as {
      id?: number;
      nickname?: string;
      email?: string;
      site_id?: string;
      country_id?: string;
    };

    return NextResponse.json({
      configured,
      tokenType,
      connectionOk: true,
      account: {
        id: me.id,
        nickname: me.nickname,
        email: me.email,
        siteId: me.site_id,
        countryId: me.country_id,
      },
    });
  } catch {
    return NextResponse.json({
      configured,
      tokenType,
      connectionOk: false,
      connectionError: 'No se pudo conectar con api.mercadopago.com.',
    });
  }
}
