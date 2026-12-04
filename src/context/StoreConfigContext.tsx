'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getLocalizedText } from '@/i18n/get-localized';
import { formatCurrency } from '@/lib/format';
import {
  subscribeToCategories,
  subscribeToLogisticsSettings,
  subscribeToMercadoPagoSettings,
  subscribeToStoreSettings,
  subscribeToStores,
} from '@/lib/services/store-config';
import {
  Category,
  CurrencyCode,
  DEFAULT_CATEGORIES,
  DEFAULT_LOGISTICS_SETTINGS,
  DEFAULT_MERCADOPAGO_SETTINGS,
  DEFAULT_STORE_SETTINGS,
  DEFAULT_STORES,
  Locale,
  LogisticsSettings,
  MercadoPagoSettings,
  Store,
  StoreSettings,
  ThemeMode,
} from '@/types/marketplace';

const CURRENCY_STORAGE_KEY = 'MASO_GAMES_CURRENCY';
const THEME_STORAGE_KEY = 'MASO_GAMES_THEME';

interface StoreConfigContextValue {
  categories: Category[];
  activeCategories: Category[];
  stores: Store[];
  activeStores: Store[];
  settings: StoreSettings;
  paymentSettings: MercadoPagoSettings;
  logisticsSettings: LogisticsSettings;
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  formatPrice: (amountUsd: number, locale: Locale) => string;
  getCategoryLabel: (categoryId: string, locale: Locale) => string;
  getStoreName: (storeId?: string | null) => string;
}

const StoreConfigContext = createContext<StoreConfigContextValue>({
  categories: DEFAULT_CATEGORIES,
  activeCategories: DEFAULT_CATEGORIES,
  stores: DEFAULT_STORES,
  activeStores: DEFAULT_STORES,
  settings: DEFAULT_STORE_SETTINGS,
  paymentSettings: DEFAULT_MERCADOPAGO_SETTINGS,
  logisticsSettings: DEFAULT_LOGISTICS_SETTINGS,
  currency: 'CLP',
  setCurrency: () => {},
  theme: 'dark',
  setTheme: () => {},
  toggleTheme: () => {},
  formatPrice: (amount, locale) => formatCurrency(amount, locale),
  getCategoryLabel: (id) => id,
  getStoreName: () => DEFAULT_STORES[0].name,
});

export function StoreConfigProvider({ children }: { children: React.ReactNode }) {
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [stores, setStores] = useState<Store[]>(DEFAULT_STORES);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<MercadoPagoSettings>(
    DEFAULT_MERCADOPAGO_SETTINGS
  );
  const [logisticsSettings, setLogisticsSettings] = useState<LogisticsSettings>(
    DEFAULT_LOGISTICS_SETTINGS
  );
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
    const unsubStores = subscribeToStores(setStores);
    const unsubPayments = subscribeToMercadoPagoSettings(setPaymentSettings);
    const unsubLogistics = subscribeToLogisticsSettings(setLogisticsSettings);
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
      unsubStores();
      unsubPayments();
      unsubLogistics();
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
  const activeStores = stores.filter((s) => s.active);

  const formatPrice = (amountClp: number, locale: Locale = 'es') =>
    formatCurrency(amountClp, locale);

  const getCategoryLabel = (categoryId: string, locale: Locale) => {
    const found = categories.find((c) => c.id === categoryId);
    if (found) return getLocalizedText(found.name, locale) || categoryId;
    const fallback = DEFAULT_CATEGORIES.find((c) => c.id === categoryId);
    if (fallback) return getLocalizedText(fallback.name, locale);
    return categoryId.replace(/_/g, ' ');
  };

  const getStoreName = (storeId?: string | null) => {
    if (!storeId) return stores[0]?.name ?? DEFAULT_STORES[0].name;
    const found = stores.find((s) => s.id === storeId);
    return found?.name ?? stores[0]?.name ?? DEFAULT_STORES[0].name;
  };

  return (
    <StoreConfigContext.Provider
      value={{
        categories,
        activeCategories,
        stores,
        activeStores,
        settings,
        paymentSettings,
        logisticsSettings,
        currency,
        setCurrency,
        theme,
        setTheme,
        toggleTheme,
        formatPrice,
        getCategoryLabel,
        getStoreName,
      }}
    >
      {children}
    </StoreConfigContext.Provider>
  );
}

export function useStoreConfig() {
  return useContext(StoreConfigContext);
}
