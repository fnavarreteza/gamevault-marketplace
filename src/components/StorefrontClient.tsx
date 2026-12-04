'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Gavel,
  RotateCcw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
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
} from '@/types/marketplace';
import { ListingCard } from './ListingCard';

const INITIAL_FILTERS: MarketplaceFilters = {
  search: '',
  storeId: 'ALL',
  platform: 'ALL',
  listingType: 'ALL',
  condition: 'ALL',
  minPrice: '',
  maxPrice: '',
  sortBy: 'newest',
};

export function StorefrontClient({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const { activeCategories, activeStores, getCategoryLabel } = useStoreConfig();
  const searchParams = useSearchParams();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<MarketplaceFilters>(INITIAL_FILTERS);

  useEffect(() => {
    const typeParam = searchParams.get('type');
    if (typeParam === 'AUCTION' || typeParam === 'BUY_NOW') {
      setFilters((prev) => ({ ...prev, listingType: typeParam }));
    } else if (!typeParam) {
      setFilters((prev) =>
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

  const filteredListings = useMemo(() => {
    const queryLower = filters.search.trim().toLowerCase();
    const minP = filters.minPrice !== '' ? Number(filters.minPrice) : null;
    const maxP = filters.maxPrice !== '' ? Number(filters.maxPrice) : null;

    const active = listings.filter((item) => {
      if (item.status === 'DRAFT') return false;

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
        const titleEn = item.title.en.toLowerCase();
        const titleEs = item.title.es.toLowerCase();
        const desc = getLocalizedText(item.description, locale).toLowerCase();
        const platformLabel = getCategoryLabel(item.platform, locale).toLowerCase();
        if (
          !titleEn.includes(queryLower) &&
          !titleEs.includes(queryLower) &&
          !desc.includes(queryLower) &&
          !platformLabel.includes(queryLower)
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
  }, [listings, filters, locale, dict.platforms]);

  const hasActiveFilters =
    filters.search !== '' ||
    filters.storeId !== 'ALL' ||
    filters.platform !== 'ALL' ||
    filters.listingType !== 'ALL' ||
    filters.condition !== 'ALL' ||
    filters.minPrice !== '' ||
    filters.maxPrice !== '';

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
                  setFilters((prev) => ({
                    ...prev,
                    listingType: 'AUCTION',
                    sortBy: 'ending_soon',
                  }))
                }
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition shadow-lg shadow-red-950/50"
              >
                <Gavel className="h-4 w-4" />
                {dict.hero.liveAuctions}
              </button>
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, listingType: 'BUY_NOW' }))
                }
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
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, platform: 'ALL' }))}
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
            onClick={() => setFilters((prev) => ({ ...prev, platform: cat.id }))}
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

      {/* Filter Bar */}
      <div className="mb-8 rounded-2xl border border-vault-border bg-vault-surface p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search */}
          <div className="relative md:col-span-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value }))
              }
              placeholder={dict.filters.searchPlaceholder}
              className="w-full rounded-xl border border-vault-border bg-vault-bg py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          {/* Store Filter */}
          <div className="md:col-span-2">
            <select
              value={filters.storeId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, storeId: e.target.value }))
              }
              aria-label="Tienda"
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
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
          <div className="md:col-span-2">
            <select
              value={filters.listingType}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  listingType: e.target.value as ListingType | 'ALL',
                }))
              }
              aria-label={dict.filters.listingType}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              <option value="ALL">{dict.listingTypes.ALL}</option>
              <option value="BUY_NOW">{dict.listingTypes.BUY_NOW}</option>
              <option value="AUCTION">{dict.listingTypes.AUCTION}</option>
            </select>
          </div>

          {/* Condition */}
          <div className="md:col-span-2">
            <select
              value={filters.condition}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  condition: e.target.value as ItemCondition | 'ALL',
                }))
              }
              aria-label={dict.filters.condition}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              <option value="ALL">{dict.conditions.ALL}</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {dict.conditions[c]}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range */}
          <div className="flex items-center gap-2 md:col-span-1">
            <input
              type="number"
              min="0"
              placeholder={dict.filters.minPrice}
              value={filters.minPrice}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, minPrice: e.target.value }))
              }
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-2.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
            <span className="text-slate-500">-</span>
            <input
              type="number"
              min="0"
              placeholder={dict.filters.maxPrice}
              value={filters.maxPrice}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))
              }
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-2.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          {/* Sort */}
          <div className="md:col-span-2">
            <select
              value={filters.sortBy}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  sortBy: e.target.value as MarketplaceFilters['sortBy'],
                }))
              }
              aria-label={dict.filters.sortBy}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              <option value="newest">{dict.filters.sortNewest}</option>
              <option value="ending_soon">{dict.filters.sortEndingSoon}</option>
              <option value="price_asc">{dict.filters.sortPriceAsc}</option>
              <option value="price_desc">{dict.filters.sortPriceDesc}</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {filteredListings.length} {dict.filters.resultsCount}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => setFilters(INITIAL_FILTERS)}
              className="inline-flex items-center gap-1 font-medium text-red-400 hover:text-red-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {dict.filters.reset}
            </button>
          )}
        </div>
      </div>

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
            onClick={() => setFilters(INITIAL_FILTERS)}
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
