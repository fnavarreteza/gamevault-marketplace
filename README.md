# GameVault — Bilingual Video Game Marketplace & Live Auctions

A production-ready, 100% serverless full-stack video game & gaming accessories marketplace built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Google Cloud Firestore**, **Firebase Authentication**, **Firebase Storage (GCS)**, and **Google Cloud Run** (scale-to-zero).

## Key Features

- **Dual Selling Modes**:
  - **Direct Sales ("Buy It Now")**: Fixed pricing, stock management, quantity selector, and atomic checkout transactions.
  - **Real-Time Auctions**: Live-updating bids via Firestore `onSnapshot`, atomic `runTransaction` bid validation, minimum bid increments, optional reserve price indicator, anonymized bid history table, and a **2-minute Anti-Sniping Rule** (automatically extends the auction by 2 minutes if a valid bid arrives in the final 2 minutes).
- **Full Bilingual Support (EN / ES)**:
  - Locale-prefixed routing (`/en`, `/es`) with persistent language switcher in the navbar.
  - Bilingual admin listing fields (English + Spanish) with automatic fallback when one language is left blank.
- **Role-Based Dashboards**:
  - **Seller Admin Dashboard (`/admin`)**: Create/edit bilingual listings, drag-and-drop multi-photo uploader (up to 8 images with client-side WebP/JPEG compression), manage live/ended auctions, and mark orders shipped with carrier + tracking number.
  - **Buyer Dashboard (`/account`)**: Track active bids (*Winning* vs. *Outbid*), complete checkout for won auctions, and monitor order shipping & tracking.
- **Security & Cost Optimization**:
  - Strict `firestore.rules`, `firestore.indexes.json`, and `storage.rules`.
  - Multi-stage standalone `Dockerfile` configured for Cloud Run scale-to-zero (`--min-instances=0`).

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local with your Firebase project keys

# 3. (Optional) Seed 6 bilingual sample listings (3 Buy Now, 3 Auctions)
npm run seed

# 4. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (auto-redirects to `/en` or `/es`).

> **Note:** Even before configuring Firebase credentials, the storefront renders in **Preview Mode** using the 6 built-in bilingual sample listings so you can inspect the UI immediately.

## Production Deployment on Google Cloud Run

See the complete step-by-step guide in [DEPLOYMENT.md](./DEPLOYMENT.md).
