import React, { Suspense } from 'react';
import { resolveLocale } from '@/i18n/config';
import { BuyerDashboardClient } from '@/components/BuyerDashboardClient';

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl p-8 text-slate-400">Cargando...</div>}>
      <BuyerDashboardClient locale={locale} />
    </Suspense>
  );
}
