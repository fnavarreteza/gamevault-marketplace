import { Locale, LocalizedText } from '@/types/marketplace';

/**
 * Returns the Spanish text for a listing or category field.
 */
export function getLocalizedText(
  field: LocalizedText | undefined | null,
  _locale: Locale = 'es'
): string {
  if (!field) return '';
  return field.es?.trim() || field.en?.trim() || '';
}
