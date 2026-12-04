import {
  collection,
  collectionGroup,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  where,
  Unsubscribe,
  limit,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import { ANTI_SNIPE_WINDOW_MS, anonymizeUsername } from '@/lib/format';
import { buildSampleBids } from '@/lib/sample-data';
import { Bid, Listing } from '@/types/marketplace';

export interface PlaceBidResult {
  newBid: number;
  triggeredAntiSnipe: boolean;
  newEndTime: number;
}

/**
 * Places a bid atomically using a Firestore transaction to prevent race conditions.
 * Enforces:
 * - Auction must be ACTIVE and within [auctionStartTime, auctionEndTime).
 * - Bidder cannot outbid themselves if already the highest bidder.
 * - Bid amount must be >= startingBid (if 0 bids) or >= currentBid + minBidIncrement.
 * - Anti-Sniping Rule: If placed within the final 2 minutes, extends auctionEndTime by 2 minutes.
 */
export async function placeBidAtomic(params: {
  listingId: string;
  bidderId: string;
  bidderDisplayName: string;
  amount: number;
}): Promise<PlaceBidResult> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }

  if (!Number.isFinite(params.amount) || params.amount <= 0 || params.amount > 1_000_000) {
    throw new Error('BID_TOO_LOW');
  }

  const firestore = db;
  const listingRef = doc(firestore, 'listings', params.listingId);
  const newBidRef = doc(collection(firestore, 'listings', params.listingId, 'bids'));
  const anonymizedName = anonymizeUsername(params.bidderDisplayName, params.bidderId);
  const roundedAmount = Math.round(params.amount * 100) / 100;

  return runTransaction(firestore, async (transaction) => {
    const listingSnap = await transaction.get(listingRef);
    if (!listingSnap.exists()) {
      throw new Error('LISTING_NOT_FOUND');
    }

    const listing = listingSnap.data() as Omit<Listing, 'id'>;
    const now = Date.now();

    if (listing.listingType !== 'AUCTION' || listing.status !== 'ACTIVE') {
      throw new Error('AUCTION_NOT_ACTIVE');
    }

    const startTime = listing.auctionStartTime ?? 0;
    const endTime = listing.auctionEndTime ?? 0;

    if (now < startTime || now >= endTime) {
      throw new Error('AUCTION_NOT_ACTIVE');
    }

    if (listing.highestBidderId && listing.highestBidderId === params.bidderId) {
      throw new Error('ALREADY_HIGHEST_BIDDER');
    }

    const currentCount = listing.bidCount ?? 0;
    const startingBid = listing.startingBid ?? 1;
    const currentBid = listing.currentBid ?? 0;
    const minIncrement = listing.minBidIncrement ?? 1;

    const minRequired =
      currentCount > 0 ? Math.round((currentBid + minIncrement) * 100) / 100 : startingBid;

    if (roundedAmount < minRequired) {
      throw new Error('BID_TOO_LOW');
    }

    // Anti-sniping rule: extend by 2 minutes if bid arrives in the final 2 minutes
    const timeRemaining = endTime - now;
    const triggeredAntiSnipe = timeRemaining <= ANTI_SNIPE_WINDOW_MS;
    const newEndTime = triggeredAntiSnipe ? endTime + ANTI_SNIPE_WINDOW_MS : endTime;
    const extensionCount = (listing.extensionCount ?? 0) + (triggeredAntiSnipe ? 1 : 0);

    const reserveMet =
      listing.reservePrice != null ? roundedAmount >= listing.reservePrice : true;

    transaction.update(listingRef, {
      currentBid: roundedAmount,
      bidCount: currentCount + 1,
      highestBidderId: params.bidderId,
      highestBidderName: anonymizedName,
      auctionEndTime: newEndTime,
      extensionCount,
      reserveMet,
      updatedAt: now,
    });

    const bidRecord: Omit<Bid, 'id'> = {
      listingId: params.listingId,
      bidderId: params.bidderId,
      bidderUsername: anonymizedName,
      amount: roundedAmount,
      createdAt: now,
      triggeredAntiSnipe,
    };

    transaction.set(newBidRef, bidRecord);

    return {
      newBid: roundedAmount,
      triggeredAntiSnipe,
      newEndTime,
    };
  });
}

export function subscribeToListingBids(
  listingId: string,
  callback: (bids: Bid[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    const sample = buildSampleBids()[listingId] ?? [];
    callback(sample);
    return () => {};
  }

  const q = query(
    collection(db, 'listings', listingId, 'bids'),
    orderBy('amount', 'desc'),
    limit(50)
  );

  return onSnapshot(q, (snap) => {
    const bids: Bid[] = snap.docs.map((d) => ({
      ...(d.data() as Omit<Bid, 'id'>),
      id: d.id,
    }));
    callback(bids);
  });
}

/**
 * Subscribes to all bids placed by a specific user across all auctions using a Firestore
 * collectionGroup query (requires composite index on bids: bidderId ASC, createdAt DESC).
 */
export function subscribeToUserBids(
  userId: string,
  callback: (bids: Bid[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }

  const q = query(
    collectionGroup(db, 'bids'),
    where('bidderId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  return onSnapshot(q, (snap) => {
    const bids: Bid[] = snap.docs.map((d) => ({
      ...(d.data() as Omit<Bid, 'id'>),
      id: d.id,
    }));
    callback(bids);
  });
}
