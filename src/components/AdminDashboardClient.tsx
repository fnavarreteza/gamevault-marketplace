'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  Edit3,
  Gavel,
  Package,
  Plus,
  ShieldAlert,
  StopCircle,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { formatDateTime } from '@/lib/format';
import {
  deleteListing,
  endAuctionEarly,
  subscribeToListings,
} from '@/lib/services/listings';
import { markOrderShipped, subscribeToAllOrders } from '@/lib/services/orders';
import { Listing, Locale, Order } from '@/types/marketplace';
import { ListingFormModal } from './ListingFormModal';
import { CountdownTimer } from './CountdownTimer';
import { AdminCategoriesSettingsPanel } from './AdminCategoriesSettingsPanel';
import { AdminUsersPanel } from './AdminUsersPanel';
import { AdminAuctionSchedulerPanel } from './AdminAuctionSchedulerPanel';
import { AdminStoresPanel } from './AdminStoresPanel';

type AdminTab =
  | 'active'
  | 'live_auctions'
  | 'scheduler'
  | 'ended_auctions'
  | 'orders'
  | 'stores'
  | 'settings'
  | 'admins';

export function AdminDashboardClient({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const { user, isAdmin, loading } = useAuth();
  const { formatPrice, getCategoryLabel, getStoreName } = useStoreConfig();
  const [listings, setListings] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<AdminTab>('active');

  const [formOpen, setFormOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);

  // Shipment modal state
  const [shippingOrder, setShippingOrder] = useState<Order | null>(null);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [carrier, setCarrier] = useState('');
  const [savingShipment, setSavingShipment] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    const unsubListings = subscribeToListings(setListings);
    const unsubOrders = subscribeToAllOrders(setOrders);
    return () => {
      unsubListings();
      unsubOrders();
    };
  }, [isAdmin]);

  const now = Date.now();

  const { activeListings, liveAuctions, endedAuctions, totalRevenue, pendingShipments } =
    useMemo(() => {
      const activeList = listings.filter((l) => l.status === 'ACTIVE');
      const liveAuc = listings.filter(
        (l) =>
          l.listingType === 'AUCTION' &&
          l.status === 'ACTIVE' &&
          (l.auctionEndTime ?? 0) > now
      );
      const endedAuc = listings.filter(
        (l) =>
          l.listingType === 'AUCTION' &&
          (l.status === 'ENDED' ||
            l.status === 'SOLD' ||
            (l.auctionEndTime ?? 0) <= now)
      );
      const rev = orders.reduce((acc, o) => acc + o.totalAmount, 0);
      const pending = orders.filter((o) => o.status === 'PAID').length;
      return {
        activeListings: activeList,
        liveAuctions: liveAuc,
        endedAuctions: endedAuc,
        totalRevenue: rev,
        pendingShipments: pending,
      };
    }, [listings, orders, now]);

  const handleDelete = async (id: string) => {
    if (!window.confirm(dict.admin.formDeleteConfirm)) return;
    await deleteListing(id);
  };

  const handleSaveShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingOrder) return;
    setSavingShipment(true);
    try {
      await markOrderShipped(shippingOrder.id, trackingNumber, carrier);
      setShippingOrder(null);
      setTrackingNumber('');
      setCarrier('');
    } finally {
      setSavingShipment(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-slate-400">
        Loading...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-rose-500/30 bg-vault-card p-8 space-y-4">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="text-xl font-bold text-white">
            {dict.admin.accessDenied}
          </h1>
          <p className="text-sm text-slate-400">{dict.admin.accessDeniedHint}</p>
          <Link
            href={`/${locale}`}
            className="inline-block rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500"
          >
            {dict.pdp.backToMarketplace}
          </Link>
        </div>
      </div>
    );
  }

  const displayedListings =
    activeTab === 'active'
      ? activeListings
      : activeTab === 'live_auctions'
      ? liveAuctions
      : endedAuctions;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1f2329] sm:text-3xl">
            {dict.admin.title}
          </h1>
          <p className="mt-1 text-sm text-[#4b505a]">{dict.admin.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/${locale}/admin/mobile`}
            className="inline-flex items-center gap-2 rounded-xl border border-vault-border bg-vault-card px-4 py-2.5 text-sm font-bold text-amber-300 hover:border-amber-400 transition shadow"
          >
            <Camera className="h-4 w-4" />
            {dict.admin.mobileScannerBtn}
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingListing(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition shadow-lg shadow-red-950/50"
          >
            <Plus className="h-4 w-4" />
            {dict.admin.createListing}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-vault-border bg-vault-card p-5">
          <p className="text-xs font-medium uppercase text-slate-400">
            {dict.admin.statsActive}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {activeListings.length}
          </p>
        </div>
        <div className="rounded-2xl border border-vault-border bg-vault-card p-5">
          <p className="text-xs font-medium uppercase text-slate-400">
            {dict.admin.statsLiveAuctions}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-amber-400">
            {liveAuctions.length}
          </p>
        </div>
        <div className="rounded-2xl border border-vault-border bg-vault-card p-5">
          <p className="text-xs font-medium uppercase text-slate-400">
            {dict.admin.statsPendingShip}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-red-400">
            {pendingShipments}
          </p>
        </div>
        <div className="rounded-2xl border border-vault-border bg-vault-card p-5">
          <p className="text-xs font-medium uppercase text-slate-400">
            {dict.admin.statsRevenue}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-400">
            {formatPrice(totalRevenue, locale)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-vault-border pb-3">
        {(
          [
            ['active', `${dict.admin.tabActive} (${activeListings.length})`],
            [
              'live_auctions',
              `${dict.admin.tabLiveAuctions} (${liveAuctions.length})`,
            ],
            ['scheduler', 'Programar Subastas'],
            [
              'ended_auctions',
              `${dict.admin.tabEndedAuctions} (${endedAuctions.length})`,
            ],
            ['orders', `${dict.admin.tabOrders} (${orders.length})`],
            ['stores', 'Tiendas'],
            ['settings', 'Categorías y Ajustes'],
            ['admins', 'Administradores'],
          ] as [AdminTab, string][]
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === tab
                ? 'bg-red-600 text-white'
                : 'bg-vault-surface text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'stores' ? (
        <AdminStoresPanel listings={listings} />
      ) : activeTab === 'settings' ? (
        <AdminCategoriesSettingsPanel locale={locale} />
      ) : activeTab === 'admins' ? (
        <AdminUsersPanel locale={locale} />
      ) : activeTab === 'scheduler' ? (
        <AdminAuctionSchedulerPanel listings={listings} locale={locale} />
      ) : activeTab !== 'orders' ? (
        displayedListings.length === 0 ? (
          <div className="rounded-2xl border border-vault-border bg-vault-surface p-12 text-center text-sm text-slate-400">
            {dict.admin.noItems}
          </div>
        ) : (
          <div className="space-y-3">
            {displayedListings.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-vault-border bg-vault-card p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.images[0] || ''}
                    alt={getLocalizedText(item.title, locale)}
                    className="h-16 w-16 shrink-0 rounded-xl border border-vault-border object-cover bg-vault-surface"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          item.listingType === 'AUCTION'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {dict.listingTypes[item.listingType]}
                      </span>
                      <span className="text-xs text-slate-400">
                        {getCategoryLabel(item.platform, locale)} •{' '}
                        {item.storeName || getStoreName(item.storeId)}
                      </span>
                    </div>
                    <Link
                      href={`/${locale}/listings/${item.id}`}
                      className="mt-1 block text-sm font-bold text-white hover:text-red-300"
                    >
                      {getLocalizedText(item.title, locale)}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      {item.listingType === 'AUCTION' ? (
                        <>
                          <span className="font-semibold text-white">
                            {formatPrice(
                              (item.bidCount ?? 0) > 0
                                ? item.currentBid ?? 0
                                : item.startingBid ?? 0,
                              locale
                            )}
                          </span>
                          <span>
                            {item.bidCount ?? 0} {dict.card.bids}
                          </span>
                          {item.auctionEndTime && (
                            <CountdownTimer
                              targetTimeMs={item.auctionEndTime}
                              endedLabel={dict.card.ended}
                            />
                          )}
                        </>
                      ) : (
                        <>
                          <span className="font-semibold text-white">
                            {formatPrice(item.price ?? 0, locale)}
                          </span>
                          <span>
                            {item.stock ?? 0} {dict.card.inStock}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.listingType === 'AUCTION' &&
                    item.status === 'ACTIVE' &&
                    (item.auctionEndTime ?? 0) > now && (
                      <button
                        type="button"
                        onClick={() => endAuctionEarly(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/15"
                      >
                        <StopCircle className="h-3.5 w-3.5" />
                        {dict.admin.endAuctionNow}
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingListing(item);
                      setFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-vault-border bg-vault-surface px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-red-500"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {dict.admin.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {dict.admin.delete}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-vault-border bg-vault-surface p-12 text-center text-sm text-slate-400">
          {dict.admin.noItems}
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-vault-border bg-vault-card p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">
                    #{order.id.slice(0, 8)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      order.status === 'SHIPPED' || order.status === 'DELIVERED'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {dict.orderStatuses[order.status]}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                    {order.orderType === 'AUCTION_WIN' ? (
                      <Gavel className="h-3 w-3 text-amber-400" />
                    ) : (
                      <Package className="h-3 w-3 text-emerald-400" />
                    )}
                    {formatDateTime(order.createdAt, locale)}
                  </span>
                </div>
                <p className="text-sm font-bold text-white">
                  {getLocalizedText(order.listingTitle, locale)} (Ã—
                  {order.quantity})
                </p>
                <p className="text-xs text-slate-400">
                  {order.buyerName} ({order.buyerEmail}) â€”{' '}
                  {order.shippingAddress.street}, {order.shippingAddress.city},{' '}
                  {order.shippingAddress.state}{' '}
                  {order.shippingAddress.postalCode},{' '}
                  {order.shippingAddress.country}
                </p>
                {order.trackingNumber && (
                  <p className="text-xs font-medium text-red-300">
                    {dict.account.tracking}: {order.carrier} â€”{' '}
                    <span className="font-mono">{order.trackingNumber}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4">
                <span className="text-lg font-extrabold text-emerald-400">
                  {formatPrice(order.totalAmount, locale)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShippingOrder(order);
                    setTrackingNumber(order.trackingNumber ?? '');
                    setCarrier(order.carrier ?? '');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500"
                >
                  <Truck className="h-4 w-4" />
                  {dict.admin.markShipped}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Listing Modal */}
      {formOpen && (
        <ListingFormModal
          locale={locale}
          sellerId={user.uid}
          initialListing={editingListing}
          onClose={() => {
            setFormOpen(false);
            setEditingListing(null);
          }}
        />
      )}

      {/* Mark Shipped Modal */}
      {shippingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-vault-border bg-vault-surface p-6">
            <div className="flex items-center justify-between border-b border-vault-border pb-3">
              <h3 className="text-base font-bold text-white">
                {dict.admin.markShipped}
              </h3>
              <button
                type="button"
                onClick={() => setShippingOrder(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveShipment} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.carrier}
                </label>
                <input
                  required
                  type="text"
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  placeholder="USPS / UPS / DHL"
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.trackingNumber}
                </label>
                <input
                  required
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 font-mono text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShippingOrder(null)}
                  className="rounded-xl border border-vault-border px-4 py-2 text-sm text-slate-300"
                >
                  {dict.pdp.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingShipment}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                >
                  {dict.admin.saveShipment}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
