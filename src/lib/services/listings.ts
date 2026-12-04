import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import { buildSampleListings } from '@/lib/sample-data';
import { Listing } from '@/types/marketplace';

const LISTINGS_COLLECTION = 'listings';

export function subscribeToListings(
  callback: (listings: Listing[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(buildSampleListings());
    return () => {};
  }

  const q = query(
    collection(db, LISTINGS_COLLECTION),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Listing[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<Listing, 'id'>),
        id: d.id,
      }));
      callback(items);
    },
    (error) => {
      console.error('Error subscribing to listings:', error);
      onError?.(error);
    }
  );
}

export function subscribeToListing(
  listingId: string,
  callback: (listing: Listing | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    const sample = buildSampleListings().find((l) => l.id === listingId) ?? null;
    callback(sample);
    return () => {};
  }

  const ref = doc(db, LISTINGS_COLLECTION, listingId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback({
        ...(snap.data() as Omit<Listing, 'id'>),
        id: snap.id,
      });
    },
    (error) => {
      console.error('Error subscribing to listing:', error);
      onError?.(error);
    }
  );
}

export async function getListingById(listingId: string): Promise<Listing | null> {
  if (!isFirebaseConfigured || !db) {
    return buildSampleListings().find((l) => l.id === listingId) ?? null;
  }
  const snap = await getDoc(doc(db, LISTINGS_COLLECTION, listingId));
  if (!snap.exists()) return null;
  return { ...(snap.data() as Omit<Listing, 'id'>), id: snap.id };
}

export async function getAllListings(): Promise<Listing[]> {
  if (!isFirebaseConfigured || !db) {
    return buildSampleListings();
  }
  const q = query(collection(db, LISTINGS_COLLECTION), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as Omit<Listing, 'id'>), id: d.id }));
}

export type CreateListingInput = Omit<Listing, 'id' | 'createdAt' | 'updatedAt'>;

export async function createListing(input: CreateListingInput): Promise<string> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  const now = Date.now();
  const payload = {
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  const ref = await addDoc(collection(db, LISTINGS_COLLECTION), payload);
  return ref.id;
}

export async function updateListing(
  listingId: string,
  updates: Partial<Omit<Listing, 'id' | 'createdAt'>>
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await updateDoc(doc(db, LISTINGS_COLLECTION, listingId), {
    ...updates,
    updatedAt: Date.now(),
  });
}

export async function deleteListing(listingId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await deleteDoc(doc(db, LISTINGS_COLLECTION, listingId));
}

export async function endAuctionEarly(listingId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  const now = Date.now();
  await updateDoc(doc(db, LISTINGS_COLLECTION, listingId), {
    status: 'ENDED',
    auctionEndTime: now,
    updatedAt: now,
  });
}

/**
 * Atomically schedules or releases one or multiple auctions at a specific start & end time.
 */
export async function scheduleAuctionsBatch(
  listingIds: string[],
  auctionStartTime: number,
  auctionEndTime: number
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  if (listingIds.length === 0) return;

  const batch = writeBatch(db);
  const now = Date.now();

  for (const id of listingIds) {
    batch.update(doc(db, LISTINGS_COLLECTION, id), {
      status: 'ACTIVE',
      auctionStartTime,
      auctionEndTime,
      updatedAt: now,
    });
  }

  await batch.commit();
}
