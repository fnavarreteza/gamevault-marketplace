import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server-auth';

export interface PriceChartingResult {
  id: string;
  productName: string;
  consoleName: string;
  loosePrice: number | null;
  cibPrice: number | null;
  newPrice: number | null;
  url: string;
}

/**
 * Fetches reference prices from PriceCharting.com via sanctioned methods:
 * 1. Official PriceCharting JSON API when PRICECHARTING_API_KEY is configured.
 * 2. Gemini 2.5 Flash with Google Search Grounding (querying PriceCharting.com)
 *    when GEMINI_API_KEY is configured.
 * 3. Direct PriceCharting.com search link fallback when neither key is set.
 */
async function lookupPriceChartingOfficialApi(
  query: string,
  apiKey: string,
  searchUrl: string
): Promise<PriceChartingResult[]> {
  const apiRes = await fetch(
    `https://www.pricecharting.com/api/products?t=${encodeURIComponent(
      apiKey
    )}&q=${encodeURIComponent(query)}`,
    { cache: 'no-store' }
  );

  if (!apiRes.ok) {
    return [];
  }

  const data = (await apiRes.json()) as {
    products?: Array<{
      id?: string;
      'product-name'?: string;
      'console-name'?: string;
      'loose-price'?: number;
      'cib-price'?: number;
      'new-price'?: number;
    }>;
  };

  return (data.products ?? []).slice(0, 8).map((p) => ({
    id: String(p.id ?? ''),
    productName: p['product-name'] ?? query,
    consoleName: p['console-name'] ?? '',
    // Official PriceCharting API returns prices in cents
    loosePrice:
      typeof p['loose-price'] === 'number' && p['loose-price'] > 0
        ? Math.round(p['loose-price']) / 100
        : null,
    cibPrice:
      typeof p['cib-price'] === 'number' && p['cib-price'] > 0
        ? Math.round(p['cib-price']) / 100
        : null,
    newPrice:
      typeof p['new-price'] === 'number' && p['new-price'] > 0
        ? Math.round(p['new-price']) / 100
        : null,
    url: p.id
      ? `https://www.pricecharting.com/offers?product=${encodeURIComponent(p.id)}`
      : searchUrl,
  }));
}

async function lookupPriceChartingViaGeminiSearch(
  query: string,
  geminiKey: string,
  searchUrl: string
): Promise<PriceChartingResult[]> {
  const prompt = `Search pricecharting.com for the video game or gaming item: "${query}".
Return ONLY a valid JSON object (no markdown fences) with up to 3 matching editions in this exact format:
{
  "results": [
    {
      "productName": "Exact game name",
      "consoleName": "Console name",
      "loosePrice": 45.00,
      "cibPrice": 75.00,
      "newPrice": 120.00,
      "url": "https://www.pricecharting.com/game/..."
    }
  ]
}
Use null for any price tier you cannot confirm from PriceCharting.com search results. Prices must be USD numbers.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      geminiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: {
          temperature: 0.1,
        },
      }),
      cache: 'no-store',
    }
  );

  if (!res.ok) return [];

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText =
    json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('\n')
      .trim() ?? '';

  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return [];

  try {
    const parsed = JSON.parse(jsonMatch[0]) as {
      results?: Array<{
        productName?: string;
        consoleName?: string;
        loosePrice?: number | null;
        cibPrice?: number | null;
        newPrice?: number | null;
        url?: string;
      }>;
    };

    const sanitizePrice = (v: unknown): number | null => {
      const n = typeof v === 'number' ? v : Number(v);
      return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
    };

    return (parsed.results ?? []).slice(0, 5).map((item, idx) => ({
      id: `grounded-${idx}`,
      productName: item.productName?.trim() || query,
      consoleName: item.consoleName?.trim() || '',
      loosePrice: sanitizePrice(item.loosePrice),
      cibPrice: sanitizePrice(item.cibPrice),
      newPrice: sanitizePrice(item.newPrice),
      url:
        item.url && item.url.startsWith('https://www.pricecharting.com/')
          ? item.url
          : searchUrl,
    }));
  } catch {
    return [];
  }
}

export async function POST(request: Request) {
  const authCheck = await verifyAdminRequest(request);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  try {
    const body = (await request.json()) as { query?: string; consoleHint?: string };
    const baseQuery = (body.query || '').trim();
    if (!baseQuery || baseQuery.length > 160) {
      return NextResponse.json(
        { error: 'A valid game title query (1-160 chars) is required.' },
        { status: 400 }
      );
    }

    const combinedQuery = body.consoleHint?.trim()
      ? `${baseQuery} ${body.consoleHint.trim()}`
      : baseQuery;

    const searchUrl = `https://www.pricecharting.com/search-products?q=${encodeURIComponent(
      combinedQuery
    )}&type=prices`;

    const pcApiKey = process.env.PRICECHARTING_API_KEY?.trim();
    if (pcApiKey) {
      let results = await lookupPriceChartingOfficialApi(combinedQuery, pcApiKey, searchUrl);
      if (results.length === 0 && body.consoleHint?.trim()) {
        results = await lookupPriceChartingOfficialApi(baseQuery, pcApiKey, searchUrl);
      }
      return NextResponse.json({ source: 'api', results, searchUrl });
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      const results = await lookupPriceChartingViaGeminiSearch(
        combinedQuery,
        geminiKey,
        searchUrl
      );
      return NextResponse.json({ source: 'gemini_search', results, searchUrl });
    }

    return NextResponse.json({
      source: 'link_only',
      needsApiKey: true,
      results: [],
      searchUrl,
    });
  } catch (err) {
    console.error('PriceCharting lookup error:', err);
    return NextResponse.json(
      { error: 'Failed to query PriceCharting.com' },
      { status: 500 }
    );
  }
}
