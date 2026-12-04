'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Gavel,
  Package,
  Trophy,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { formatDateTime } from '@/lib/format';
import { subscribeToUserBids } from '@/lib/services/bidding';
import { subscribeToListings } from '@/lib/services/listings';
import { subscribeToBuyerOrders } from '@/lib/services/orders';
import { Bid, Listing, Locale, Order, ShippingAddress } from '@/types/marketplace';
import { CountdownTimer } from './CountdownTimer';

type AccountTab = 'bids' | 'won' | 'orders';

export function BuyerDashboardClient({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const { user, profile, loading } = useAuth();
  const { formatPrice } = useStoreConfig();
  const searchParams = useSearchParams();
  const paymentStatusParam = searchParams.get('payment');
  const [activeTab, setActiveTab] = useState<AccountTab>(
    paymentStatusParam ? 'orders' : 'bids'
  );

  const [listings, setListings] = useState<Listing[]>([]);
  const [userBids, setUserBids] = useState<Bid[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // Won auction checkout modal
  const [checkoutListing, setCheckoutListing] = useState<Listing | null>(null);
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [address, setAddress] = useState<ShippingAddress>({
    fullName: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: '',
  });

  useEffect(() => {
    if (!user) return;
    const unsubListings = subscribeToListings(setListings);
    const unsubBids = subscribeToUserBids(user.uid, setUserBids);
    const unsubOrders = subscribeToBuyerOrders(user.uid, setOrders);
    return () => {
      unsubListings();
      unsubBids();
      unsubOrders();
    };
  }, [user]);

  const now = Date.now();

  // Map user's highest bid per listingId
  const userMaxBidByListing = useMemo(() => {
    const map = new Map<string, number>();
    for (const bid of userBids) {
      const existing = map.get(bid.listingId) ?? 0;
      if (bid.amount > existing) {
        map.set(bid.listingId, bid.amount);
      }
    }
    return map;
  }, [userBids]);

  const activeBidEntries = useMemo(() => {
    if (!user) return [];
    return listings
      .filter(
        (l) =>
          l.listingType === 'AUCTION' &&
          l.status === 'ACTIVE' &&
          (l.auctionEndTime ?? 0) > now &&
          userMaxBidByListing.has(l.id)
      )
      .map((listing) => ({
        listing,
        userHighestBid: userMaxBidByListing.get(listing.id) ?? 0,
        isWinning: listing.highestBidderId === user.uid,
      }));
  }, [listings, user, userMaxBidByListing, now]);

  const wonAuctions = useMemo(() => {
    if (!user) return [];
    return listings.filter((l) => {
      if (l.listingType !== 'AUCTION') return false;
      const ended = l.status === 'ENDED' || (l.auctionEndTime ?? 0) <= now;
      const reserveOk = l.reservePrice == null || Boolean(l.reserveMet);
      return (
        ended &&
        reserveOk &&
        l.highestBidderId === user.uid &&
        !l.auctionOrderCreated
      );
    });
  }, [listings, user, now]);

  const handleAuctionCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !checkoutListing) return;
    setCheckoutError(null);
    setSubmittingCheckout(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/payments/mercadopago/create-preference', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          listingId: checkoutListing.id,
          orderType: 'AUCTION_WIN',
          quantity: 1,
          shippingAddress: {
            ...address,
            country: address.country || 'Chile',
          },
        }),
      });

      const data = (await res.json()) as {
        initPoint?: string;
        error?: string;
        message?: string;
      };

      if (!res.ok || !data.initPoint) {
        setCheckoutError(data.message || data.error || dict.errors.generic);
        return;
      }

      window.location.href = data.initPoint;
    } catch {
      setCheckoutError(dict.errors.generic);
    } finally {
      setSubmittingCheckout(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-slate-400">
        Loading...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-2xl border border-vault-border bg-vault-card p-8 space-y-4">
          <p className="text-base font-semibold text-white">
            {dict.account.signInRequired}
          </p>
          <Link
            href={`/${locale}/auth`}
            className="inline-block rounded-xl bg-red-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-red-500"
          >
            {dict.nav.signIn}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1f2329] sm:text-3xl">
          {dict.account.title}
        </h1>
        <p className="mt-1 text-sm text-[#4b505a]">{dict.account.subtitle}</p>
      </div>

      {/* MercadoPago Return Banner */}
      {paymentStatusParam && (
        <div
          className={`flex items-center gap-3 rounded-2xl border p-4 text-sm font-semibold ${
            paymentStatusParam === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800'
              : paymentStatusParam === 'pending'
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-900'
              : 'border-red-500/40 bg-red-500/15 text-red-900'
          }`}
        >
          <CreditCard className="h-5 w-5 shrink-0" />
          <span>
            {paymentStatusParam === 'success'
              ? '¡Pago aprobado en MercadoPago! Tu pedido está confirmado.'
              : paymentStatusParam === 'pending'
              ? 'Tu pago en MercadoPago está pendiente de confirmación.'
              : 'El pago en MercadoPago fue cancelado o rechazado. Puedes intentarlo nuevamente.'}
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-vault-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('bids')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'bids'
              ? 'bg-red-600 text-white'
              : 'bg-vault-surface text-slate-400 hover:text-white'
          }`}
        >
          <Gavel className="h-4 w-4" />
          {dict.account.tabActiveBids} ({activeBidEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('won')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'won'
              ? 'bg-red-600 text-white'
              : 'bg-vault-surface text-slate-400 hover:text-white'
          }`}
        >
          <Trophy className="h-4 w-4" />
          {dict.account.tabWonAuctions} ({wonAuctions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'orders'
              ? 'bg-red-600 text-white'
              : 'bg-vault-surface text-slate-400 hover:text-white'
          }`}
        >
          <Package className="h-4 w-4" />
          {dict.account.tabOrders} ({orders.length})
        </button>
      </div>

      {/* Active Bids */}
      {activeTab === 'bids' && (
        activeBidEntries.length === 0 ? (
          <div className="rounded-2xl border border-vault-border bg-vault-surface p-12 text-center text-sm text-slate-400">
            {dict.account.noActiveBids}
          </div>
        ) : (
          <div className="space-y-3">
            {activeBidEntries.map(({ listing, userHighestBid, isWinning }) => (
              <div
                key={listing.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-vault-border bg-vault-card p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={listing.images[0] || ''}
                    alt={getLocalizedText(listing.title, locale)}
                    className="h-16 w-16 rounded-xl object-cover border border-vault-border"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      {isWinning ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {dict.account.statusWinning}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-bold text-rose-300">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {dict.account.statusOutbid}
                        </span>
                      )}
                      {listing.auctionEndTime && (
                        <CountdownTimer
                          targetTimeMs={listing.auctionEndTime}
                          endedLabel={dict.card.ended}
                        />
                      )}
                    </div>
                    <Link
                      href={`/${locale}/listings/${listing.id}`}
                      className="mt-1 block text-sm font-bold text-white hover:text-red-300"
                    >
                      {getLocalizedText(listing.title, locale)}
                    </Link>
                    <p className="mt-1 text-xs text-slate-400">
                      {dict.account.yourHighestBid}:{' '}
                      <span className="font-mono font-semibold text-white">
                        {formatPrice(userHighestBid, locale)}
                      </span>{' '}
                      â€¢ {dict.account.currentHighBid}:{' '}
                      <span className="font-mono font-semibold text-amber-300">
                        {formatPrice(listing.currentBid ?? 0, locale)}
                      </span>
                    </p>
                  </div>
                </div>

                <Link
                  href={`/${locale}/listings/${listing.id}`}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-center text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  {isWinning ? dict.card.viewItem : dict.account.bidAgain}
                </Link>
              </div>
            ))}
          </div>
        )
      )}

      {/* Won Auctions Awaiting Checkout */}
      {activeTab === 'won' && (
        wonAuctions.length === 0 ? (
          <div className="rounded-2xl border border-vault-border bg-vault-surface p-12 text-center text-sm text-slate-400">
            {dict.account.noWonAuctions}
          </div>
        ) : (
          <div className="space-y-3">
            {wonAuctions.map((listing) => (
              <div
                key={listing.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-vault-card p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={listing.images[0] || ''}
                    alt={getLocalizedText(listing.title, locale)}
                    className="h-16 w-16 rounded-xl object-cover border border-vault-border"
                  />
                  <div>
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                      {dict.account.awaitingCheckout}
                    </span>
                    <p className="mt-1 text-sm font-bold text-white">
                      {getLocalizedText(listing.title, locale)}
                    </p>
                    <p className="mt-0.5 font-mono text-base font-extrabold text-emerald-400">
                      {formatPrice(listing.currentBid ?? 0, locale)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCheckoutListing(listing);
                    setCheckoutError(null);
                    setAddress((prev) => ({
                      ...prev,
                      fullName: prev.fullName || profile?.displayName || '',
                    }));
                  }}
                  className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
                >
                  {dict.account.completeCheckout}
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* Past Orders */}
      {activeTab === 'orders' && (
        orders.length === 0 ? (
          <div className="rounded-2xl border border-vault-border bg-vault-surface p-12 text-center text-sm text-slate-400">
            {dict.account.noOrders}
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-vault-border bg-vault-card p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  {order.listingImage && (
                    <img
                      src={order.listingImage}
                      alt={getLocalizedText(order.listingTitle, locale)}
                      className="h-16 w-16 rounded-xl object-cover border border-vault-border"
                    />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">
                        {dict.account.orderId} #{order.id.slice(0, 8)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          order.status === 'SHIPPED' ||
                          order.status === 'DELIVERED'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {dict.orderStatuses[order.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-white">
                      {getLocalizedText(order.listingTitle, locale)} ({dict.account.qty}:{' '}
                      {order.quantity})
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatDateTime(order.createdAt, locale)}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                      <Truck className="h-3.5 w-3.5 text-red-400" />
                      {order.trackingNumber ? (
                        <span className="text-red-300">
                          {dict.account.tracking}: {order.carrier} â€”{' '}
                          <span className="font-mono">{order.trackingNumber}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          {dict.account.notShippedYet}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="text-lg font-extrabold text-white">
                  {formatPrice(order.totalAmount, locale)}
                </span>
              </div>
            ))}
          </div>
        )
      )}

      {/* Won Auction Checkout Modal */}
      {checkoutListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-vault-border bg-vault-surface p-6">
            <div className="flex items-center justify-between border-b border-vault-border pb-3">
              <h3 className="text-lg font-bold text-white">
                {dict.pdp.checkoutTitle}
              </h3>
              <button
                type="button"
                onClick={() => setCheckoutListing(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAuctionCheckout} className="mt-4 space-y-3">
              <div className="rounded-xl border border-vault-border bg-vault-bg p-3 text-sm">
                <p className="font-semibold text-white">
                  {getLocalizedText(checkoutListing.title, locale)}
                </p>
                <p className="mt-1 font-bold text-emerald-400">
                  {dict.pdp.total}:{' '}
                  {formatPrice(checkoutListing.currentBid ?? 0, locale)}
                </p>
              </div>
              <input
                required
                placeholder={dict.pdp.fullName}
                value={address.fullName}
                onChange={(e) =>
                  setAddress({ ...address, fullName: e.target.value })
                }
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
              />
              <input
                required
                placeholder={dict.pdp.street}
                value={address.street}
                onChange={(e) =>
                  setAddress({ ...address, street: e.target.value })
                }
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder={dict.pdp.city}
                  value={address.city}
                  onChange={(e) =>
                    setAddress({ ...address, city: e.target.value })
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
                />
                <input
                  required
                  placeholder={dict.pdp.state}
                  value={address.state}
                  onChange={(e) =>
                    setAddress({ ...address, state: e.target.value })
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder={dict.pdp.postalCode}
                  value={address.postalCode}
                  onChange={(e) =>
                    setAddress({ ...address, postalCode: e.target.value })
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
                />
                <input
                  required
                  placeholder={dict.pdp.country}
                  value={address.country}
                  onChange={(e) =>
                    setAddress({ ...address, country: e.target.value })
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
                />
              </div>
              {checkoutError && (
                <p className="text-xs text-rose-400">{checkoutError}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutListing(null)}
                  className="rounded-xl border border-vault-border px-4 py-2 text-sm text-slate-300"
                >
                  {dict.pdp.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submittingCheckout}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                >
                  {submittingCheckout
                    ? dict.pdp.processingOrder
                    : dict.pdp.confirmPurchase}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
