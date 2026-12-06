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

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.8-flash-preview', 'gemini-2.5-flash'];

function sanitizePrice(v: unknown): number | null {
  if (v == null || v === '') return null;
  const cleaned = typeof v === 'string' ? v.replace(/[^0-9.]/g, '') : v;
  const n = typeof cleaned === 'number' ? cleaned : Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/**
 * Fallback prose extractor in case Gemini grounded search responds with text
 * like "Loose: $45.00, Complete (CIB): $75.00, New: $120.00" instead of strict JSON.
 */
function extractPricesFromProse(
  text: string,
  query: string,
  searchUrl: string
): PriceChartingResult[] {
  const looseMatch = text.match(/loose[^0-9$]{0,20}\$?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const cibMatch = text.match(/(?:cib|complete)[^0-9$]{0,25}\$?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const newMatch = text.match(/(?:new|sealed)[^0-9$]{0,20}\$?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const urlMatch = text.match(/https:\/\/www\.pricecharting\.com\/game\/[^\s)"'\]]+/i);

  const loosePrice = looseMatch ? sanitizePrice(looseMatch[1]) : null;
  const cibPrice = cibMatch ? sanitizePrice(cibMatch[1]) : null;
  const newPrice = newMatch ? sanitizePrice(newMatch[1]) : null;

  if (loosePrice == null && cibPrice == null && newPrice == null) {
    return [];
  }

  return [
    {
      id: 'grounded-prose-0',
      productName: query,
      consoleName: 'PriceCharting.com',
      loosePrice,
      cibPrice,
      newPrice,
      url: urlMatch ? urlMatch[0] : searchUrl,
    },
  ];
}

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
): Promise<{ results: PriceChartingResult[]; warning?: string }> {
  const prompt = `Usa Google Search para buscar precios de referencia actuales en el mercado chileno y en pricecharting.com para el videojuego o accesorio: "${query}".
Devuelve ÚNICAMENTE un objeto JSON válido (sin bloques markdown ni comentarios) con hasta 3 ediciones coincidentes y precios enteros directamente en Pesos Chilenos (CLP):
{
  "results": [
    {
      "productName": "Nombre exacto del juego",
      "consoleName": "Nombre de la consola",
      "loosePrice": 35000,
      "cibPrice": 55000,
      "newPrice": 85000,
      "url": "https://www.pricecharting.com/game/..."
    }
  ]
}
Usa valores numéricos enteros en CLP (sin símbolos de moneda ni puntos) o null si un estado no está disponible.`;

  let lastWarning: string | undefined;

  for (const model of GEMINI_MODELS) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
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

    if (!res.ok) {
      try {
        const errJson = (await res.json()) as { error?: { message?: string } };
        lastWarning = errJson.error?.message || `Gemini search HTTP ${res.status}`;
      } catch {
        lastWarning = `Gemini search HTTP ${res.status}`;
      }
      console.error(`PriceCharting Gemini (${model}) error:`, res.status, lastWarning);
      continue;
    }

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

    if (!rawText) continue;

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as {
          results?: Array<{
            productName?: string;
            consoleName?: string;
            loosePrice?: unknown;
            cibPrice?: unknown;
            newPrice?: unknown;
            url?: string;
          }>;
        };

        const mapped: PriceChartingResult[] = (parsed.results ?? [])
          .slice(0, 5)
          .map((item, idx) => ({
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
          }))
          .filter(
            (r) => r.loosePrice != null || r.cibPrice != null || r.newPrice != null
          );

        if (mapped.length > 0) {
          return { results: mapped };
        }
      } catch {
        // Fall through to prose extraction
      }
    }

    const proseResults = extractPricesFromProse(rawText, query, searchUrl);
    if (proseResults.length > 0) {
      return { results: proseResults };
    }
  }

  return { results: [], warning: lastWarning };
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
      const { results, warning } = await lookupPriceChartingViaGeminiSearch(
        combinedQuery,
        geminiKey,
        searchUrl
      );
      return NextResponse.json({
        source: 'gemini_search',
        results,
        searchUrl,
        warning,
      });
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
