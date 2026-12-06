'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Gavel,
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
import { Locale } from '@/types/marketplace';

interface NavbarProps {
  locale: Locale;
}

export function Navbar({ locale }: NavbarProps) {
  const dict = getDictionary(locale);
  const { user, profile, isAdmin, signOut } = useAuth();
  const { theme, toggleTheme } = useStoreConfig();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    setMobileOpen(false);
    router.push('/es');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-vault-border bg-vault-bg/95 backdrop-blur-md">
      <div className="mx-auto flex h-24 sm:h-28 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/es"
          className="flex items-center gap-3.5 sm:gap-4 text-white hover:opacity-90 transition"
        >
          <img
            src="/logo.webp"
            alt={dict.brand.name}
            className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl object-cover border-2 border-vault-border bg-vault-bg shadow-lg"
          />
          <div className="leading-tight">
            <span className="text-2xl sm:text-4xl font-black tracking-tight">
              <span className="text-red-600">Maso</span>{' '}
              <span className="text-black drop-shadow-[0_1px_2px_rgba(255,255,255,0.55)]">
                Games
              </span>
            </span>
            <span className="hidden sm:block text-xs sm:text-sm font-medium text-slate-400 mt-0.5">
              {dict.brand.tagline}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-2">
          <Link
            href="/es"
            className="rounded-lg px-3.5 py-2.5 text-base font-semibold text-slate-200 hover:bg-vault-card hover:text-white transition"
          >
            {dict.nav.marketplace}
          </Link>
          <Link
            href="/es?type=AUCTION"
            className="flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-base font-semibold text-amber-300 hover:bg-vault-card transition"
          >
            <Gavel className="h-5 w-5" />
            {dict.nav.auctions}
          </Link>
          <Link
            href="/es?type=BUY_NOW"
            className="flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-base font-semibold text-emerald-300 hover:bg-vault-card transition"
          >
            <ShoppingBag className="h-5 w-5" />
            {dict.nav.buyNow}
          </Link>
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-3">
          {/* Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={
              theme === 'light'
                ? 'Cambiar a tema oscuro'
                : 'Cambiar a tema claro'
            }
            aria-label="Cambiar Tema"
            className="rounded-lg border border-vault-border bg-vault-surface p-2.5 text-slate-300 hover:border-red-500 transition"
          >
            {theme === 'light' ? (
              <Moon className="h-5 w-5 text-slate-700" />
            ) : (
              <Sun className="h-5 w-5 text-amber-300" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2.5">
              {isAdmin && (
                <Link
                  href="/es/admin"
                  className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-base font-semibold text-red-300 hover:bg-red-500/25 transition"
                >
                  <ShieldCheck className="h-5 w-5" />
                  {dict.nav.admin}
                </Link>
              )}
              <Link
                href="/es/account"
                className="flex items-center gap-2 rounded-lg border border-vault-border bg-vault-surface px-3.5 py-2 text-base font-semibold text-slate-200 hover:bg-vault-card transition"
              >
                <User className="h-5 w-5 text-slate-400" />
                <span className="max-w-[130px] truncate">
                  {profile?.displayName || dict.nav.account}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                title={dict.nav.signOut}
                className="rounded-lg border border-vault-border p-2.5 text-slate-400 hover:bg-vault-card hover:text-rose-400 transition"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <Link
              href="/es/auth"
              className="rounded-lg bg-red-600 px-5 py-2.5 text-base font-bold text-white hover:bg-red-500 transition shadow-sm"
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
          aria-label="Abrir Menú"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-vault-border bg-vault-surface px-4 py-4 space-y-3">
          <div className="flex flex-col gap-1">
            <Link
              href="/es"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-vault-card"
            >
              {dict.nav.marketplace}
            </Link>
            <Link
              href="/es?type=AUCTION"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-amber-300 hover:bg-vault-card"
            >
              {dict.nav.auctions}
            </Link>
            <Link
              href="/es?type=BUY_NOW"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-emerald-300 hover:bg-vault-card"
            >
              {dict.nav.buyNow}
            </Link>
          </div>

          <div className="flex items-center justify-between border-t border-vault-border pt-3">
            <span className="text-xs font-medium text-slate-400">Tema</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-vault-border bg-vault-card px-3 py-1 text-xs font-semibold text-slate-200"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Oscuro
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  Claro
                </>
              )}
            </button>
          </div>

          <div className="border-t border-vault-border pt-3 flex flex-col gap-2">
            {user ? (
              <>
                {isAdmin && (
                  <>
                    <Link
                      href="/es/admin"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg bg-red-500/20 px-3 py-2 text-sm font-medium text-red-300"
                    >
                      {dict.nav.admin}
                    </Link>
                    <Link
                      href="/es/admin/mobile"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg bg-amber-500/20 px-3 py-2 text-sm font-bold text-amber-300"
                    >
                      {dict.admin.mobileScannerBtn}
                    </Link>
                  </>
                )}
                <Link
                  href="/es/account"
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
                href="/es/auth"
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
