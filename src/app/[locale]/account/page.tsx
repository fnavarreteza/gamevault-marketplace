import React from 'react';
import { resolveLocale } from '@/i18n/config';
import { BuyerDashboardClient } from '@/components/BuyerDashboardClient';

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return <BuyerDashboardClient locale={locale} />;
}
