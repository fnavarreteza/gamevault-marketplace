import React from 'react';
import { resolveLocale } from '@/i18n/config';
import { AdminDashboardClient } from '@/components/AdminDashboardClient';

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return <AdminDashboardClient locale={locale} />;
}
