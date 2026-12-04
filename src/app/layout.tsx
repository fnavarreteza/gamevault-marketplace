import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Maso games | Video Game Marketplace & Live Auctions',
  description:
    'Buy It Now and Real-Time Auctions for Nintendo Switch, PS5, Xbox, Retro Classics, PC Gaming, and Accessories.',
  manifest: '/manifest.json',
  icons: {
    icon: '/logo.webp',
    apple: '/logo.webp',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Maso games',
  },
};

export const viewport: Viewport = {
  themeColor: '#23272e',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#d5d8dc] text-[#1f2329]">
        {children}
      </body>
    </html>
  );
}
