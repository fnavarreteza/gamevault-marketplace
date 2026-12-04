'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Flame } from 'lucide-react';
import { formatCountdownCompact, getCountdownParts } from '@/lib/format';

interface CountdownTimerProps {
  targetTimeMs: number;
  endedLabel: string;
  prefixLabel?: string;
  size?: 'sm' | 'lg';
  onExpire?: () => void;
}

export function CountdownTimer({
  targetTimeMs,
  endedLabel,
  prefixLabel,
  size = 'sm',
  onExpire,
}: CountdownTimerProps) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= targetTimeMs) {
        clearInterval(interval);
        onExpire?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetTimeMs, onExpire]);

  const parts = getCountdownParts(targetTimeMs, now);

  if (parts.isEnded) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold text-slate-400 ${
          size === 'lg' ? 'text-base' : 'text-xs'
        }`}
      >
        <Clock className={size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
        {endedLabel}
      </span>
    );
  }

  const formatted = formatCountdownCompact(parts);

  if (size === 'lg') {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-base font-bold ${
          parts.isAntiSnipeZone
            ? 'animate-pulse border border-rose-500/50 bg-rose-500/15 text-rose-300'
            : 'border border-amber-500/30 bg-amber-500/10 text-amber-300'
        }`}
      >
        {parts.isAntiSnipeZone ? (
          <Flame className="h-4 w-4 text-rose-400" />
        ) : (
          <Clock className="h-4 w-4 text-amber-400" />
        )}
        {prefixLabel && (
          <span className="font-sans text-xs font-medium uppercase tracking-wide opacity-80">
            {prefixLabel}
          </span>
        )}
        <span>{formatted}</span>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
        parts.isAntiSnipeZone ? 'text-rose-400 animate-pulse' : 'text-amber-300'
      }`}
    >
      {parts.isAntiSnipeZone ? (
        <Flame className="h-3.5 w-3.5" />
      ) : (
        <Clock className="h-3.5 w-3.5" />
      )}
      {prefixLabel ? `${prefixLabel} ` : ''}
      {formatted}
    </span>
  );
}
