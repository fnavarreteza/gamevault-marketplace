import React from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { StoreConfigProvider } from '@/context/StoreConfigContext';
import { resolveLocale } from '@/i18n/config';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  return (
    <AuthProvider>
      <StoreConfigProvider>
        <div className="min-h-screen flex flex-col">
          <Navbar locale={locale} />
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </StoreConfigProvider>
    </AuthProvider>
  );
}
