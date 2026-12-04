'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  ImagePlus,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { compressImageFile } from '@/lib/image-compression';
import { createListing } from '@/lib/services/listings';
import { uploadProductImages } from '@/lib/services/storage';
import type { PriceChartingResult } from '@/app/api/admin/pricecharting/route';
import type { AnalyzedGameResult } from '@/app/api/admin/analyze-game/route';
import {
  CONDITIONS,
  ItemCondition,
  ListingType,
  Locale,
  Platform,
  RegionCode,
  REGIONS,
} from '@/types/marketplace';

interface LocalPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function defaultEndDatetime(): string {
  const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function MobileAdminScannerClient({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.mobileScanner;
  const { user, isAdmin, isConfigured, loading } = useAuth();
  const { categories, settings, formatPrice } = useStoreConfig();
  const usdToClp = settings.usdToClpRate || 950;
  const toClp = (usd: number) => Math.round((usd * usdToClp) / 100) * 100;

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Step 1: Photos
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);

  // Step 2: PriceCharting lookup
  const [pcQuery, setPcQuery] = useState('');
  const [pcConsoleHint, setPcConsoleHint] = useState('');
  const [searchingPrice, setSearchingPrice] = useState(false);
  const [pcResults, setPcResults] = useState<PriceChartingResult[]>([]);
  const [selectedPcIndex, setSelectedPcIndex] = useState(0);
  const [pcSearchUrl, setPcSearchUrl] = useState<string | null>(null);
  const [pcSearchedOnce, setPcSearchedOnce] = useState(false);
  const [pcNotice, setPcNotice] = useState<string | null>(null);

  // Step 3: Listing form fields
  const [listingType, setListingType] = useState<ListingType>('BUY_NOW');
  const [titleEn, setTitleEn] = useState('');
  const [titleEs, setTitleEs] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descEs, setDescEs] = useState('');
  const [accEn, setAccEn] = useState('');
  const [accEs, setAccEs] = useState('');
  const [platform, setPlatform] = useState<Platform>('NINTENDO_SWITCH');
  const [condition, setCondition] = useState<ItemCondition>('USED_LIKE_NEW');
  const [region, setRegion] = useState<RegionCode>('NTSC-U');

  const [price, setPrice] = useState('49990');
  const [stock, setStock] = useState('1');
  const [startingBid, setStartingBid] = useState('25000');
  const [minIncrement, setMinIncrement] = useState('5000');
  const [reservePrice, setReservePrice] = useState('');
  const [endTime, setEndTime] = useState(defaultEndDatetime);

  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (user) {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const handleAddFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = 8 - photos.length;
    if (remaining <= 0) return;

    const added: LocalPhoto[] = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remaining)
      .map((file) => ({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));

    setPhotos((prev) => [...prev, ...added]);
    setError(null);
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const runPriceChartingSearch = async (queryText: string, consoleHintText = '') => {
    const q = queryText.trim();
    if (!q) return;
    setSearchingPrice(true);
    setPcSearchedOnce(true);
    setPcNotice(null);
    setError(null);

    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/pricecharting', {
        method: 'POST',
        headers,
        body: JSON.stringify({ query: q, consoleHint: consoleHintText }),
      });

      const data = (await res.json()) as {
        results?: PriceChartingResult[];
        searchUrl?: string;
        needsApiKey?: boolean;
        warning?: string;
        error?: string;
      };

      if (!res.ok) {
        setPcNotice(data.error || dict.errors.generic);
        return;
      }

      const list = data.results ?? [];
      setPcResults(list);
      setSelectedPcIndex(0);
      setPcSearchUrl(data.searchUrl ?? null);

      if (data.needsApiKey) {
        setPcNotice(
          locale === 'es'
            ? 'Configura GEMINI_API_KEY (o PRICECHARTING_API_KEY) en Cloud Run con ./deploy/06-set-api-keys.sh para traer precios automáticamente, o toca el enlace de abajo para verlos en PriceCharting.com.'
            : 'Set GEMINI_API_KEY (or PRICECHARTING_API_KEY) on Cloud Run using ./deploy/06-set-api-keys.sh to pull prices automatically, or tap below to view on PriceCharting.com.'
        );
      } else if (data.warning && list.length === 0) {
        setPcNotice(data.warning);
      }

      // Auto-suggest CIB or Loose price (converted USD -> CLP) into price field if found
      const top = list[0];
      const suggestedUsd = top?.cibPrice ?? top?.loosePrice ?? top?.newPrice;
      if (suggestedUsd) {
        const suggestedClp = toClp(suggestedUsd);
        setPrice(String(suggestedClp));
        setStartingBid(String(Math.max(1000, Math.round((suggestedClp * 0.7) / 1000) * 1000)));
      }
    } catch {
      setPcNotice(dict.errors.generic);
    } finally {
      setSearchingPrice(false);
    }
  };

  const handleAnalyzePhoto = async () => {
    if (photos.length === 0) {
      setAiError(t.photoRequired);
      return;
    }

    setAnalyzing(true);
    setError(null);
    setAiError(null);
    setAiNotice(null);
    setAiSuccess(null);

    try {
      // Compress primary photo to ~1024px for fast mobile upload to Gemini Vision
      // Fall back to raw file if browser canvas cannot decode format (e.g., HEIC)
      let fileToSend = photos[0].file;
      try {
        const compressed = await compressImageFile(photos[0].file, {
          maxDimension: 1024,
          quality: 0.78,
        });
        fileToSend = compressed.file;
      } catch {
        // Keep original file if canvas decode fails
      }

      const imageBase64 = await fileToBase64(fileToSend);
      const headers = await getAuthHeaders();

      const res = await fetch('/api/admin/analyze-game', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64,
          mimeType: fileToSend.type || 'image/jpeg',
          hint: pcQuery.trim() || undefined,
        }),
      });

      const data = (await res.json()) as Partial<AnalyzedGameResult> & {
        error?: string;
        message?: string;
      };

      if (res.status === 503 && data.error === 'GEMINI_NOT_CONFIGURED') {
        setAiNotice(t.geminiNotConfigured);
        return;
      }

      if (!res.ok) {
        setAiError(data.error || data.message || dict.errors.generic);
        return;
      }

      if (data.title?.en) setTitleEn(data.title.en);
      if (data.title?.es) setTitleEs(data.title.es);
      if (data.description?.en) setDescEn(data.description.en);
      if (data.description?.es) setDescEs(data.description.es);
      if (data.includedAccessories?.en) setAccEn(data.includedAccessories.en);
      if (data.includedAccessories?.es) setAccEs(data.includedAccessories.es);
      if (data.platform) setPlatform(data.platform);
      if (data.condition) setCondition(data.condition);
      if (data.region) setRegion(data.region);

      const detectedName = data.gameName || data.title?.en || '';
      const detectedConsole = data.consoleName || '';
      setPcQuery(detectedName);
      setPcConsoleHint(detectedConsole);
      setAiSuccess(
        detectedConsole
          ? `${detectedName} (${detectedConsole})`
          : detectedName
      );

      if (detectedName) {
        await runPriceChartingSearch(detectedName, detectedConsole);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : dict.errors.generic);
    } finally {
      setAnalyzing(false);
    }
  };

  const applyReferencePrice = (val: number) => {
    if (listingType === 'BUY_NOW') {
      setPrice(String(val));
    } else {
      setStartingBid(String(val));
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!titleEn.trim() && !titleEs.trim()) {
      setError(dict.errors.atLeastOneTitle);
      return;
    }

    setPublishing(true);
    try {
      let uploadedUrls: string[] = [];
      if (photos.length > 0) {
        uploadedUrls = await uploadProductImages(
          photos.map((p) => p.file),
          `mobile_${Date.now()}`
        );
      }

      const basePayload = {
        title: { en: titleEn.trim(), es: titleEs.trim() },
        description: { en: descEn.trim(), es: descEs.trim() },
        includedAccessories: { en: accEn.trim(), es: accEs.trim() },
        platform,
        region,
        condition,
        images: uploadedUrls,
        listingType,
        status: 'ACTIVE' as const,
        sellerId: user?.uid ?? 'admin',
      };

      const specificPayload =
        listingType === 'BUY_NOW'
          ? {
              price: Math.max(0.01, Number(price) || 0),
              stock: Math.max(1, Math.floor(Number(stock) || 1)),
            }
          : {
              startingBid: Math.max(1, Number(startingBid) || 1),
              currentBid: 0,
              minBidIncrement: Math.max(1, Number(minIncrement) || 1),
              reservePrice: reservePrice.trim()
                ? Math.max(1, Number(reservePrice))
                : null,
              reserveMet: !reservePrice.trim(),
              bidCount: 0,
              highestBidderId: null,
              highestBidderName: null,
              auctionStartTime: Date.now(),
              auctionEndTime: new Date(endTime).getTime(),
              extensionCount: 0,
            };

      const newId = await createListing({ ...basePayload, ...specificPayload });
      setPublishedId(newId);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      setError(
        code === 'FIREBASE_NOT_CONFIGURED'
          ? dict.errors.firebaseNotConfigured
          : dict.errors.generic
      );
    } finally {
      setPublishing(false);
    }
  };

  const resetScanner = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setPcQuery('');
    setPcConsoleHint('');
    setPcResults([]);
    setPcSearchUrl(null);
    setPcSearchedOnce(false);
    setTitleEn('');
    setTitleEs('');
    setDescEn('');
    setDescEs('');
    setAccEn('');
    setAccEs('');
    setPublishedId(null);
    setError(null);
    setAiNotice(null);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center text-[#4b505a]">
        Loading...
      </div>
    );
  }

  // Enforce admin role when Firebase is configured (allow local preview testing when unconfigured)
  if (isConfigured && (!user || !isAdmin)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-500/30 bg-vault-card p-6 space-y-4">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-400" />
          <h1 className="text-lg font-bold text-white">
            {dict.admin.accessDenied}
          </h1>
          <p className="text-sm text-slate-300">{dict.admin.accessDeniedHint}</p>
          <Link
            href={`/${locale}`}
            className="inline-block rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            {dict.pdp.backToMarketplace}
          </Link>
        </div>
      </div>
    );
  }

  if (publishedId) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-emerald-500/40 bg-vault-card p-8 space-y-5 shadow-xl">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
          <h1 className="text-2xl font-extrabold text-white">
            {t.publishedSuccess}
          </h1>
          <div className="flex flex-col gap-3 pt-2">
            <Link
              href={`/${locale}/listings/${publishedId}`}
              className="w-full rounded-xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              {t.viewListing}
            </Link>
            <button
              type="button"
              onClick={resetScanner}
              className="w-full rounded-xl bg-red-600 py-3.5 text-sm font-bold text-white hover:bg-red-500"
            >
              {t.scanAnother}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activePc = pcResults[selectedPcIndex] ?? null;

  return (
    <div className="mx-auto max-w-xl px-4 pb-28 pt-5 space-y-5">
      {/* Top Bar */}
      <div>
        <Link
          href={`/${locale}/admin`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#323844] hover:text-red-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.backToAdmin}
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-[#1f2329]">
          {t.title}
        </h1>
        <p className="mt-1 text-xs text-[#4b505a]">{t.subtitle}</p>
      </div>

      {/* STEP 1: Camera & Photo Upload */}
      <section className="rounded-2xl border border-vault-border bg-vault-card p-4 space-y-4 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-vault-shell">
            {t.step1Title}
          </h2>
          <span className="text-xs font-mono text-slate-400">
            {photos.length}/8
          </span>
        </div>

        {/* Hidden Inputs: Rear Camera + Gallery */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleAddFiles(e.target.files)}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleAddFiles(e.target.files)}
        />

        {/* Thumb-friendly Capture Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={photos.length >= 8}
            onClick={() => cameraInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-red-600 py-4 text-sm font-bold text-white shadow-md hover:bg-red-500 active:scale-[0.98] transition disabled:opacity-50"
          >
            <Camera className="h-6 w-6" />
            <span>{t.takePhoto}</span>
          </button>
          <button
            type="button"
            disabled={photos.length >= 8}
            onClick={() => galleryInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-vault-border bg-vault-surface py-4 text-sm font-bold text-white hover:border-red-500 active:scale-[0.98] transition disabled:opacity-50"
          >
            <ImagePlus className="h-6 w-6 text-vault-shell" />
            <span>{t.pickGallery}</span>
          </button>
        </div>

        {/* Photo Thumbnails */}
        {photos.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {photos.map((p, idx) => (
              <div
                key={p.id}
                className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-vault-bg ${
                  idx === 0 ? 'border-red-500' : 'border-vault-border'
                }`}
              >
                <img
                  src={p.previewUrl}
                  alt={`Photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(p.id)}
                  className="absolute right-1 top-1 rounded-md bg-black/75 p-1 text-red-400"
                  aria-label="Remove photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* AI Analyze Button */}
        <button
          type="button"
          onClick={handleAnalyzePhoto}
          disabled={analyzing || photos.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3.5 text-sm font-extrabold text-slate-950 shadow hover:bg-amber-400 active:scale-[0.99] transition disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t.analyzing}
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {t.analyzeCta}
            </>
          )}
        </button>

        {aiSuccess && (
          <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-300">
            ✓ {aiSuccess}
          </p>
        )}

        {aiNotice && (
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            {aiNotice}
          </p>
        )}

        {aiError && (
          <p className="rounded-xl border border-red-500/40 bg-red-500/15 p-3 text-xs font-medium text-red-200">
            {aiError}
          </p>
        )}
      </section>

      {/* STEP 2: PriceCharting.com Reference Price */}
      <section className="rounded-2xl border border-vault-border bg-vault-card p-4 space-y-4 shadow-lg">
        <h2 className="text-sm font-bold uppercase tracking-wide text-vault-shell">
          {t.step2Title}
        </h2>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={pcQuery}
              onChange={(e) => setPcQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runPriceChartingSearch(pcQuery, pcConsoleHint);
                }
              }}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-vault-border bg-vault-bg py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={searchingPrice || !pcQuery.trim()}
            onClick={() => runPriceChartingSearch(pcQuery, pcConsoleHint)}
            className="shrink-0 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
          >
            {searchingPrice ? t.lookingUpPrice : t.lookupPriceCta}
          </button>
        </div>

        {/* Multiple Console/Edition Match Selector */}
        {pcResults.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {pcResults.slice(0, 6).map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => setSelectedPcIndex(idx)}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                  idx === selectedPcIndex
                    ? 'border-red-500 bg-red-600/20 text-white font-semibold'
                    : 'border-vault-border bg-vault-surface text-slate-300'
                }`}
              >
                <div className="max-w-[160px] truncate">{item.productName}</div>
                {item.consoleName && (
                  <div className="text-[10px] text-slate-400 truncate">
                    {item.consoleName}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Active PriceCharting Reference Card */}
        {activePc ? (
          <div className="rounded-xl border border-emerald-500/30 bg-vault-bg p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">
                  {activePc.productName}
                </p>
                {activePc.consoleName && (
                  <p className="text-xs text-slate-400">
                    {activePc.consoleName}
                  </p>
                )}
              </div>
              <a
                href={activePc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-vault-border px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-vault-surface"
              >
                PriceCharting
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <p className="text-[11px] text-slate-400">{t.tapToApply}</p>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  [t.looseLabel, activePc.loosePrice],
                  [t.cibLabel, activePc.cibPrice],
                  [t.newLabel, activePc.newPrice],
                ] as [string, number | null][]
              ).map(([label, val]) => (
                <button
                  key={label}
                  type="button"
                  disabled={val == null}
                  onClick={() => val != null && applyReferencePrice(toClp(val))}
                  className="flex flex-col items-center rounded-xl border border-vault-border bg-vault-surface p-2.5 text-center hover:border-emerald-400 active:scale-95 transition disabled:opacity-40"
                >
                  <span className="text-[10px] font-medium uppercase text-slate-400">
                    {label}
                  </span>
                  <span className="mt-1 font-mono text-xs font-extrabold text-emerald-400">
                    {val != null ? formatPrice(toClp(val), locale) : '—'}
                  </span>
                  {val != null && (
                    <span className="text-[10px] text-slate-500">
                      ~${val.toFixed(0)} USD
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : pcSearchedOnce && !searchingPrice ? (
          <div className="rounded-xl border border-vault-border bg-vault-bg p-3 text-xs text-slate-300 space-y-2">
            <p>{pcNotice || t.noPriceMatches}</p>
            {pcSearchUrl && (
              <a
                href={pcSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-red-400 hover:underline"
              >
                {t.openOnPriceCharting}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        ) : pcNotice ? (
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            {pcNotice}
          </p>
        ) : null}
      </section>

      {/* STEP 3: Review & Publish Form */}
      <form
        id="mobile-lister-form"
        onSubmit={handlePublish}
        className="rounded-2xl border border-vault-border bg-vault-card p-4 space-y-4 shadow-lg"
      >
        <h2 className="text-sm font-bold uppercase tracking-wide text-vault-shell">
          {t.step3Title}
        </h2>

        {/* Listing Type Toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setListingType('BUY_NOW')}
            className={`rounded-xl border py-2.5 text-xs font-bold transition ${
              listingType === 'BUY_NOW'
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                : 'border-vault-border bg-vault-bg text-slate-400'
            }`}
          >
            {dict.admin.formDirectSale}
          </button>
          <button
            type="button"
            onClick={() => setListingType('AUCTION')}
            className={`rounded-xl border py-2.5 text-xs font-bold transition ${
              listingType === 'AUCTION'
                ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                : 'border-vault-border bg-vault-bg text-slate-400'
            }`}
          >
            {dict.admin.formAuction}
          </button>
        </div>

        {/* Price / Auction Fields */}
        {listingType === 'BUY_NOW' ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {dict.admin.formPrice}
              </label>
              <div className="relative">
                <DollarSign className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg py-2.5 pl-8 pr-3 font-mono text-sm font-bold text-white focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {dict.admin.formStock}
              </label>
              <input
                required
                type="number"
                min="1"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 font-mono text-sm font-bold text-white focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  {dict.admin.formStartingBid}
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={startingBid}
                  onChange={(e) => setStartingBid(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-2.5 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  {dict.admin.formMinIncrement}
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={minIncrement}
                  onChange={(e) => setMinIncrement(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-2.5 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  {dict.admin.formReservePrice}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="—"
                  value={reservePrice}
                  onChange={(e) => setReservePrice(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-2.5 py-2 font-mono text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {dict.admin.formEndTime}
              </label>
              <input
                required
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        )}

        {/* Specs */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              {dict.pdp.platform}
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-2 py-2 text-xs text-white"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getLocalizedText(cat.name, locale)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              {dict.pdp.condition}
            </label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as ItemCondition)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-2 py-2 text-xs text-white"
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {dict.conditions[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              {dict.pdp.region}
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value as RegionCode)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-2 py-2 text-xs text-white"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {dict.regions[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bilingual Titles & Descriptions */}
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {dict.admin.formTitleEn}
            </label>
            <input
              type="text"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {dict.admin.formTitleEs}
            </label>
            <input
              type="text"
              value={titleEs}
              onChange={(e) => setTitleEs(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {dict.admin.formDescEn}
            </label>
            <textarea
              rows={3}
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {dict.admin.formDescEs}
            </label>
            <textarea
              rows={3}
              value={descEs}
              onChange={(e) => setDescEs(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                {dict.admin.formAccEn}
              </label>
              <input
                type="text"
                value={accEn}
                onChange={(e) => setAccEn(e.target.value)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                {dict.admin.formAccEs}
              </label>
              <input
                type="text"
                value={accEs}
                onChange={(e) => setAccEs(e.target.value)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-2.5 py-2 text-xs text-white"
              />
            </div>
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-red-500/20 px-3 py-2.5 text-xs font-medium text-red-200">
            {error}
          </p>
        )}
      </form>

      {/* Sticky Bottom Publish Bar (thumb-friendly mobile UX) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-vault-border bg-vault-bg/95 p-3 backdrop-blur-md">
        <div className="mx-auto max-w-xl">
          <button
            type="submit"
            form="mobile-lister-form"
            disabled={publishing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-emerald-400 active:scale-[0.99] transition disabled:opacity-60"
          >
            {publishing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t.publishing}
              </>
            ) : (
              t.publishCta
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
