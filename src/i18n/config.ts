import { Locale } from '@/types/marketplace';

export const LOCALES: readonly Locale[] = ['es'] as const;
export const DEFAULT_LOCALE: Locale = 'es';
export const LOCALE_COOKIE = 'GAMEVAULT_LOCALE';

export function isValidLocale(value: string): value is Locale {
  return value === 'es';
}

export function resolveLocale(_value?: string | null): Locale {
  return 'es';
}
