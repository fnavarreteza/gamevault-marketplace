import React from 'react';
import { resolveLocale } from '@/i18n/config';
import { MobileAdminScannerClient } from '@/components/MobileAdminScannerClient';

export default async function MobileAdminScannerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return <MobileAdminScannerClient locale={locale} />;
}
