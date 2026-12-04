'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getLocalizedText } from '@/i18n/get-localized';
import { formatCurrency } from '@/lib/format';
import {
  subscribeToCategories,
  subscribeToStoreSettings,
} from '@/lib/services/store-config';
import {
  Category,
  CurrencyCode,
  DEFAULT_CATEGORIES,
  DEFAULT_STORE_SETTINGS,
  Locale,
  StoreSettings,
  ThemeMode,
} from '@/types/marketplace';

const CURRENCY_STORAGE_KEY = 'MASO_GAMES_CURRENCY';
const THEME_STORAGE_KEY = 'MASO_GAMES_THEME';

interface StoreConfigContextValue {
  categories: Category[];
  activeCategories: Category[];
  settings: StoreSettings;
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  formatPrice: (amountUsd: number, locale: Locale) => string;
  getCategoryLabel: (categoryId: string, locale: Locale) => string;
}

const StoreConfigContext = createContext<StoreConfigContextValue>({
  categories: DEFAULT_CATEGORIES,
  activeCategories: DEFAULT_CATEGORIES,
  settings: DEFAULT_STORE_SETTINGS,
  currency: 'CLP',
  setCurrency: () => {},
  theme: 'dark',
  setTheme: () => {},
  toggleTheme: () => {},
  formatPrice: (amount, locale) => formatCurrency(amount, locale, 'CLP', 950),
  getCategoryLabel: (id) => id,
});

export function StoreConfigProvider({ children }: { children: React.ReactNode }) {
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [currency, setCurrencyState] = useState<CurrencyCode>('CLP');
  const [userOverrodeCurrency, setUserOverrodeCurrency] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [userOverrodeTheme, setUserOverrodeTheme] = useState(false);

  useEffect(() => {
    try {
      const savedCurr = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (savedCurr === 'USD' || savedCurr === 'CLP') {
        setCurrencyState(savedCurr);
        setUserOverrodeCurrency(true);
      }
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setThemeState(savedTheme);
        setUserOverrodeTheme(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light');
  }, [theme]);

  useEffect(() => {
    const unsubCats = subscribeToCategories(setCategories);
    const unsubSettings = subscribeToStoreSettings((next) => {
      setSettings(next);
      if (!userOverrodeCurrency) {
        setCurrencyState(next.defaultCurrency);
      }
      if (!userOverrodeTheme && next.defaultTheme) {
        setThemeState(next.defaultTheme);
      }
    });
    return () => {
      unsubCats();
      unsubSettings();
    };
  }, [userOverrodeCurrency, userOverrodeTheme]);

  const setCurrency = (code: CurrencyCode) => {
    setCurrencyState(code);
    setUserOverrodeCurrency(true);
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, code);
    } catch {
      // Ignore storage errors
    }
  };

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    setUserOverrodeTheme(true);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

  const activeCategories = categories.filter((c) => c.active);

  const formatPrice = (amountUsd: number, locale: Locale) =>
    formatCurrency(amountUsd, locale, currency, settings.usdToClpRate);

  const getCategoryLabel = (categoryId: string, locale: Locale) => {
    const found = categories.find((c) => c.id === categoryId);
    if (found) return getLocalizedText(found.name, locale) || categoryId;
    const fallback = DEFAULT_CATEGORIES.find((c) => c.id === categoryId);
    if (fallback) return getLocalizedText(fallback.name, locale);
    return categoryId.replace(/_/g, ' ');
  };

  return (
    <StoreConfigContext.Provider
      value={{
        categories,
        activeCategories,
        settings,
        currency,
        setCurrency,
        theme,
        setTheme,
        toggleTheme,
        formatPrice,
        getCategoryLabel,
      }}
    >
      {children}
    </StoreConfigContext.Provider>
  );
}

export function useStoreConfig() {
  return useContext(StoreConfigContext);
}
