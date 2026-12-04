import React from 'react';
import { getDictionary } from '@/i18n/dictionaries';
import { Locale } from '@/types/marketplace';

export function Footer({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);

  return (
    <footer className="mt-16 border-t border-vault-border bg-vault-surface/60">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-8 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
        <p>
          © {new Date().getFullYear()} {dict.brand.name}. {dict.footer.rights}
        </p>
        <p className="text-slate-500">{dict.footer.poweredBy}</p>
      </div>
    </footer>
  );
}
