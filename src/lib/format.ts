import { CurrencyCode, Locale } from '@/types/marketplace';

export function formatCurrency(
  amountUsd: number,
  locale: Locale = 'en',
  currency: CurrencyCode = 'USD',
  usdToClpRate: number = 950
): string {
  if (currency === 'CLP') {
    const clpAmount = Math.round(amountUsd * usdToClpRate);
    return (
      new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(clpAmount) + ' CLP'
    );
  }

  return new Intl.NumberFormat(locale === 'es' ? 'es-US' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountUsd);
}

export function formatDateTime(timestamp: number, locale: Locale = 'en'): string {
  return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

/**
 * Anonymizes a bidder's display name or email for public bid history.
 * e.g. "mario_collector" -> "m***r", "a" -> "a***"
 */
export function anonymizeUsername(nameOrEmail: string, uid?: string): string {
  const clean = (nameOrEmail || 'gamer').split('@')[0].replace(/\s+/g, '');
  const suffix = uid ? uid.slice(-2) : '';
  if (clean.length <= 2) {
    return `${clean[0] ?? 'g'}***${suffix}`;
  }
  return `${clean[0]}***${clean[clean.length - 1]}${suffix}`;
}

export interface CountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isEnded: boolean;
  isAntiSnipeZone: boolean; // <= 2 minutes remaining
}

export const ANTI_SNIPE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes

export function getCountdownParts(targetTimeMs: number, nowMs: number = Date.now()): CountdownParts {
  const totalMs = Math.max(0, targetTimeMs - nowMs);
  const isEnded = totalMs <= 0;
  const isAntiSnipeZone = !isEnded && totalMs <= ANTI_SNIPE_WINDOW_MS;

  const totalSeconds = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs,
    days,
    hours,
    minutes,
    seconds,
    isEnded,
    isAntiSnipeZone,
  };
}

export function formatCountdownCompact(parts: CountdownParts): string {
  if (parts.isEnded) return '00:00';
  const pad = (n: number) => String(n).padStart(2, '0');
  if (parts.days > 0) {
    return `${parts.days}d ${pad(parts.hours)}h ${pad(parts.minutes)}m`;
  }
  if (parts.hours > 0) {
    return `${pad(parts.hours)}h ${pad(parts.minutes)}m ${pad(parts.seconds)}s`;
  }
  return `${pad(parts.minutes)}:${pad(parts.seconds)}`;
}
