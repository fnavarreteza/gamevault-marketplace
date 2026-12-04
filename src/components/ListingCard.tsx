'use client';

import React from 'react';
import Link from 'next/link';
import { Gavel, ShoppingBag, Tag } from 'lucide-react';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { Listing, Locale } from '@/types/marketplace';
import { CountdownTimer } from './CountdownTimer';

interface ListingCardProps {
  listing: Listing;
  locale: Locale;
}

export function ListingCard({ listing, locale }: ListingCardProps) {
  const dict = getDictionary(locale);
  const { formatPrice, getCategoryLabel, getStoreName } = useStoreConfig();
  const title = getLocalizedText(listing.title, locale);
  const isAuction = listing.listingType === 'AUCTION';
  const bidCount = listing.bidCount ?? 0;
  const displayPrice = isAuction
    ? bidCount > 0
      ? listing.currentBid ?? listing.startingBid ?? 0
      : listing.startingBid ?? 0
    : listing.price ?? 0;

  const now = Date.now();
  const isScheduled =
    isAuction &&
    listing.status === 'ACTIVE' &&
    (listing.auctionStartTime ?? 0) > now;

  const isEnded =
    listing.status === 'ENDED' ||
    listing.status === 'SOLD' ||
    (isAuction && (listing.auctionEndTime ?? 0) <= now);

  return (
    <Link
      href={`/${locale}/listings/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-vault-border bg-vault-card transition duration-200 hover:-translate-y-0.5 hover:border-red-500/60 hover:shadow-xl hover:shadow-red-950/40"
    >
      {/* Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-vault-surface">
        {listing.images[0] ? (
          <img
            src={listing.images[0]}
            alt={title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-600">
            <Tag className="h-10 w-10" />
          </div>
        )}

        {/* Listing Type Badge */}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          {isAuction ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-950 shadow">
              <Gavel className="h-3 w-3" />
              {dict.listingTypes.AUCTION}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-950 shadow">
              <ShoppingBag className="h-3 w-3" />
              {dict.listingTypes.BUY_NOW}
            </span>
          )}
        </div>

        {/* Platform Badge */}
        <span className="absolute right-3 top-3 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
          {getCategoryLabel(listing.platform, locale)}
        </span>

        {/* Condition Badge */}
        <span className="absolute bottom-3 left-3 rounded-md bg-slate-950/85 px-2 py-0.5 text-[11px] font-medium text-red-200 border border-red-500/30">
          {dict.conditions[listing.condition]}
        </span>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="mb-1 text-[11px] font-semibold text-red-400">
            {listing.storeName || getStoreName(listing.storeId)}
          </p>
          <h3 className="line-clamp-2 text-sm font-semibold text-white group-hover:text-red-300 transition">
            {title}
          </h3>
        </div>

        <div className="mt-4 space-y-2 border-t border-vault-border/80 pt-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {isAuction
                  ? bidCount > 0
                    ? dict.card.currentBid
                    : dict.card.startingBid
                  : dict.card.buyNowPrice}
              </p>
              <p className="text-lg font-bold text-white">
                {formatPrice(displayPrice, locale)}
              </p>
            </div>

            {isAuction ? (
              <span className="rounded-md bg-vault-surface px-2 py-1 text-xs font-medium text-slate-300">
                {bidCount} {bidCount === 1 ? dict.card.bid : dict.card.bids}
              </span>
            ) : (
              <span
                className={`rounded-md px-2 py-1 text-xs font-medium ${
                  (listing.stock ?? 0) > 0 && listing.status === 'ACTIVE'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-rose-500/15 text-rose-300'
                }`}
              >
                {(listing.stock ?? 0) > 0 && listing.status === 'ACTIVE'
                  ? `${listing.stock} ${dict.card.inStock}`
                  : dict.card.outOfStock}
              </span>
            )}
          </div>

          {isAuction && (listing.auctionEndTime || listing.auctionStartTime) && (
            <div className="flex items-center justify-between pt-1">
              {isScheduled && listing.auctionStartTime ? (
                <CountdownTimer
                  targetTimeMs={listing.auctionStartTime}
                  endedLabel="En Vivo"
                  prefixLabel={dict.card.startsIn}
                />
              ) : listing.auctionEndTime ? (
                <CountdownTimer
                  targetTimeMs={listing.auctionEndTime}
                  endedLabel={dict.card.ended}
                  prefixLabel={!isEnded ? dict.card.endsIn : undefined}
                />
              ) : null}
              {listing.reservePrice != null && (
                <span
                  className={`text-[11px] font-medium ${
                    listing.reserveMet ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {listing.reserveMet
                    ? dict.card.reserveMet
                    : dict.card.reserveNotMet}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
