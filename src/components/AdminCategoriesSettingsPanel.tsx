'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FolderPlus,
  Loader2,
  Palette,
  Save,
  Trash2,
} from 'lucide-react';
import { useStoreConfig } from '@/context/StoreConfigContext';
import {
  deleteCategory,
  saveCategory,
  updateStoreSettings,
} from '@/lib/services/store-config';
import { Category, Locale, ThemeMode } from '@/types/marketplace';

export function AdminCategoriesSettingsPanel({ locale: _locale }: { locale: Locale }) {
  const { categories, settings, setTheme } = useStoreConfig();

  // Theme settings state (currency is always native CLP)
  const [defaultTheme, setDefaultTheme] = useState<ThemeMode>(
    settings.defaultTheme ?? 'dark'
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Category create/edit form state (Spanish-only)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [catId, setCatId] = useState('');
  const [nameEs, setNameEs] = useState('');
  const [order, setOrder] = useState('10');
  const [active, setActive] = useState(true);
  const [savingCat, setSavingCat] = useState(false);
  const [catFeedback, setCatFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDefaultTheme(settings.defaultTheme ?? 'dark');
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    setError(null);
    try {
      await updateStoreSettings({
        defaultCurrency: 'CLP',
        defaultTheme,
      });
      setTheme(defaultTheme);
      setSettingsSaved(true);
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'FIREBASE_NOT_CONFIGURED'
          ? 'Configura Firebase en .env.local para guardar cambios.'
          : 'Error al guardar los ajustes de la tienda.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const startEditCategory = (cat: Category) => {
    setEditingId(cat.id);
    setCatId(cat.id);
    setNameEs(cat.name.es || cat.name.en);
    setOrder(String(cat.order));
    setActive(cat.active);
    setCatFeedback(null);
    setError(null);
  };

  const resetCategoryForm = () => {
    setEditingId(null);
    setCatId('');
    setNameEs('');
    setOrder(String(categories.length + 1));
    setActive(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCatFeedback(null);

    const cleanName = nameEs.trim();
    if (!cleanName) {
      setError('Ingresa un nombre para la categoría.');
      return;
    }

    const derivedId =
      editingId ||
      catId.trim() ||
      cleanName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');

    setSavingCat(true);
    try {
      await saveCategory({
        id: derivedId,
        name: {
          en: cleanName,
          es: cleanName,
        },
        order: Math.max(1, Number(order) || 1),
        active,
      });
      setCatFeedback('Categoría guardada correctamente.');
      resetCategoryForm();
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'FIREBASE_NOT_CONFIGURED'
          ? 'Configura Firebase en .env.local para guardar categorías.'
          : 'Error al guardar la categoría.'
      );
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!window.confirm(`¿Eliminar la categoría "${id}"?`)) return;
    try {
      await deleteCategory(id);
    } catch {
      setError('No se pudo eliminar la categoría.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Store Appearance & CLP Info Card */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">
              Ajustes Generales de la Tienda
            </h2>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            Moneda nativa: Peso Chileno ($ CLP)
          </span>
        </div>

        <form
          onSubmit={handleSaveSettings}
          className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Tema Predeterminado
            </label>
            <select
              value={defaultTheme}
              onChange={(e) => setDefaultTheme(e.target.value as ThemeMode)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm font-semibold text-white focus:border-red-500 focus:outline-none"
            >
              <option value="dark">Oscuro (NES Retro)</option>
              <option value="light">Claro (Colores Claros)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {savingSettings ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Guardar Ajustes
          </button>
        </form>

        {settingsSaved && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Ajustes de la tienda guardados.
          </p>
        )}
      </div>

      {/* Category Manager */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create / Edit Form */}
        <form
          onSubmit={handleSaveCategory}
          className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4 lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-white">
              <FolderPlus className="h-5 w-5 text-red-400" />
              {editingId ? 'Editar Categoría' : 'Nueva Categoría'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetCategoryForm}
                className="text-xs text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Nombre de la Categoría
            </label>
            <input
              type="text"
              required
              value={nameEs}
              onChange={(e) => setNameEs(e.target.value)}
              placeholder="ej. Sega Genesis"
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
                value={catId}
                onChange={(e) => setCatId(e.target.value)}
                placeholder="AUTO"
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 font-mono text-xs text-white disabled:opacity-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Orden
              </label>
              <input
                type="number"
                min="1"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 font-mono text-sm text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 rounded border-vault-border accent-red-600"
            />
            Visible en los filtros de la tienda
          </label>

          {error && (
            <p className="rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}
          {catFeedback && (
            <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">
              {catFeedback}
            </p>
          )}

          <button
            type="submit"
            disabled={savingCat}
            className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-60"
          >
            {savingCat
              ? 'Guardando...'
              : editingId
              ? 'Actualizar Categoría'
              : 'Crear Categoría'}
          </button>
        </form>

        {/* Existing Categories List */}
        <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-3 lg:col-span-7">
          <h2 className="text-base font-bold text-white">
            Categorías Existentes ({categories.length})
          </h2>

          <div className="space-y-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-vault-border bg-vault-surface px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-400">
                      #{cat.order}
                    </span>
                    <span className="text-sm font-bold text-white">
                      {cat.name.es || cat.name.en}
                    </span>
                    {!cat.active && (
                      <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
                        Oculta
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-slate-500">
                    {cat.id}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditCategory(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-vault-border bg-vault-bg px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-red-500"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
