import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Maso games | Video Game Marketplace & Live Auctions',
  description:
    'Buy It Now and Real-Time Auctions for Nintendo Switch, PS5, Xbox, Retro Classics, PC Gaming, and Accessories.',
  icons: {
    icon: '/logo.webp',
  },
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
