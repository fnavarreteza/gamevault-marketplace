'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckSquare, Globe2, Layers, Shield } from 'lucide-react';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { subscribeToListing } from '@/lib/services/listings';
import { Listing, Locale } from '@/types/marketplace';
import { ImageGallery } from './ImageGallery';
import { BuyNowPanel } from './BuyNowPanel';
import { AuctionPanel } from './AuctionPanel';

export function ProductDetailClient({
  listingId,
  locale,
}: {
  listingId: string;
  locale: Locale;
}) {
  const dict = getDictionary(locale);
  const { getCategoryLabel, getStoreName } = useStoreConfig();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeToListing(
      listingId,
      (item) => {
        setListing(item);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [listingId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-vault-card lg:col-span-7" />
          <div className="h-96 animate-pulse rounded-2xl bg-vault-card lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="text-xl font-bold text-[#1f2329]">{dict.pdp.notFound}</p>
        <Link
          href={`/${locale}`}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500"
        >
          <ArrowLeft className="h-4 w-4" />
          {dict.pdp.backToMarketplace}
        </Link>
      </div>
    );
  }

  const title = getLocalizedText(listing.title, locale);
  const description = getLocalizedText(listing.description, locale);
  const accessories = getLocalizedText(listing.includedAccessories, locale);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href={`/${locale}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#323844] hover:text-red-600 transition"
      >
        <ArrowLeft className="h-4 w-4" />
        {dict.pdp.backToMarketplace}
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Gallery + Description + Specs */}
        <div className="space-y-8 lg:col-span-7">
          <ImageGallery
            images={listing.images}
            alt={title}
            zoomHint={dict.pdp.clickToZoom}
          />

          {/* Description */}
          <div className="rounded-2xl border border-vault-border bg-vault-card p-6">
            <h2 className="text-lg font-bold text-white">
              {dict.pdp.description}
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300">
              {description}
            </p>
          </div>

          {/* Specifications */}
          <div className="rounded-2xl border border-vault-border bg-vault-card p-6">
            <h2 className="text-lg font-bold text-white mb-4">
              {dict.pdp.specifications}
            </h2>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-vault-border bg-vault-surface p-4">
                <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-400">
                  <Layers className="h-3.5 w-3.5 text-red-400" />
                  {dict.pdp.platform}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-white">
                  {getCategoryLabel(listing.platform, locale)}
                </dd>
              </div>
              <div className="rounded-xl border border-vault-border bg-vault-surface p-4">
                <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-400">
                  <Globe2 className="h-3.5 w-3.5 text-red-400" />
                  {dict.pdp.region}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-white">
                  {dict.regions[listing.region]}
                </dd>
              </div>
              <div className="rounded-xl border border-vault-border bg-vault-surface p-4">
                <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-400">
                  <Shield className="h-3.5 w-3.5 text-red-400" />
                  {dict.pdp.condition}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-white">
                  {dict.conditions[listing.condition]}
                </dd>
              </div>
              <div className="rounded-xl border border-vault-border bg-vault-surface p-4 sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-400">
                  <CheckSquare className="h-3.5 w-3.5 text-red-400" />
                  {dict.pdp.includedAccessories}
                </dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {accessories || 'â€”'}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right: Title + Buy Now OR Live Auction Panel */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <div className="mb-2 flex flex-wrap gap-2">
              <span className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white">
                {listing.storeName || getStoreName(listing.storeId)}
              </span>
              <span className="rounded-md border border-vault-border bg-vault-surface px-2.5 py-1 text-xs font-semibold text-slate-200">
                {getCategoryLabel(listing.platform, locale)}
              </span>
              <span className="rounded-md border border-vault-border bg-vault-surface px-2.5 py-1 text-xs font-medium text-slate-200">
                {dict.conditions[listing.condition]}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1f2329] sm:text-3xl">
              {title}
            </h1>
          </div>

          {listing.listingType === 'AUCTION' ? (
            <AuctionPanel listing={listing} locale={locale} />
          ) : (
            <BuyNowPanel listing={listing} locale={locale} />
          )}
        </div>
      </div>
    </div>
  );
}
