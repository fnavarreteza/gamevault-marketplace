/**
 * Seed script for Maso Games Marketplace.
 * Populates Firestore with 6 bilingual sample listings (3 Direct Sales, 3 Live Auctions)
 * plus initial anonymized bid history for the auctions.
 *
 * Usage:
 *   1. In Google Cloud Shell: run `./deploy/03-seed-data.sh` (automatically passes GCLOUD_ACCESS_TOKEN)
 *   2. Locally: set `GOOGLE_APPLICATION_CREDENTIALS=./service-account-key.json`
 *      or run `GCLOUD_ACCESS_TOKEN=$(gcloud auth print-access-token) npm run seed`
 */

import dotenv from 'dotenv';
import { initializeApp, applicationDefault, getApps, Credential } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { buildSampleBids, buildSampleListings } from '../src/lib/sample-data';

dotenv.config({ path: '.env.local' });
dotenv.config();

function getAdminCredential(): Credential {
  const accessToken = process.env.GCLOUD_ACCESS_TOKEN?.trim();
  if (accessToken) {
    return {
      getAccessToken: async () => ({
        access_token: accessToken,
        expires_in: 3600,
      }),
    };
  }
  return applicationDefault();
}

async function seed() {
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT;

  if (!projectId) {
    console.error(
      'Missing NEXT_PUBLIC_FIREBASE_PROJECT_ID (or GCLOUD_PROJECT) environment variable.'
    );
    process.exit(1);
  }

  if (getApps().length === 0) {
    initializeApp({
      credential: getAdminCredential(),
      projectId,
    });
  }

  const db = getFirestore();
  const sellerId = process.env.SEED_ADMIN_UID || 'admin-seed';
  const now = Date.now();

  const listings = buildSampleListings(sellerId, now);
  const bidsByListing = buildSampleBids(now);

  console.log(`Seeding ${listings.length} bilingual listings into project "${projectId}"...`);

  const batch = db.batch();

  for (const listing of listings) {
    const { id, ...data } = listing;
    const listingRef = db.collection('listings').doc(id);
    batch.set(listingRef, data, { merge: true });

    const sampleBids = bidsByListing[id] ?? [];
    for (const bid of sampleBids) {
      const { id: bidId, ...bidData } = bid;
      const bidRef = listingRef.collection('bids').doc(bidId);
      batch.set(bidRef, bidData, { merge: true });
    }
  }

  await batch.commit();

  console.log('Seed completed successfully:');
  console.log('  - 3 Direct Sale (BUY_NOW) listings (EN + ES)');
  console.log('  - 3 Real-Time Auction (AUCTION) listings (EN + ES) with sample bids');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
