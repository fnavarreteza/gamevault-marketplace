import { Locale } from '@/types/marketplace';

export const LOCALES: readonly Locale[] = ['en', 'es'] as const;
export const DEFAULT_LOCALE: Locale = 'es';
export const LOCALE_COOKIE = 'GAMEVAULT_LOCALE';

export function isValidLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function resolveLocale(value?: string | null): Locale {
  if (value && isValidLocale(value)) {
    return value;
  }
  return DEFAULT_LOCALE;
}
