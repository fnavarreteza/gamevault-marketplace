'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  Store as StoreIcon,
  Trash2,
} from 'lucide-react';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { deleteStore, saveStore } from '@/lib/services/store-config';
import { Listing, Store } from '@/types/marketplace';

interface AdminStoresPanelProps {
  listings: Listing[];
}

export function AdminStoresPanel({ listings }: AdminStoresPanelProps) {
  const { stores } = useStoreConfig();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [storeId, setStoreId] = useState('');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const countListingsForStore = (id: string) =>
    listings.filter((l) => (l.storeId || stores[0]?.id) === id).length;

  const startEdit = (st: Store) => {
    setEditingId(st.id);
    setStoreId(st.id);
    setName(st.name);
    setLocation(st.location ?? '');
    setDescription(st.description ?? '');
    setActive(st.active);
    setFeedback(null);
    setError(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setStoreId('');
    setName('');
    setLocation('');
    setDescription('');
    setActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!name.trim()) {
      setError('Ingresa un nombre para la tienda.');
      return;
    }

    const derivedId =
      editingId ||
      storeId.trim() ||
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');

    setSaving(true);
    try {
      const existing = stores.find((s) => s.id === editingId);
      await saveStore({
        id: derivedId,
        name: name.trim(),
        location: location.trim(),
        description: description.trim(),
        active,
        createdAt: existing?.createdAt ?? Date.now(),
      });
      setFeedback(
        editingId
          ? 'Tienda actualizada correctamente.'
          : '¡Nueva tienda creada correctamente!'
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'FIREBASE_NOT_CONFIGURED') {
        setError('Configura Firebase en .env.local para guardar tiendas.');
      } else if (msg.toLowerCase().includes('permission') || msg.includes('permission-denied')) {
        setError(
          'Permiso denegado en Firestore para la colección "stores". Ejecuta "firebase deploy --only firestore:rules" en Google Cloud Shell y vuelve a intentar.'
        );
      } else {
        setError(`No se pudo guardar la tienda: ${msg || 'error desconocido'}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (stores.length <= 1) {
      setError('Debe existir al menos una tienda activa en el sistema.');
      return;
    }
    if (!window.confirm(`¿Eliminar la tienda "${id}"?`)) return;
    try {
      await deleteStore(id);
    } catch {
      setError('No se pudo eliminar la tienda.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Create / Edit Store Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4 lg:col-span-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-white">
            <StoreIcon className="h-5 w-5 text-red-400" />
            {editingId ? 'Editar Tienda' : 'Crear Nueva Tienda'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancelar
            </button>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Nombre de la Tienda *
          </label>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ej. Maso games Providencia"
            className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              ID / Slug
            </label>
            <input
              type="text"
              disabled={Boolean(editingId)}
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              placeholder="auto-generado"
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 font-mono text-xs text-white disabled:opacity-50"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Ubicación / Ciudad
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="ej. Santiago, Chile"
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Descripción
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Especialidad de la tienda, retiros, horarios..."
            className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-4 w-4 rounded border-vault-border accent-red-600"
          />
          Tienda activa y visible para compradores
        </label>

        {error && (
          <p className="rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}
        {feedback && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {feedback}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {editingId ? 'Actualizar Tienda' : 'Crear Tienda'}
        </button>
      </form>

      {/* Existing Stores List */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-3 lg:col-span-7">
        <h2 className="text-base font-bold text-white">
          Tiendas Registradas ({stores.length})
        </h2>

        <div className="space-y-2.5">
          {stores.map((st) => {
            const count = countListingsForStore(st.id);
            return (
              <div
                key={st.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-vault-border bg-vault-surface px-4 py-3.5"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      {st.name}
                    </span>
                    <span className="rounded-full bg-red-600/20 px-2 py-0.5 text-[10px] font-bold text-red-300">
                      {count} {count === 1 ? 'artículo' : 'artículos'}
                    </span>
                    {!st.active && (
                      <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
                        Oculta
                      </span>
                    )}
                  </div>
                  {st.location && (
                    <p className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <MapPin className="h-3 w-3" />
                      {st.location}
                    </p>
                  )}
                  {st.description && (
                    <p className="text-xs text-slate-400">{st.description}</p>
                  )}
                  <p className="font-mono text-[10px] text-slate-500">{st.id}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(st)}
                    className="inline-flex items-center gap-1 rounded-lg border border-vault-border bg-vault-bg px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-red-500"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(st.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
