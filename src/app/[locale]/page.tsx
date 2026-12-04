import React, { Suspense } from 'react';
import { resolveLocale } from '@/i18n/config';
import { StorefrontClient } from '@/components/StorefrontClient';

export default async function StorefrontPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-8 text-slate-400">Loading...</div>}>
      <StorefrontClient locale={locale} />
    </Suspense>
  );
}
