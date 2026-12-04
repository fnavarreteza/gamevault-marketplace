'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Gavel,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getDictionary } from '@/i18n/dictionaries';
import { formatDateTime } from '@/lib/format';
import {
  placeBidAtomic,
  subscribeToListingBids,
} from '@/lib/services/bidding';
import { Bid, Listing, Locale } from '@/types/marketplace';
import { CountdownTimer } from './CountdownTimer';

interface AuctionPanelProps {
  listing: Listing;
  locale: Locale;
}

export function AuctionPanel({ listing, locale }: AuctionPanelProps) {
  const dict = getDictionary(locale);
  const { user, profile } = useAuth();
  const { formatPrice } = useStoreConfig();
  const [bids, setBids] = useState<Bid[]>([]);
  const [now, setNow] = useState<number>(() => Date.now());
  const [bidInput, setBidInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const bidCount = listing.bidCount ?? 0;
  const startingBid = listing.startingBid ?? 1;
  const currentBid = listing.currentBid ?? 0;
  const minIncrement = listing.minBidIncrement ?? 1;
  const minNextBid =
    bidCount > 0
      ? Math.round((currentBid + minIncrement) * 100) / 100
      : startingBid;

  const startTime = listing.auctionStartTime ?? 0;
  const endTime = listing.auctionEndTime ?? 0;
  const notStarted = now < startTime;
  const isEnded =
    listing.status === 'ENDED' ||
    listing.status === 'SOLD' ||
    now >= endTime;
  const isLive = listing.status === 'ACTIVE' && !notStarted && !isEnded;
  const isUserWinning = Boolean(user && listing.highestBidderId === user.uid);

  useEffect(() => {
    setBidInput(String(minNextBid));
  }, [minNextBid]);

  useEffect(() => {
    const unsub = subscribeToListingBids(listing.id, setBids);
    return () => unsub();
  }, [listing.id]);

  const handlePlaceBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSuccessMsg(null);

    const parsedAmount = Number(bidInput);
    if (Number.isNaN(parsedAmount) || parsedAmount < minNextBid) {
      setError(dict.errors.bidTooLow);
      return;
    }

    setSubmitting(true);
    try {
      const result = await placeBidAtomic({
        listingId: listing.id,
        bidderId: user.uid,
        bidderDisplayName: profile?.displayName || user.email || 'Gamer',
        amount: parsedAmount,
      });

      setSuccessMsg(
        result.triggeredAntiSnipe
          ? dict.pdp.bidExtendedSuccess
          : dict.pdp.bidSuccess
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'FIREBASE_NOT_CONFIGURED') {
        setError(dict.errors.firebaseNotConfigured);
      } else if (code === 'BID_TOO_LOW') {
        setError(dict.errors.bidTooLow);
      } else if (code === 'ALREADY_HIGHEST_BIDDER') {
        setError(dict.errors.alreadyHighestBidder);
      } else if (code === 'AUCTION_NOT_ACTIVE') {
        setError(dict.errors.auctionNotActive);
      } else {
        setError(dict.errors.generic);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Bidding Card */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
              isLive
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-slate-700/60 text-slate-300'
            }`}
          >
            <Gavel className="h-3.5 w-3.5" />
            {isLive
              ? dict.pdp.liveAuction
              : notStarted
              ? dict.pdp.auctionNotStarted
              : dict.pdp.auctionEnded}
          </span>

          {/* Reserve Indicator */}
          {listing.reservePrice != null ? (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                listing.reserveMet
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-slate-800 text-slate-300 border border-vault-border'
              }`}
            >
              {listing.reserveMet
                ? dict.pdp.reserveMetBadge
                : dict.pdp.reserveNotMetBadge}
            </span>
          ) : (
            <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300">
              {dict.pdp.noReserveBadge}
            </span>
          )}
        </div>

        {/* Current Bid + Countdown */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {bidCount > 0
                ? dict.pdp.currentHighestBid
                : dict.pdp.startingBidLabel}
            </p>
            <p className="mt-1 text-3xl font-extrabold text-white">
              {formatPrice(bidCount > 0 ? currentBid : startingBid, locale)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {bidCount} {bidCount === 1 ? dict.card.bid : dict.card.bids}
              {listing.highestBidderName && (
                <>
                  {' '}
                  â€¢ <span className="text-slate-200">{listing.highestBidderName}</span>
                </>
              )}
            </p>
          </div>

          <CountdownTimer
            targetTimeMs={notStarted ? startTime : endTime}
            endedLabel={dict.pdp.auctionEnded}
            prefixLabel={
              notStarted
                ? dict.card.startsIn
                : isLive
                ? dict.card.endsIn
                : undefined
            }
            size="lg"
            onExpire={() => setNow(Date.now())}
          />
        </div>

        {/* Winning Banner */}
        {isUserWinning && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-300">
            <Trophy className="h-4 w-4 shrink-0" />
            {dict.pdp.youAreWinning}
          </div>
        )}

        {/* Bid Form */}
        {isLive && (
          <div className="space-y-3 border-t border-vault-border pt-4">
            <p className="text-xs text-slate-400">
              {dict.pdp.minNextBid}:{' '}
              <span className="font-semibold text-white">
                {formatPrice(minNextBid, locale)}
              </span>{' '}
              (+{formatPrice(minIncrement, locale)})
            </p>

            {user ? (
              <form onSubmit={handlePlaceBid} className="space-y-3">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-slate-400">
                      $
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min={minNextBid}
                      value={bidInput}
                      onChange={(e) => setBidInput(e.target.value)}
                      disabled={submitting || isUserWinning}
                      aria-label={dict.pdp.yourBidAmount}
                      className="w-full rounded-xl border border-vault-border bg-vault-bg py-3 pl-8 pr-3 font-mono text-base font-bold text-white focus:border-amber-500 focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || isUserWinning}
                    className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition disabled:opacity-50"
                  >
                    {submitting ? dict.pdp.placingBid : dict.pdp.placeBidCta}
                  </button>
                </div>

                {/* Quick Increment Buttons */}
                <div className="flex flex-wrap gap-2">
                  {[0, minIncrement, minIncrement * 2, minIncrement * 5].map(
                    (extra) => {
                      const quickVal =
                        Math.round((minNextBid + extra) * 100) / 100;
                      return (
                        <button
                          key={quickVal}
                          type="button"
                          disabled={isUserWinning}
                          onClick={() => setBidInput(String(quickVal))}
                          className="rounded-lg border border-vault-border bg-vault-surface px-3 py-1 text-xs font-semibold text-slate-200 hover:border-amber-500/60 hover:text-amber-300 disabled:opacity-40"
                        >
                          {formatPrice(quickVal, locale)}
                        </button>
                      );
                    }
                  )}
                </div>
              </form>
            ) : (
              <Link
                href={`/${locale}/auth`}
                className="block w-full rounded-xl bg-red-600 py-3.5 text-center text-sm font-bold text-white hover:bg-red-500 transition"
              >
                {dict.pdp.signInToBid}
              </Link>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {successMsg}
              </div>
            )}
          </div>
        )}

        {/* Anti-Sniping Notice */}
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p>{dict.pdp.antiSnipeNotice}</p>
        </div>
      </div>

      {/* Bid History Table */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white">
            {dict.pdp.bidHistory}
          </h3>
          <span className="text-xs text-slate-400">
            {bids.length} {bids.length === 1 ? dict.card.bid : dict.card.bids}
          </span>
        </div>

        {bids.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">
            {dict.pdp.noBidsYet}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-vault-border text-xs uppercase text-slate-400">
                  <th className="pb-2.5 font-medium">{dict.pdp.bidder}</th>
                  <th className="pb-2.5 font-medium">{dict.pdp.amount}</th>
                  <th className="pb-2.5 text-right font-medium">
                    {dict.pdp.time}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vault-border/60">
                {bids.map((bid, idx) => (
                  <tr key={bid.id} className={idx === 0 ? 'bg-amber-500/5' : ''}>
                    <td className="py-2.5 font-mono text-xs text-slate-200">
                      <span className="font-semibold">{bid.bidderUsername}</span>
                      {bid.triggeredAntiSnipe && (
                        <span className="ml-2 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-rose-300">
                          {dict.pdp.extendedTag}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 font-mono font-bold text-white">
                      {formatPrice(bid.amount, locale)}
                    </td>
                    <td className="py-2.5 text-right text-xs text-slate-400">
                      {formatDateTime(bid.createdAt, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
