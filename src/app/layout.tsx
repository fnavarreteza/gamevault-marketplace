import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GameVault | Video Game Marketplace & Live Auctions',
  description:
    'Buy It Now and Real-Time Auctions for Nintendo Switch, PS5, Xbox, Retro Classics, PC Gaming, and Accessories.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-vault-bg text-slate-100">
        {children}
      </body>
    </html>
  );
}
