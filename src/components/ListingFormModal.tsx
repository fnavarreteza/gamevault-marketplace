'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, UploadCloud, X } from 'lucide-react';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { createListing, updateListing } from '@/lib/services/listings';
import { uploadProductImages } from '@/lib/services/storage';
import {
  CONDITIONS,
  ItemCondition,
  Listing,
  ListingType,
  Locale,
  Platform,
  RegionCode,
  REGIONS,
} from '@/types/marketplace';

interface ListingFormModalProps {
  locale: Locale;
  sellerId: string;
  initialListing?: Listing | null;
  onClose: () => void;
}

function toDatetimeLocal(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function ListingFormModal({
  locale,
  sellerId,
  initialListing,
  onClose,
}: ListingFormModalProps) {
  const dict = getDictionary(locale);
  const { categories } = useStoreConfig();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEdit = Boolean(initialListing);

  const [titleEn, setTitleEn] = useState(initialListing?.title.en ?? '');
  const [titleEs, setTitleEs] = useState(initialListing?.title.es ?? '');
  const [descEn, setDescEn] = useState(initialListing?.description.en ?? '');
  const [descEs, setDescEs] = useState(initialListing?.description.es ?? '');
  const [accEn, setAccEn] = useState(
    initialListing?.includedAccessories.en ?? ''
  );
  const [accEs, setAccEs] = useState(
    initialListing?.includedAccessories.es ?? ''
  );

  const [platform, setPlatform] = useState<Platform>(
    initialListing?.platform ?? 'NINTENDO_SWITCH'
  );
  const [region, setRegion] = useState<RegionCode>(
    initialListing?.region ?? 'REGION_FREE'
  );
  const [condition, setCondition] = useState<ItemCondition>(
    initialListing?.condition ?? 'NEW'
  );
  const [listingType, setListingType] = useState<ListingType>(
    initialListing?.listingType ?? 'BUY_NOW'
  );

  // Direct Sale fields (CLP)
  const [price, setPrice] = useState(String(initialListing?.price ?? '49990'));
  const [stock, setStock] = useState(String(initialListing?.stock ?? '1'));

  // Auction fields (CLP)
  const [startingBid, setStartingBid] = useState(
    String(initialListing?.startingBid ?? '25000')
  );
  const [minIncrement, setMinIncrement] = useState(
    String(initialListing?.minBidIncrement ?? '5000')
  );
  const [reservePrice, setReservePrice] = useState(
    initialListing?.reservePrice != null
      ? String(initialListing.reservePrice)
      : ''
  );
  const [startTime, setStartTime] = useState(
    toDatetimeLocal(initialListing?.auctionStartTime ?? Date.now())
  );
  const [endTime, setEndTime] = useState(
    toDatetimeLocal(
      initialListing?.auctionEndTime ?? Date.now() + 3 * 24 * 60 * 60 * 1000
    )
  );

  // Images (up to 8)
  const [images, setImages] = useState<string[]>(initialListing?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remainingSlots = 8 - images.length;
    if (remainingSlots <= 0) return;

    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remainingSlots);
    if (files.length === 0) return;

    setUploading(true);
    setError(null);
    setUploadStatus(dict.admin.formCompressing);

    try {
      const folderId = initialListing?.id ?? `draft_${Date.now()}`;
      const urls = await uploadProductImages(files, folderId, (info) => {
        setUploadStatus(
          `${dict.admin.formUploading} (${info.completed}/${info.total})`
        );
      });
      setImages((prev) => [...prev, ...urls].slice(0, 8));
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      setError(
        code === 'FIREBASE_NOT_CONFIGURED'
          ? dict.errors.firebaseNotConfigured
          : dict.errors.generic
      );
    } finally {
      setUploading(false);
      setUploadStatus(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    handleFilesSelected(e.dataTransfer.files);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!titleEn.trim() && !titleEs.trim()) {
      setError(dict.errors.atLeastOneTitle);
      return;
    }

    setSaving(true);
    try {
      const basePayload = {
        title: { en: titleEn.trim(), es: titleEs.trim() },
        description: { en: descEn.trim(), es: descEs.trim() },
        includedAccessories: { en: accEn.trim(), es: accEs.trim() },
        platform,
        region,
        condition,
        images,
        listingType,
        status: initialListing?.status ?? ('ACTIVE' as const),
        sellerId,
      };

      const typeSpecificPayload =
        listingType === 'BUY_NOW'
          ? {
              price: Math.max(0.01, Number(price) || 0),
              stock: Math.max(0, Math.floor(Number(stock) || 1)),
            }
          : {
              startingBid: Math.max(1, Number(startingBid) || 1),
              currentBid: initialListing?.currentBid ?? 0,
              minBidIncrement: Math.max(1, Number(minIncrement) || 1),
              reservePrice: reservePrice.trim()
                ? Math.max(1, Number(reservePrice))
                : null,
              reserveMet:
                initialListing?.reserveMet ?? !reservePrice.trim(),
              bidCount: initialListing?.bidCount ?? 0,
              highestBidderId: initialListing?.highestBidderId ?? null,
              highestBidderName: initialListing?.highestBidderName ?? null,
              auctionStartTime: new Date(startTime).getTime(),
              auctionEndTime: new Date(endTime).getTime(),
              extensionCount: initialListing?.extensionCount ?? 0,
            };

      if (isEdit && initialListing) {
        await updateListing(initialListing.id, {
          ...basePayload,
          ...typeSpecificPayload,
        });
      } else {
        await createListing({
          ...basePayload,
          ...typeSpecificPayload,
        });
      }

      onClose();
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      setError(
        code === 'FIREBASE_NOT_CONFIGURED'
          ? dict.errors.firebaseNotConfigured
          : dict.errors.generic
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-vault-border bg-vault-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-vault-border pb-4">
          <h2 className="text-xl font-bold text-white">
            {isEdit ? dict.admin.editListing : dict.admin.createListing}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-vault-card hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-6">
          {/* Listing Type Toggle */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              {dict.admin.formListingType}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setListingType('BUY_NOW')}
                className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
                  listingType === 'BUY_NOW'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-vault-border bg-vault-bg text-slate-400 hover:text-white'
                }`}
              >
                {dict.admin.formDirectSale}
              </button>
              <button
                type="button"
                onClick={() => setListingType('AUCTION')}
                className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
                  listingType === 'AUCTION'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                    : 'border-vault-border bg-vault-bg text-slate-400 hover:text-white'
                }`}
              >
                {dict.admin.formAuction}
              </button>
            </div>
          </div>

          {/* Bilingual Title & Description */}
          <div className="space-y-4 rounded-xl border border-vault-border bg-vault-bg/60 p-4">
            <p className="text-xs text-red-300">
              {dict.admin.formBilingualHint}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formTitleEn}
                </label>
                <input
                  type="text"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formTitleEs}
                </label>
                <input
                  type="text"
                  value={titleEs}
                  onChange={(e) => setTitleEs(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formDescEn}
                </label>
                <textarea
                  rows={3}
                  value={descEn}
                  onChange={(e) => setDescEn(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formDescEs}
                </label>
                <textarea
                  rows={3}
                  value={descEs}
                  onChange={(e) => setDescEs(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formAccEn}
                </label>
                <input
                  type="text"
                  value={accEn}
                  onChange={(e) => setAccEn(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formAccEs}
                </label>
                <input
                  type="text"
                  value={accEs}
                  onChange={(e) => setAccEs(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Specs: Platform, Condition, Region */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {dict.pdp.platform}
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {getLocalizedText(cat.name, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {dict.pdp.condition}
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ItemCondition)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {dict.conditions[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {dict.pdp.region}
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {dict.regions[r]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Pricing / Auction Settings */}
          {listingType === 'BUY_NOW' ? (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formPrice}
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {dict.admin.formStock}
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    {dict.admin.formStartingBid}
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={startingBid}
                    onChange={(e) => setStartingBid(e.target.value)}
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    {dict.admin.formMinIncrement}
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={minIncrement}
                    onChange={(e) => setMinIncrement(e.target.value)}
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    {dict.admin.formReservePrice}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="â€”"
                    value={reservePrice}
                    onChange={(e) => setReservePrice(e.target.value)}
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    {dict.admin.formStartTime}
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    {dict.admin.formEndTime}
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Multi-photo Drag-and-Drop Uploader (up to 8 images) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {dict.admin.formPhotos} ({images.length}/8)
              </label>
            </div>
            <p className="text-xs text-slate-400">{dict.admin.formPhotosHint}</p>

            {images.length < 8 && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                  dragActive
                    ? 'border-red-400 bg-red-500/10'
                    : 'border-vault-border bg-vault-bg hover:border-red-500/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />
                {uploading ? (
                  <div className="flex items-center gap-2 text-sm text-red-300">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>{uploadStatus}</span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="h-8 w-8 text-red-400" />
                    <p className="mt-2 text-sm font-medium text-slate-200">
                      {dict.admin.formDropzone}
                    </p>
                  </>
                )}
              </div>
            )}

            {images.length > 0 && (
              <div className="grid grid-cols-4 gap-3">
                {images.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="group relative aspect-square overflow-hidden rounded-xl border border-vault-border bg-vault-bg"
                  >
                    <img
                      src={url}
                      alt={`Product ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute right-1.5 top-1.5 rounded-md bg-rose-600/90 p-1 text-white opacity-0 transition group-hover:opacity-100"
                      aria-label="Remove image"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t border-vault-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-vault-border px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-vault-card"
            >
              {dict.pdp.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {dict.admin.formSaving}
                </>
              ) : (
                <>
                  <ImagePlus className="h-4 w-4" />
                  {dict.admin.formSave}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
