'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Edit3,
  FolderPlus,
  Loader2,
  Save,
  Trash2,
} from 'lucide-react';
import { useStoreConfig } from '@/context/StoreConfigContext';
import {
  deleteCategory,
  saveCategory,
  updateStoreSettings,
} from '@/lib/services/store-config';
import { Category, CurrencyCode, Locale, ThemeMode } from '@/types/marketplace';

export function AdminCategoriesSettingsPanel({ locale }: { locale: Locale }) {
  const isEs = locale === 'es';
  const { categories, settings, setCurrency, setTheme } = useStoreConfig();

  // Currency & theme settings state
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(
    settings.defaultCurrency
  );
  const [defaultTheme, setDefaultTheme] = useState<ThemeMode>(
    settings.defaultTheme ?? 'dark'
  );
  const [usdToClpRate, setUsdToClpRate] = useState<string>(
    String(settings.usdToClpRate)
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Category create/edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [catId, setCatId] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameEs, setNameEs] = useState('');
  const [order, setOrder] = useState('10');
  const [active, setActive] = useState(true);
  const [savingCat, setSavingCat] = useState(false);
  const [catFeedback, setCatFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDefaultCurrency(settings.defaultCurrency);
    setDefaultTheme(settings.defaultTheme ?? 'dark');
    setUsdToClpRate(String(settings.usdToClpRate));
  }, [settings]);

  const handleSaveCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    setError(null);
    try {
      const rate = Math.max(1, Number(usdToClpRate) || 950);
      await updateStoreSettings({
        defaultCurrency,
        usdToClpRate: rate,
        defaultTheme,
      });
      setCurrency(defaultCurrency);
      setTheme(defaultTheme);
      setSettingsSaved(true);
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'FIREBASE_NOT_CONFIGURED'
          ? isEs
            ? 'Configura Firebase en .env.local para guardar cambios.'
            : 'Configure Firebase in .env.local to save changes.'
          : isEs
          ? 'Error al guardar la configuración de moneda.'
          : 'Failed to save currency settings.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const startEditCategory = (cat: Category) => {
    setEditingId(cat.id);
    setCatId(cat.id);
    setNameEn(cat.name.en);
    setNameEs(cat.name.es);
    setOrder(String(cat.order));
    setActive(cat.active);
    setCatFeedback(null);
    setError(null);
  };

  const resetCategoryForm = () => {
    setEditingId(null);
    setCatId('');
    setNameEn('');
    setNameEs('');
    setOrder(String(categories.length + 1));
    setActive(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCatFeedback(null);

    if (!nameEn.trim() && !nameEs.trim()) {
      setError(
        isEs
          ? 'Ingresa un nombre en inglés o español.'
          : 'Enter a category name in English or Spanish.'
      );
      return;
    }

    const derivedId =
      editingId ||
      catId.trim() ||
      (nameEn.trim() || nameEs.trim())
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_');

    setSavingCat(true);
    try {
      await saveCategory({
        id: derivedId,
        name: {
          en: nameEn.trim() || nameEs.trim(),
          es: nameEs.trim() || nameEn.trim(),
        },
        order: Math.max(1, Number(order) || 1),
        active,
      });
      setCatFeedback(
        isEs ? 'Categoría guardada correctamente.' : 'Category saved successfully.'
      );
      resetCategoryForm();
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'FIREBASE_NOT_CONFIGURED'
          ? isEs
            ? 'Configura Firebase en .env.local para guardar categorías.'
            : 'Configure Firebase in .env.local to save categories.'
          : isEs
          ? 'Error al guardar la categoría.'
          : 'Failed to save category.'
      );
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const confirmMsg = isEs
      ? `¿Eliminar la categoría "${id}"?`
      : `Delete category "${id}"?`;
    if (!window.confirm(confirmMsg)) return;
    try {
      await deleteCategory(id);
    } catch {
      setError(
        isEs
          ? 'No se pudo eliminar la categoría.'
          : 'Could not delete category.'
      );
    }
  };

  const previewRate = Math.max(1, Number(usdToClpRate) || 950);

  return (
    <div className="space-y-6">
      {/* Currency Settings Card */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Coins className="h-5 w-5 text-emerald-400" />
          <h2 className="text-lg font-bold text-white">
            {isEs
              ? 'Moneda de la Tienda (USD / Pesos Chilenos CLP)'
              : 'Store Currency (USD / Chilean Pesos CLP)'}
          </h2>
        </div>

        <form
          onSubmit={handleSaveCurrency}
          className="grid grid-cols-1 gap-4 sm:grid-cols-4 sm:items-end"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {isEs ? 'Moneda Predeterminada' : 'Default Display Currency'}
            </label>
            <select
              value={defaultCurrency}
              onChange={(e) =>
                setDefaultCurrency(e.target.value as CurrencyCode)
              }
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm font-semibold text-white focus:border-red-500 focus:outline-none"
            >
              <option value="CLP">CLP — Peso Chileno ($ CLP)</option>
              <option value="USD">USD — US Dollar ($)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {isEs
                ? 'Tipo de Cambio (1 USD = ? CLP)'
                : 'Exchange Rate (1 USD = ? CLP)'}
            </label>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={usdToClpRate}
              onChange={(e) => setUsdToClpRate(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 font-mono text-sm font-bold text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {isEs ? 'Tema Predeterminado' : 'Default Theme'}
            </label>
            <select
              value={defaultTheme}
              onChange={(e) => setDefaultTheme(e.target.value as ThemeMode)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm font-semibold text-white focus:border-red-500 focus:outline-none"
            >
              <option value="dark">
                {isEs ? 'Oscuro (NES Retro)' : 'Dark (NES Retro)'}
              </option>
              <option value="light">
                {isEs ? 'Claro (Colores Claros)' : 'Light Theme'}
              </option>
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
            {isEs ? 'Guardar Ajustes' : 'Save Settings'}
          </button>
        </form>

        <p className="text-xs text-slate-400">
          {isEs ? 'Vista previa:' : 'Preview:'}{' '}
          <span className="font-mono text-white">$50.00 USD</span> ={' '}
          <span className="font-mono font-bold text-emerald-400">
            ${(50 * previewRate).toLocaleString('es-CL')} CLP
          </span>
        </p>

        {settingsSaved && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {isEs
              ? 'Configuración de moneda guardada.'
              : 'Currency settings saved.'}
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
              {editingId
                ? isEs
                  ? 'Editar Categoría'
                  : 'Edit Category'
                : isEs
                ? 'Nueva Categoría'
                : 'New Category'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetCategoryForm}
                className="text-xs text-slate-400 hover:text-white"
              >
                {isEs ? 'Cancelar' : 'Cancel'}
              </button>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {isEs ? 'Nombre (Inglés)' : 'Name (English)'}
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="e.g. Sega Genesis"
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {isEs ? 'Nombre (Español)' : 'Name (Spanish)'}
            </label>
            <input
              type="text"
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
                {isEs ? 'Orden' : 'Sort Order'}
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
            {isEs
              ? 'Visible en los filtros de la tienda'
              : 'Visible in storefront filters'}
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
              ? isEs
                ? 'Guardando...'
                : 'Saving...'
              : editingId
              ? isEs
                ? 'Actualizar Categoría'
                : 'Update Category'
              : isEs
              ? 'Crear Categoría'
              : 'Create Category'}
          </button>
        </form>

        {/* Existing Categories List */}
        <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-3 lg:col-span-7">
          <h2 className="text-base font-bold text-white">
            {isEs ? 'Categorías Existentes' : 'Existing Categories'} (
            {categories.length})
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
                      {cat.name.en}
                    </span>
                    <span className="text-xs text-slate-400">
                      / {cat.name.es}
                    </span>
                    {!cat.active && (
                      <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {isEs ? 'Oculta' : 'Hidden'}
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
                    {isEs ? 'Editar' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isEs ? 'Eliminar' : 'Delete'}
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
