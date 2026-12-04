'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Loader2, Minus, Plus, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { Listing, Locale, ShippingAddress } from '@/types/marketplace';

interface BuyNowPanelProps {
  listing: Listing;
  locale: Locale;
}

export function BuyNowPanel({ listing, locale }: BuyNowPanelProps) {
  const dict = getDictionary(locale);
  const { user, profile } = useAuth();
  const { formatPrice, logisticsSettings } = useStoreConfig();
  const [quantity, setQuantity] = useState(1);
  const activeMethods = logisticsSettings.methods.filter((m) => m.active);
  const [shippingMethodId, setShippingMethodId] = useState<string>(
    activeMethods[0]?.id ?? 'rm-delivery'
  );
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [address, setAddress] = useState<ShippingAddress>({
    fullName: profile?.displayName ?? '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'Chile',
  });

  const stock = listing.stock ?? 0;
  const unitPrice = listing.price ?? 0;
  const isAvailable = listing.status === 'ACTIVE' && stock > 0;
  const subtotal = unitPrice * quantity;
  const selectedMethod =
    activeMethods.find((m) => m.id === shippingMethodId) ?? activeMethods[0];
  const qualifiesFreeShipping =
    logisticsSettings.freeShippingEnabled &&
    subtotal >= logisticsSettings.freeShippingThresholdClp;
  const shippingCost = selectedMethod
    ? selectedMethod.isPickup || qualifiesFreeShipping
      ? 0
      : selectedMethod.costClp
    : 0;
  const totalAmount = subtotal + shippingCost;

  const handleMercadoPagoCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSubmitting(true);

    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/payments/mercadopago/create-preference', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          listingId: listing.id,
          orderType: 'BUY_NOW',
          quantity,
          shippingMethodId: selectedMethod?.id,
          shippingAddress: address,
        }),
      });

      const data = (await res.json()) as {
        initPoint?: string;
        error?: string;
        message?: string;
      };

      if (!res.ok || !data.initPoint) {
        setError(data.message || data.error || dict.errors.generic);
        return;
      }

      // Redirect buyer to mandatory MercadoPago Checkout Pro
      window.location.href = data.initPoint;
    } catch {
      setError(dict.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-300">
          <ShoppingBag className="h-3.5 w-3.5" />
          {dict.listingTypes.BUY_NOW}
        </span>
        <span
          className={`text-xs font-semibold ${
            isAvailable ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {isAvailable ? `${stock} ${dict.pdp.available}` : dict.pdp.soldOut}
        </span>
      </div>

      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {dict.card.buyNowPrice}
        </p>
        <p className="mt-1 text-3xl font-extrabold text-white">
          {formatPrice(unitPrice, locale)}
        </p>
      </div>

      {/* Quantity selector when stock > 1 */}
      {isAvailable && stock > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-vault-border bg-vault-surface px-4 py-3">
          <span className="text-sm font-medium text-slate-300">
            {dict.pdp.quantity}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="rounded-lg border border-vault-border bg-vault-bg p-1.5 text-white hover:border-red-500 disabled:opacity-40"
              aria-label="Disminuir cantidad"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center font-mono text-base font-bold text-white">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(stock, q + 1))}
              disabled={quantity >= stock}
              className="rounded-lg border border-vault-border bg-vault-bg p-1.5 text-white hover:border-red-500 disabled:opacity-40"
              aria-label="Aumentar cantidad"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {!isAvailable ? (
        <button
          type="button"
          disabled
          className="w-full rounded-xl bg-slate-700 py-3.5 text-sm font-bold text-slate-400 cursor-not-allowed"
        >
          {dict.pdp.soldOut}
        </button>
      ) : user ? (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setAddress((prev) => ({
              ...prev,
              fullName: prev.fullName || profile?.displayName || '',
            }));
            setCheckoutOpen(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#009ee3] py-3.5 text-sm font-bold text-white hover:bg-[#0089c7] transition shadow-lg"
        >
          <CreditCard className="h-4 w-4" />
          Pagar con MercadoPago — {formatPrice(totalAmount, locale)}
        </button>
      ) : (
        <Link
          href="/es/auth"
          className="block w-full rounded-xl bg-red-600 py-3.5 text-center text-sm font-bold text-white hover:bg-red-500 transition"
        >
          {dict.pdp.signInToBuy}
        </Link>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-[#009ee3]/30 bg-[#009ee3]/10 px-3 py-2 text-xs text-sky-200">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#009ee3]" />
        <span>
          Pago seguro obligatorio mediante <strong>MercadoPago Chile</strong> (Débito, Crédito y Transferencia).
        </span>
      </div>

      {/* Checkout Modal (Mandatory MercadoPago) */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-vault-border bg-vault-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-vault-border pb-4">
              <h3 className="text-lg font-bold text-white">
                Checkout — MercadoPago
              </h3>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-vault-card hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleMercadoPagoCheckout} className="mt-4 space-y-4">
              <div className="rounded-xl border border-vault-border bg-vault-bg p-3 text-sm space-y-1">
                <p className="font-semibold text-white line-clamp-1">
                  {getLocalizedText(listing.title, locale)}
                </p>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>
                    {dict.pdp.quantity}: {quantity} ×{' '}
                    {formatPrice(unitPrice, locale)}
                  </span>
                  <span>{formatPrice(subtotal, locale)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>
                    Envío ({selectedMethod?.name || 'Estándar'})
                  </span>
                  <span className={shippingCost === 0 ? 'text-emerald-400 font-semibold' : ''}>
                    {shippingCost === 0 ? 'GRATIS' : formatPrice(shippingCost, locale)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-vault-border pt-1.5 font-bold text-emerald-400">
                  <span>{dict.pdp.total}</span>
                  <span>{formatPrice(totalAmount, locale)}</span>
                </div>
              </div>

              {/* Shipping Method Selector */}
              {activeMethods.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Método de Envío / Retiro
                  </label>
                  <select
                    value={selectedMethod?.id || ''}
                    onChange={(e) => setShippingMethodId(e.target.value)}
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  >
                    {activeMethods.map((m) => {
                      const cost =
                        m.isPickup || qualifiesFreeShipping ? 0 : m.costClp;
                      return (
                        <option key={m.id} value={m.id}>
                          {m.name} —{' '}
                          {cost === 0 ? 'Gratis' : formatPrice(cost, locale)}{' '}
                          ({m.estimatedDays})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {dict.pdp.shippingDetails}
                </p>
                <input
                  required
                  type="text"
                  placeholder={dict.pdp.fullName}
                  value={address.fullName}
                  onChange={(e) =>
                    setAddress({ ...address, fullName: e.target.value })
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                />
                <input
                  required
                  type="text"
                  placeholder={dict.pdp.street}
                  value={address.street}
                  onChange={(e) =>
                    setAddress({ ...address, street: e.target.value })
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    placeholder="Comuna / Ciudad"
                    value={address.city}
                    onChange={(e) =>
                      setAddress({ ...address, city: e.target.value })
                    }
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                  <input
                    required
                    type="text"
                    placeholder="Región"
                    value={address.state}
                    onChange={(e) =>
                      setAddress({ ...address, state: e.target.value })
                    }
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    placeholder={dict.pdp.postalCode}
                    value={address.postalCode}
                    onChange={(e) =>
                      setAddress({ ...address, postalCode: e.target.value })
                    }
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                  <input
                    required
                    type="text"
                    placeholder={dict.pdp.country}
                    value={address.country}
                    onChange={(e) =>
                      setAddress({ ...address, country: e.target.value })
                    }
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-300">
                  {error}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="flex-1 rounded-xl border border-vault-border py-2.5 text-sm font-semibold text-slate-300 hover:bg-vault-card"
                >
                  {dict.pdp.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#009ee3] py-2.5 text-sm font-bold text-white hover:bg-[#0089c7] disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Redirigiendo...
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-4 w-4" />
                      Ir a MercadoPago
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
