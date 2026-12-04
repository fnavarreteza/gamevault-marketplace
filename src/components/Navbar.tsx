'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Gavel,
  Globe,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  ShoppingBag,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getDictionary } from '@/i18n/dictionaries';
import { LOCALE_COOKIE } from '@/i18n/config';
import { Locale } from '@/types/marketplace';

interface NavbarProps {
  locale: Locale;
}

export function Navbar({ locale }: NavbarProps) {
  const dict = getDictionary(locale);
  const { user, profile, isAdmin, signOut } = useAuth();
  const { currency, setCurrency, theme, toggleTheme } = useStoreConfig();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const switchLocale = (targetLocale: Locale) => {
    if (targetLocale === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${targetLocale}; path=/; max-age=31536000; samesite=lax`;
    const segments = pathname.split('/');
    segments[1] = targetLocale;
    const nextPath = segments.join('/') || `/${targetLocale}`;
    router.push(nextPath);
    setMobileOpen(false);
  };

  const handleSignOut = async () => {
    await signOut();
    setMobileOpen(false);
    router.push(`/${locale}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-vault-border bg-vault-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href={`/${locale}`}
          className="flex items-center gap-3 text-white hover:opacity-90 transition"
        >
          <img
            src="/logo.webp"
            alt={dict.brand.name}
            className="h-11 w-11 rounded-lg object-cover border border-vault-border bg-vault-bg shadow-md"
          />
          <div className="leading-tight">
            <span className="text-lg font-extrabold tracking-tight">
              <span className="text-red-500">Maso</span>{' '}
              <span className="text-vault-shell">games</span>
            </span>
            <span className="hidden sm:block text-[11px] text-slate-400">
              {dict.brand.tagline}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <Link
            href={`/${locale}`}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-vault-card hover:text-white transition"
          >
            {dict.nav.marketplace}
          </Link>
          <Link
            href={`/${locale}?type=AUCTION`}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-amber-300 hover:bg-vault-card transition"
          >
            <Gavel className="h-4 w-4" />
            {dict.nav.auctions}
          </Link>
          <Link
            href={`/${locale}?type=BUY_NOW`}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-emerald-300 hover:bg-vault-card transition"
          >
            <ShoppingBag className="h-4 w-4" />
            {dict.nav.buyNow}
          </Link>
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-2.5">
          {/* Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={
              theme === 'light'
                ? locale === 'es'
                  ? 'Cambiar a tema oscuro'
                  : 'Switch to dark theme'
                : locale === 'es'
                ? 'Cambiar a tema claro'
                : 'Switch to light theme'
            }
            aria-label="Toggle Theme"
            className="rounded-lg border border-vault-border bg-vault-surface p-2 text-slate-300 hover:border-red-500 transition"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4 text-slate-700" />
            ) : (
              <Sun className="h-4 w-4 text-amber-300" />
            )}
          </button>

          {/* Currency Selector (USD / CLP) */}
          <div
            className="flex items-center rounded-lg border border-vault-border bg-vault-surface p-0.5"
            aria-label="Currency"
          >
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                currency === 'USD'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              USD
            </button>
            <button
              type="button"
              onClick={() => setCurrency('CLP')}
              className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                currency === 'CLP'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              CLP
            </button>
          </div>

          {/* Persistent Bilingual Switcher */}
          <div
            className="flex items-center rounded-lg border border-vault-border bg-vault-surface p-0.5"
            aria-label={dict.nav.language}
          >
            <Globe className="mx-2 h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => switchLocale('en')}
              className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                locale === 'en'
                  ? 'bg-red-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => switchLocale('es')}
              className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                locale === 'es'
                  ? 'bg-red-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              ES
            </button>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              {isAdmin && (
                <Link
                  href={`/${locale}/admin`}
                  className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-sm font-medium text-red-300 hover:bg-red-500/25 transition"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {dict.nav.admin}
                </Link>
              )}
              <Link
                href={`/${locale}/account`}
                className="flex items-center gap-1.5 rounded-lg border border-vault-border bg-vault-surface px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-vault-card transition"
              >
                <User className="h-4 w-4 text-slate-400" />
                <span className="max-w-[110px] truncate">
                  {profile?.displayName || dict.nav.account}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                title={dict.nav.signOut}
                className="rounded-lg border border-vault-border p-2 text-slate-400 hover:bg-vault-card hover:text-rose-400 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href={`/${locale}/auth`}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 transition shadow-sm"
            >
              {dict.nav.signIn}
            </Link>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden rounded-lg border border-vault-border p-2 text-slate-300"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-vault-border bg-vault-surface px-4 py-4 space-y-3">
          <div className="flex flex-col gap-1">
            <Link
              href={`/${locale}`}
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-vault-card"
            >
              {dict.nav.marketplace}
            </Link>
            <Link
              href={`/${locale}?type=AUCTION`}
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-amber-300 hover:bg-vault-card"
            >
              {dict.nav.auctions}
            </Link>
            <Link
              href={`/${locale}?type=BUY_NOW`}
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-emerald-300 hover:bg-vault-card"
            >
              {dict.nav.buyNow}
            </Link>
          </div>

          <div className="flex items-center justify-between border-t border-vault-border pt-3">
            <span className="text-xs font-medium text-slate-400">
              {locale === 'es' ? 'Tema' : 'Theme'}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-vault-border bg-vault-card px-3 py-1 text-xs font-semibold text-slate-200"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  {locale === 'es' ? 'Oscuro' : 'Dark'}
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  {locale === 'es' ? 'Claro' : 'Light'}
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between border-t border-vault-border pt-3">
            <span className="text-xs font-medium text-slate-400">
              {locale === 'es' ? 'Moneda' : 'Currency'}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`rounded px-3 py-1 text-xs font-semibold ${
                  currency === 'USD' ? 'bg-emerald-600 text-white' : 'bg-vault-card text-slate-300'
                }`}
              >
                USD ($)
              </button>
              <button
                type="button"
                onClick={() => setCurrency('CLP')}
                className={`rounded px-3 py-1 text-xs font-semibold ${
                  currency === 'CLP' ? 'bg-emerald-600 text-white' : 'bg-vault-card text-slate-300'
                }`}
              >
                CLP (Pesos)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-vault-border pt-3">
            <span className="text-xs font-medium text-slate-400">
              {dict.nav.language}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => switchLocale('en')}
                className={`rounded px-3 py-1 text-xs font-semibold ${
                  locale === 'en' ? 'bg-red-600 text-white' : 'bg-vault-card text-slate-300'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => switchLocale('es')}
                className={`rounded px-3 py-1 text-xs font-semibold ${
                  locale === 'es' ? 'bg-red-600 text-white' : 'bg-vault-card text-slate-300'
                }`}
              >
                EspaÃ±ol
              </button>
            </div>
          </div>

          <div className="border-t border-vault-border pt-3 flex flex-col gap-2">
            {user ? (
              <>
                {isAdmin && (
                  <>
                    <Link
                      href={`/${locale}/admin`}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg bg-red-500/20 px-3 py-2 text-sm font-medium text-red-300"
                    >
                      {dict.nav.admin}
                    </Link>
                    <Link
                      href={`/${locale}/admin/mobile`}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg bg-amber-500/20 px-3 py-2 text-sm font-bold text-amber-300"
                    >
                      {dict.admin.mobileScannerBtn}
                    </Link>
                  </>
                )}
                <Link
                  href={`/${locale}/account`}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-vault-card px-3 py-2 text-sm font-medium text-slate-200"
                >
                  {dict.nav.account}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg border border-rose-500/40 px-3 py-2 text-left text-sm font-medium text-rose-400"
                >
                  {dict.nav.signOut}
                </button>
              </>
            ) : (
              <Link
                href={`/${locale}/auth`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-red-600 px-3 py-2 text-center text-sm font-semibold text-white"
              >
                {dict.nav.signIn}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
