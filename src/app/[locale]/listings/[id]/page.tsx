import React from 'react';
import { resolveLocale } from '@/i18n/config';
import { ProductDetailClient } from '@/components/ProductDetailClient';

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = resolveLocale(rawLocale);

  return <ProductDetailClient listingId={id} locale={locale} />;
}
