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

function parseDollar(text: string): number | null {
  const cleaned = text.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? Math.round(val * 100) / 100 : null;
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fetches reference prices from PriceCharting.com.
 * - Uses the official PriceCharting JSON API if PRICECHARTING_API_KEY is configured.
 * - Otherwise parses public search results from pricecharting.com/search-products.
 */
async function lookupPriceCharting(query: string): Promise<{
  source: 'api' | 'web';
  results: PriceChartingResult[];
  searchUrl: string;
}> {
  const trimmed = query.trim();
  const searchUrl = `https://www.pricecharting.com/search-products?q=${encodeURIComponent(
    trimmed
  )}&type=prices`;

  const apiKey = process.env.PRICECHARTING_API_KEY?.trim();

  // Mode 1: Official PriceCharting API (if token provided)
  if (apiKey) {
    const apiRes = await fetch(
      `https://www.pricecharting.com/api/products?t=${encodeURIComponent(
        apiKey
      )}&q=${encodeURIComponent(trimmed)}`,
      { cache: 'no-store' }
    );

    if (apiRes.ok) {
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

      const results: PriceChartingResult[] = (data.products ?? [])
        .slice(0, 8)
        .map((p) => ({
          id: String(p.id ?? ''),
          productName: p['product-name'] ?? trimmed,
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

      return { source: 'api', results, searchUrl };
    }
  }

  // Mode 2: Public PriceCharting Search Page
  const res = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    return { source: 'web', results: [], searchUrl };
  }

  const html = await res.text();
  const results: PriceChartingResult[] = [];

  // Parse <tr id="product-XXXXX"> rows from PriceCharting search results table
  const rowRegex = /<tr[^>]*id="product-(\d+)"[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(html)) !== null && results.length < 8) {
    const id = rowMatch[1];
    const rowHtml = rowMatch[2];

    const titleMatch = rowHtml.match(
      /<td[^>]*class="[^"]*title[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i
    );
    const consoleMatch = rowHtml.match(
      /<div[^>]*class="[^"]*console-in-title[^"]*"[^>]*>([\s\S]*?)<\/div>/i
    );
    const consoleTdMatch = rowHtml.match(
      /<td[^>]*class="[^"]*console[^"]*"[^>]*>([\s\S]*?)<\/td>/i
    );

    const looseMatch = rowHtml.match(
      /<td[^>]*class="[^"]*used_price[^"]*"[^>]*>([\s\S]*?)<\/td>/i
    );
    const cibMatch = rowHtml.match(
      /<td[^>]*class="[^"]*cib_price[^"]*"[^>]*>([\s\S]*?)<\/td>/i
    );
    const newMatch = rowHtml.match(
      /<td[^>]*class="[^"]*new_price[^"]*"[^>]*>([\s\S]*?)<\/td>/i
    );

    if (!titleMatch) continue;

    const rawHref = titleMatch[1];
    const fullUrl = rawHref.startsWith('http')
      ? rawHref
      : `https://www.pricecharting.com${rawHref.startsWith('/') ? '' : '/'}${rawHref}`;

    results.push({
      id,
      productName: decodeHtml(titleMatch[2]),
      consoleName: decodeHtml(consoleMatch?.[1] ?? consoleTdMatch?.[1] ?? ''),
      loosePrice: looseMatch ? parseDollar(decodeHtml(looseMatch[1])) : null,
      cibPrice: cibMatch ? parseDollar(decodeHtml(cibMatch[1])) : null,
      newPrice: newMatch ? parseDollar(decodeHtml(newMatch[1])) : null,
      url: fullUrl,
    });
  }

  return { source: 'web', results, searchUrl };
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

    let lookup = await lookupPriceCharting(combinedQuery);

    // If combined query with console hint returned nothing, retry with just game title
    if (lookup.results.length === 0 && body.consoleHint?.trim()) {
      lookup = await lookupPriceCharting(baseQuery);
    }

    return NextResponse.json(lookup);
  } catch (err) {
    console.error('PriceCharting lookup error:', err);
    return NextResponse.json(
      { error: 'Failed to query PriceCharting.com' },
      { status: 500 }
    );
  }
}
