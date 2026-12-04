'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  Loader2,
  Play,
  Square,
} from 'lucide-react';
import { getLocalizedText } from '@/i18n/get-localized';
import { formatDateTime } from '@/lib/format';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { scheduleAuctionsBatch } from '@/lib/services/listings';
import { Listing, Locale } from '@/types/marketplace';
import { CountdownTimer } from './CountdownTimer';

function toDatetimeLocal(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

interface AdminAuctionSchedulerPanelProps {
  listings: Listing[];
  locale: Locale;
}

export function AdminAuctionSchedulerPanel({
  listings,
  locale,
}: AdminAuctionSchedulerPanelProps) {
  const { formatPrice } = useStoreConfig();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [startDatetime, setStartDatetime] = useState<string>(() =>
    toDatetimeLocal(Date.now() + 60 * 60 * 1000) // default: 1 hour from now
  );
  const [durationHours, setDurationHours] = useState<number>(24);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const auctions = useMemo(
    () =>
      listings.filter(
        (l) => l.listingType === 'AUCTION' && l.status !== 'SOLD'
      ),
    [listings]
  );

  const now = Date.now();

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === auctions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(auctions.map((a) => a.id));
    }
  };

  const handleSchedule = async (releaseNow: boolean) => {
    setError(null);
    setFeedback(null);

    if (selectedIds.length === 0) {
      setError('Selecciona al menos una subasta para programar o lanzar.');
      return;
    }

    const startMs = releaseNow ? Date.now() : new Date(startDatetime).getTime();
    if (Number.isNaN(startMs)) {
      setError('Selecciona una fecha y hora válida.');
      return;
    }

    const endMs = startMs + durationHours * 60 * 60 * 1000;

    setSaving(true);
    try {
      await scheduleAuctionsBatch(selectedIds, startMs, endMs);
      setFeedback(
        releaseNow
          ? `¡${selectedIds.length} subasta(s) lanzada(s) en vivo ahora!`
          : `¡${selectedIds.length} subasta(s) programada(s) para ${formatDateTime(startMs, locale)}!`
      );
      setSelectedIds([]);
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'FIREBASE_NOT_CONFIGURED'
          ? 'Configura Firebase en .env.local para programar subastas.'
          : 'No se pudieron programar las subastas.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Scheduler Controls */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-amber-400" />
          <h2 className="text-lg font-bold text-white">
            Programar Lanzamiento de Subastas (Individual o Masivo)
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          Selecciona una o varias subastas abajo y define la hora exacta en que se abrirán las pujas. La tienda mostrará una cuenta regresiva automática hasta el lanzamiento.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Fecha y Hora de Lanzamiento
            </label>
            <input
              type="datetime-local"
              value={startDatetime}
              onChange={(e) => setStartDatetime(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Duración de la Subasta
            </label>
            <select
              value={durationHours}
              onChange={(e) => setDurationHours(Number(e.target.value))}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              <option value={2}>2 horas</option>
              <option value={6}>6 horas</option>
              <option value={12}>12 horas</option>
              <option value={24}>24 horas (1 día)</option>
              <option value={48}>48 horas (2 días)</option>
              <option value={72}>72 horas (3 días)</option>
              <option value={168}>7 días</option>
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving || selectedIds.length === 0}
              onClick={() => handleSchedule(false)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Clock className="h-4 w-4" />
              )}
              Programar ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={saving || selectedIds.length === 0}
              onClick={() => handleSchedule(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Lanzar Ahora
            </button>
          </div>
        </div>

        {feedback && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {feedback}
          </p>
        )}
        {error && (
          <p className="rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}
      </div>

      {/* Auction Selection List */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">
            Subastas Disponibles ({auctions.length})
          </h3>
          {auctions.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-vault-border bg-vault-surface px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-red-500"
            >
              {selectedIds.length === auctions.length ? (
                <CheckSquare className="h-4 w-4 text-red-400" />
              ) : (
                <Square className="h-4 w-4" />
              )}
              {selectedIds.length === auctions.length
                ? 'Deseleccionar Todas'
                : 'Seleccionar Todas'}
            </button>
          )}
        </div>

        {auctions.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No hay subastas creadas aún. Crea una subasta con &quot;Nuevo Anuncio&quot; o el &quot;Escáner Móvil&quot;.
          </p>
        ) : (
          <div className="space-y-2">
            {auctions.map((auction) => {
              const isSelected = selectedIds.includes(auction.id);
              const startTime = auction.auctionStartTime ?? 0;
              const endTime = auction.auctionEndTime ?? 0;
              const isScheduled = startTime > now && auction.status === 'ACTIVE';
              const isLive = startTime <= now && endTime > now && auction.status === 'ACTIVE';

              return (
                <div
                  key={auction.id}
                  onClick={() => toggleSelect(auction.id)}
                  className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-vault-border bg-vault-surface hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isSelected ? (
                      <CheckSquare className="h-5 w-5 shrink-0 text-amber-400" />
                    ) : (
                      <Square className="h-5 w-5 shrink-0 text-slate-500" />
                    )}
                    <img
                      src={auction.images[0] || ''}
                      alt={getLocalizedText(auction.title, locale)}
                      className="h-12 w-12 rounded-lg border border-vault-border object-cover bg-vault-bg"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isScheduled
                              ? 'bg-sky-500/20 text-sky-300'
                              : isLive
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {isScheduled
                            ? 'Programada'
                            : isLive
                            ? 'En Vivo'
                            : 'Finalizada'}
                        </span>
                        <span className="font-mono text-xs font-bold text-white">
                          {formatPrice(
                            (auction.bidCount ?? 0) > 0
                              ? auction.currentBid ?? 0
                              : auction.startingBid ?? 0,
                            locale
                          )}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-bold text-white">
                        {getLocalizedText(auction.title, locale)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Inicio: {startTime ? formatDateTime(startTime, locale) : '—'} • Fin:{' '}
                        {endTime ? formatDateTime(endTime, locale) : '—'}
                      </p>
                    </div>
                  </div>

                  {isScheduled && (
                    <CountdownTimer
                      targetTimeMs={startTime}
                      endedLabel="Iniciada"
                      prefixLabel="Comienza en"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
