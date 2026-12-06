import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server-auth';
import { ItemCondition, Platform, RegionCode } from '@/types/marketplace';

export interface AnalyzedGameResult {
  gameName: string;
  consoleName: string;
  platform: Platform;
  region: RegionCode;
  condition: ItemCondition;
  title: { en: string; es: string };
  description: { en: string; es: string };
  includedAccessories: { en: string; es: string };
}

const VALID_PLATFORMS = new Set<Platform>([
  'NINTENDO_SWITCH',
  'PS5',
  'XBOX',
  'RETRO_CLASSIC',
  'PC',
  'ACCESSORIES',
]);

const VALID_CONDITIONS = new Set<ItemCondition>([
  'NEW',
  'OPEN_BOX',
  'USED_LIKE_NEW',
  'USED_GOOD',
  'RETRO_COLLECTOR',
]);

const VALID_REGIONS = new Set<RegionCode>([
  'REGION_FREE',
  'NTSC-U',
  'PAL',
  'NTSC-J',
]);

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.8-flash-preview', 'gemini-2.5-flash'];

export async function POST(request: Request) {
  const authCheck = await verifyAdminRequest(request);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    return NextResponse.json(
      {
        error: 'GEMINI_NOT_CONFIGURED',
        message:
          'GEMINI_API_KEY is not configured on the server. Set it on Cloud Run via ./deploy/06-set-api-keys.sh (or in .env.local for local dev).',
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      imageBase64?: string;
      mimeType?: string;
      hint?: string;
    };

    if (!body.imageBase64 || typeof body.imageBase64 !== 'string') {
      return NextResponse.json({ error: 'imageBase64 is required' }, { status: 400 });
    }

    // Strip data URL prefix if present
    const cleanBase64 = body.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    if (cleanBase64.length > 8_000_000) {
      return NextResponse.json({ error: 'Image payload too large' }, { status: 413 });
    }

    const mimeType =
      body.mimeType && body.mimeType.startsWith('image/')
        ? body.mimeType
        : 'image/jpeg';

    const prompt = `You are a video game collector and e-commerce catalog expert for "Maso Games".
Analyze this photo of a video game, console, or gaming accessory${
      body.hint ? ` (Admin hint: "${body.hint}")` : ''
    }.

Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "gameName": "Exact official game or hardware name suitable for PriceCharting.com search (e.g. 'The Legend of Zelda: Tears of the Kingdom')",
  "consoleName": "Official console name for PriceCharting search (e.g. 'Nintendo Switch', 'PlayStation 5', 'NES', 'Super Nintendo', 'Xbox Series X')",
  "platform": "One of: NINTENDO_SWITCH, PS5, XBOX, RETRO_CLASSIC, PC, ACCESSORIES",
  "region": "One of: REGION_FREE, NTSC-U, PAL, NTSC-J",
  "condition": "One of: NEW, OPEN_BOX, USED_LIKE_NEW, USED_GOOD, RETRO_COLLECTOR",
  "title": {
    "en": "Compelling marketplace listing title in English (max 90 chars)",
    "es": "Título atractivo para anuncio en Español (máx 90 caracteres)"
  },
  "description": {
    "en": "Detailed 3-4 sentence collector-friendly product description in English mentioning genre, gameplay highlights, edition details, and visible physical condition from the photo.",
    "es": "Descripción detallada de 3-4 oraciones en Español mencionando género, aspectos destacados del juego, edición y estado físico visible en la foto."
  },
  "includedAccessories": {
    "en": "Comma-separated list of visible items (e.g. 'Original case, game cartridge/disc, manual')",
    "es": "Lista separada por comas de artículos visibles (ej. 'Caja original, cartucho/disco, manual')"
  }
}`;

    let lastStatus = 502;
    let lastErrorMessage = 'AI image analysis failed.';
    let rawText = '';

    for (const model of GEMINI_MODELS) {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          geminiApiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType,
                      data: cleanBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
          cache: 'no-store',
        }
      );

      if (geminiRes.ok) {
        const geminiJson = (await geminiRes.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        rawText =
          geminiJson.candidates?.[0]?.content?.parts
            ?.map((p) => p.text ?? '')
            .join('\n')
            .trim() ?? '';
        if (rawText) break;
      } else {
        lastStatus = geminiRes.status;
        try {
          const errJson = (await geminiRes.json()) as {
            error?: { message?: string };
          };
          lastErrorMessage =
            errJson.error?.message || `Gemini API error (HTTP ${geminiRes.status})`;
        } catch {
          lastErrorMessage = `Gemini API error (HTTP ${geminiRes.status})`;
        }
        console.error(`Gemini (${model}) failed:`, geminiRes.status, lastErrorMessage);
      }
    }

    if (!rawText) {
      return NextResponse.json(
        { error: lastErrorMessage },
        { status: lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502 }
      );
    }

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: 'AI returned an unexpected format. Please try a clearer photo.' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(jsonMatch[0]) as Partial<AnalyzedGameResult>;

    const result: AnalyzedGameResult = {
      gameName: parsed.gameName?.trim() || body.hint?.trim() || '',
      consoleName: parsed.consoleName?.trim() || '',
      platform: VALID_PLATFORMS.has(parsed.platform as Platform)
        ? (parsed.platform as Platform)
        : 'RETRO_CLASSIC',
      region: VALID_REGIONS.has(parsed.region as RegionCode)
        ? (parsed.region as RegionCode)
        : 'NTSC-U',
      condition: VALID_CONDITIONS.has(parsed.condition as ItemCondition)
        ? (parsed.condition as ItemCondition)
        : 'USED_LIKE_NEW',
      title: {
        en: parsed.title?.en?.trim() || parsed.gameName?.trim() || '',
        es: parsed.title?.es?.trim() || parsed.title?.en?.trim() || '',
      },
      description: {
        en: parsed.description?.en?.trim() || '',
        es: parsed.description?.es?.trim() || '',
      },
      includedAccessories: {
        en: parsed.includedAccessories?.en?.trim() || '',
        es: parsed.includedAccessories?.es?.trim() || '',
      },
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error('Analyze game error:', err);
    return NextResponse.json(
      { error: 'Failed to analyze game photo. Please try again.' },
      { status: 500 }
    );
  }
}
