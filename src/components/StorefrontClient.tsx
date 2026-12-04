'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Filter,
  Gavel,
  RotateCcw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { isFirebaseConfigured } from '@/lib/firebase';
import { subscribeToListings } from '@/lib/services/listings';
import {
  CONDITIONS,
  ItemCondition,
  Listing,
  ListingType,
  Locale,
  MarketplaceFilters,
  RegionCode,
  REGIONS,
} from '@/types/marketplace';
import { ListingCard } from './ListingCard';

const INITIAL_FILTERS: MarketplaceFilters = {
  search: '',
  storeId: 'ALL',
  platform: 'ALL',
  listingType: 'ALL',
  condition: 'ALL',
  region: 'ALL',
  onlyAvailable: false,
  minPrice: '',
  maxPrice: '',
  sortBy: 'newest',
};

const PRICE_PRESETS = [
  { label: 'Hasta $30.000', min: '', max: '30000' },
  { label: '$30.000 - $100.000', min: '30000', max: '100000' },
  { label: '$100.000 - $300.000', min: '100000', max: '300000' },
  { label: 'Más de $300.000', min: '300000', max: '' },
];

export function StorefrontClient({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const { activeCategories, activeStores, getCategoryLabel, getStoreName, formatPrice } =
    useStoreConfig();
  const searchParams = useSearchParams();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  // Applied filters (drive the grid) + draft filters (edited inside the filter drawer/panel and committed via "Aplicar Filtros")
  const [filters, setFilters] = useState<MarketplaceFilters>(INITIAL_FILTERS);
  const [draft, setDraft] = useState<MarketplaceFilters>(INITIAL_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(true);

  useEffect(() => {
    const typeParam = searchParams.get('type');
    if (typeParam === 'AUCTION' || typeParam === 'BUY_NOW') {
      setFilters((prev) => ({ ...prev, listingType: typeParam }));
      setDraft((prev) => ({ ...prev, listingType: typeParam }));
    } else if (!typeParam) {
      setFilters((prev) =>
        prev.listingType !== 'ALL' ? { ...prev, listingType: 'ALL' } : prev
      );
      setDraft((prev) =>
        prev.listingType !== 'ALL' ? { ...prev, listingType: 'ALL' } : prev
      );
    }
  }, [searchParams]);

  useEffect(() => {
    const unsub = subscribeToListings(
      (items) => {
        setListings(items);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const applyFilters = (e?: React.FormEvent) => {
    e?.preventDefault();
    setFilters(draft);
  };

  const resetAllFilters = () => {
    setFilters(INITIAL_FILTERS);
    setDraft(INITIAL_FILTERS);
  };

  const quickUpdateFilter = (patch: Partial<MarketplaceFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const filteredListings = useMemo(() => {
    const queryLower = filters.search.trim().toLowerCase();
    const minP = filters.minPrice !== '' ? Number(filters.minPrice) : null;
    const maxP = filters.maxPrice !== '' ? Number(filters.maxPrice) : null;
    const now = Date.now();

    const active = listings.filter((item) => {
      if (item.status === 'DRAFT') return false;

      if (filters.onlyAvailable) {
        if (item.status !== 'ACTIVE') return false;
        if (item.listingType === 'BUY_NOW' && (item.stock ?? 0) <= 0) return false;
        if (item.listingType === 'AUCTION' && (item.auctionEndTime ?? 0) <= now) return false;
      }

      if (
        filters.storeId !== 'ALL' &&
        (item.storeId || activeStores[0]?.id) !== filters.storeId
      ) {
        return false;
      }
      if (filters.platform !== 'ALL' && item.platform !== filters.platform) {
        return false;
      }
      if (
        filters.listingType !== 'ALL' &&
        item.listingType !== filters.listingType
      ) {
        return false;
      }
      if (filters.condition !== 'ALL' && item.condition !== filters.condition) {
        return false;
      }
      if (filters.region !== 'ALL' && item.region !== filters.region) {
        return false;
      }

      const effectivePrice =
        item.listingType === 'AUCTION'
          ? (item.bidCount ?? 0) > 0
            ? item.currentBid ?? item.startingBid ?? 0
            : item.startingBid ?? 0
          : item.price ?? 0;

      if (minP !== null && !Number.isNaN(minP) && effectivePrice < minP) {
        return false;
      }
      if (maxP !== null && !Number.isNaN(maxP) && effectivePrice > maxP) {
        return false;
      }

      if (queryLower) {
        const titleEs = (item.title.es || '').toLowerCase();
        const titleEn = (item.title.en || '').toLowerCase();
        const desc = getLocalizedText(item.description, locale).toLowerCase();
        const platformLabel = getCategoryLabel(item.platform, locale).toLowerCase();
        const storeLabel = (item.storeName || getStoreName(item.storeId)).toLowerCase();
        if (
          !titleEs.includes(queryLower) &&
          !titleEn.includes(queryLower) &&
          !desc.includes(queryLower) &&
          !platformLabel.includes(queryLower) &&
          !storeLabel.includes(queryLower)
        ) {
          return false;
        }
      }

      return true;
    });

    const getPrice = (l: Listing) =>
      l.listingType === 'AUCTION'
        ? (l.bidCount ?? 0) > 0
          ? l.currentBid ?? l.startingBid ?? 0
          : l.startingBid ?? 0
        : l.price ?? 0;

    return [...active].sort((a, b) => {
      switch (filters.sortBy) {
        case 'price_asc':
          return getPrice(a) - getPrice(b);
        case 'price_desc':
          return getPrice(b) - getPrice(a);
        case 'ending_soon': {
          const endA =
            a.listingType === 'AUCTION' && a.auctionEndTime
              ? a.auctionEndTime
              : Number.MAX_SAFE_INTEGER;
          const endB =
            b.listingType === 'AUCTION' && b.auctionEndTime
              ? b.auctionEndTime
              : Number.MAX_SAFE_INTEGER;
          return endA - endB;
        }
        case 'newest':
        default:
          return b.createdAt - a.createdAt;
      }
    });
  }, [listings, filters, locale, activeStores, getCategoryLabel, getStoreName]);

  // Build active filter chips so customers see & remove individual filters cleanly
  const activeFilterChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (filters.search.trim()) {
    activeFilterChips.push({
      key: 'search',
      label: `Búsqueda: "${filters.search.trim()}"`,
      onRemove: () => quickUpdateFilter({ search: '' }),
    });
  }
  if (filters.storeId !== 'ALL') {
    activeFilterChips.push({
      key: 'store',
      label: `Tienda: ${getStoreName(filters.storeId)}`,
      onRemove: () => quickUpdateFilter({ storeId: 'ALL' }),
    });
  }
  if (filters.platform !== 'ALL') {
    activeFilterChips.push({
      key: 'platform',
      label: `Categoría: ${getCategoryLabel(filters.platform, locale)}`,
      onRemove: () => quickUpdateFilter({ platform: 'ALL' }),
    });
  }
  if (filters.listingType !== 'ALL') {
    activeFilterChips.push({
      key: 'type',
      label: `Tipo: ${dict.listingTypes[filters.listingType]}`,
      onRemove: () => quickUpdateFilter({ listingType: 'ALL' }),
    });
  }
  if (filters.condition !== 'ALL') {
    activeFilterChips.push({
      key: 'condition',
      label: `Condición: ${dict.conditions[filters.condition]}`,
      onRemove: () => quickUpdateFilter({ condition: 'ALL' }),
    });
  }
  if (filters.region !== 'ALL') {
    activeFilterChips.push({
      key: 'region',
      label: `Región: ${dict.regions[filters.region]}`,
      onRemove: () => quickUpdateFilter({ region: 'ALL' }),
    });
  }
  if (filters.minPrice !== '' || filters.maxPrice !== '') {
    const minText = filters.minPrice
      ? formatPrice(Number(filters.minPrice), locale)
      : '$0';
    const maxText = filters.maxPrice
      ? formatPrice(Number(filters.maxPrice), locale)
      : '∞';
    activeFilterChips.push({
      key: 'price',
      label: `Precio: ${minText} – ${maxText}`,
      onRemove: () => quickUpdateFilter({ minPrice: '', maxPrice: '' }),
    });
  }
  if (filters.onlyAvailable) {
    activeFilterChips.push({
      key: 'available',
      label: 'Solo disponibles',
      onRemove: () => quickUpdateFilter({ onlyAvailable: false }),
    });
  }

  const hasPendingDraftChanges =
    JSON.stringify(draft) !== JSON.stringify(filters);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Preview Mode Banner when Firebase isn't configured */}
      {!isFirebaseConfigured && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-vault-bg p-4 text-sm text-amber-200 shadow-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <p>{dict.hero.demoBanner}</p>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative mb-8 overflow-hidden rounded-3xl border border-vault-border bg-gradient-to-br from-[#23272e] via-[#2b303a] to-[#3a1f24] p-6 sm:p-10">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-600/15 px-3 py-1 text-xs font-semibold text-red-300">
              <Sparkles className="h-3.5 w-3.5" />
              {dict.hero.badge}
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {dict.hero.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              {dict.hero.subtitle}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  quickUpdateFilter({
                    listingType: 'AUCTION',
                    sortBy: 'ending_soon',
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition shadow-lg shadow-red-950/50"
              >
                <Gavel className="h-4 w-4" />
                {dict.hero.liveAuctions}
              </button>
              <button
                type="button"
                onClick={() => quickUpdateFilter({ listingType: 'BUY_NOW' })}
                className="inline-flex items-center gap-2 rounded-xl border border-vault-shell/30 bg-vault-card px-5 py-2.5 text-sm font-semibold text-vault-shell hover:border-red-500/60 hover:text-white transition"
              >
                <ShoppingBag className="h-4 w-4" />
                {dict.hero.browseBuyNow}
              </button>
            </div>
          </div>

          <div className="hidden md:flex shrink-0 items-center justify-center rounded-2xl border border-vault-border bg-vault-bg p-3 shadow-2xl">
            <img
              src="/logo.webp"
              alt={dict.brand.name}
              className="h-40 w-40 rounded-xl object-contain"
            />
          </div>
        </div>
      </section>

      {/* Quick Platform Category Pills */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => quickUpdateFilter({ platform: 'ALL' })}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            filters.platform === 'ALL'
              ? 'bg-red-600 text-white'
              : 'border border-vault-border bg-vault-surface text-slate-300 hover:border-red-500/50'
          }`}
        >
          {dict.platforms.ALL}
        </button>
        {activeCategories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => quickUpdateFilter({ platform: cat.id })}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filters.platform === cat.id
                ? 'bg-red-600 text-white'
                : 'border border-vault-border bg-vault-surface text-slate-300 hover:border-red-500/50'
            }`}
          >
            {getLocalizedText(cat.name, locale)}
          </button>
        ))}
      </div>

      {/* Search & Advanced Filter Panel */}
      <form
        onSubmit={applyFilters}
        className="mb-6 rounded-2xl border border-vault-border bg-vault-surface p-4 sm:p-5 space-y-4 shadow-md"
      >
        {/* Top Search Bar + Toggle Filters + Apply CTA */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={draft.search}
              onChange={(e) => setDraft((prev) => ({ ...prev, search: e.target.value }))}
              placeholder={dict.filters.searchPlaceholder}
              className="w-full rounded-xl border border-vault-border bg-vault-bg py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-vault-border bg-vault-card px-4 py-2.5 text-xs font-bold text-slate-200 hover:border-red-500 transition"
            >
              <Filter className="h-4 w-4 text-red-400" />
              Filtros
              {activeFilterChips.length > 0 && (
                <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] text-white">
                  {activeFilterChips.length}
                </span>
              )}
              {filtersOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition shadow ${
                hasPendingDraftChanges
                  ? 'bg-red-600 hover:bg-red-500 ring-2 ring-red-400/50'
                  : 'bg-red-600 hover:bg-red-500'
              }`}
            >
              <Check className="h-4 w-4" />
              Aplicar Filtros
            </button>
          </div>
        </div>

        {/* Collapsible Filter Controls */}
        {filtersOpen && (
          <div className="space-y-4 border-t border-vault-border pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {/* Store */}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Tienda
                </label>
                <select
                  value={draft.storeId}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, storeId: e.target.value }))
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                >
                  <option value="ALL">Todas las Tiendas</option>
                  {activeStores.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Listing Type */}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {dict.filters.listingType}
                </label>
                <select
                  value={draft.listingType}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      listingType: e.target.value as ListingType | 'ALL',
                    }))
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                >
                  <option value="ALL">{dict.listingTypes.ALL}</option>
                  <option value="BUY_NOW">{dict.listingTypes.BUY_NOW}</option>
                  <option value="AUCTION">{dict.listingTypes.AUCTION}</option>
                </select>
              </div>

              {/* Condition */}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {dict.filters.condition}
                </label>
                <select
                  value={draft.condition}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      condition: e.target.value as ItemCondition | 'ALL',
                    }))
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                >
                  <option value="ALL">{dict.conditions.ALL}</option>
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {dict.conditions[c]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Region */}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Región
                </label>
                <select
                  value={draft.region}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      region: e.target.value as RegionCode | 'ALL',
                    }))
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                >
                  <option value="ALL">Todas las Regiones</option>
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {dict.regions[r]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sort */}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {dict.filters.sortBy}
                </label>
                <select
                  value={draft.sortBy}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      sortBy: e.target.value as MarketplaceFilters['sortBy'],
                    }))
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                >
                  <option value="newest">{dict.filters.sortNewest}</option>
                  <option value="ending_soon">{dict.filters.sortEndingSoon}</option>
                  <option value="price_asc">{dict.filters.sortPriceAsc}</option>
                  <option value="price_desc">{dict.filters.sortPriceDesc}</option>
                </select>
              </div>
            </div>

            {/* Price Range (CLP) + Presets + Only Available Toggle */}
            <div className="flex flex-col gap-3 border-t border-vault-border/70 pt-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Rango de Precio ($ CLP)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Mín CLP"
                    value={draft.minPrice}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, minPrice: e.target.value }))
                    }
                    className="w-32 rounded-xl border border-vault-border bg-vault-bg px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                  <span className="text-slate-400">–</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Máx CLP"
                    value={draft.maxPrice}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, maxPrice: e.target.value }))
                    }
                    className="w-32 rounded-xl border border-vault-border bg-vault-bg px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {PRICE_PRESETS.map((preset) => {
                      const active =
                        draft.minPrice === preset.min &&
                        draft.maxPrice === preset.max;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              minPrice: preset.min,
                              maxPrice: preset.max,
                            }))
                          }
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            active
                              ? 'border-red-500 bg-red-600/20 text-red-300'
                              : 'border-vault-border bg-vault-card text-slate-300 hover:border-red-500/60'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.onlyAvailable}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        onlyAvailable: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded accent-red-600"
                  />
                  Solo disponibles / en stock
                </label>

                {activeFilterChips.length > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-400 hover:text-red-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {dict.filters.reset}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Active Filter Chips + Results Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-vault-border/70 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
              <SlidersHorizontal className="h-3.5 w-3.5 text-red-400" />
              {filteredListings.length} {dict.filters.resultsCount}
            </span>
            {activeFilterChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-600/15 px-2.5 py-1 text-[11px] font-semibold text-red-200"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.onRemove}
                  className="rounded-full hover:text-white"
                  aria-label={`Quitar filtro ${chip.label}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </form>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-80 animate-pulse rounded-2xl border border-vault-border bg-vault-card"
            />
          ))}
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="rounded-2xl border border-vault-border bg-vault-surface p-12 text-center">
          <p className="text-lg font-semibold text-white">
            {dict.filters.noResults}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            {dict.filters.noResultsHint}
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
          >
            {dict.filters.reset}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}
