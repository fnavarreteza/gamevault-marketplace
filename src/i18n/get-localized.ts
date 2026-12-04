import { Locale, LocalizedText } from '@/types/marketplace';

/**
 * Returns the localized text for the active locale, automatically falling back
 * to the alternate language if the preferred language field was left blank.
 */
export function getLocalizedText(
  field: LocalizedText | undefined | null,
  locale: Locale
): string {
  if (!field) return '';
  const primary = field[locale]?.trim();
  if (primary) return primary;
  const fallbackLocale: Locale = locale === 'en' ? 'es' : 'en';
  return field[fallbackLocale]?.trim() || '';
}
