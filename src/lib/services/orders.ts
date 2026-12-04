import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import { Listing, Order, OrderStatus, ShippingAddress } from '@/types/marketplace';

/**
 * Executes a Direct Sale ("Buy It Now") purchase atomically in a Firestore transaction:
 * verifies stock, decrements stock (and marks SOLD when stock hits 0), and creates the order.
 */
export async function purchaseBuyNowAtomic(params: {
  listingId: string;
  buyerId: string;
  buyerEmail: string;
  buyerName: string;
  quantity: number;
  shippingAddress: ShippingAddress;
}): Promise<string> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }

  if (!Number.isInteger(params.quantity) || params.quantity < 1) {
    throw new Error('INSUFFICIENT_STOCK');
  }

  const firestore = db;
  const listingRef = doc(firestore, 'listings', params.listingId);
  const orderRef = doc(collection(firestore, 'orders'));

  return runTransaction(firestore, async (transaction) => {
    const listingSnap = await transaction.get(listingRef);
    if (!listingSnap.exists()) {
      throw new Error('LISTING_NOT_FOUND');
    }

    const listing = listingSnap.data() as Omit<Listing, 'id'>;
    if (listing.listingType !== 'BUY_NOW' || listing.status !== 'ACTIVE') {
      throw new Error('LISTING_NOT_AVAILABLE');
    }

    const availableStock = listing.stock ?? 0;
    if (params.quantity < 1 || params.quantity > availableStock) {
      throw new Error('INSUFFICIENT_STOCK');
    }

    const unitPrice = listing.price ?? 0;
    const totalAmount = Math.round(unitPrice * params.quantity * 100) / 100;
    const newStock = availableStock - params.quantity;
    const now = Date.now();

    transaction.update(listingRef, {
      stock: newStock,
      status: newStock === 0 ? 'SOLD' : 'ACTIVE',
      updatedAt: now,
    });

    const newOrder: Omit<Order, 'id'> = {
      listingId: params.listingId,
      listingTitle: listing.title,
      listingImage: listing.images[0] ?? '',
      buyerId: params.buyerId,
      buyerEmail: params.buyerEmail,
      buyerName: params.buyerName,
      orderType: 'BUY_NOW',
      quantity: params.quantity,
      unitPrice,
      totalAmount,
      status: 'PAID',
      shippingAddress: params.shippingAddress,
      trackingNumber: null,
      carrier: null,
      createdAt: now,
      updatedAt: now,
    };

    transaction.set(orderRef, newOrder);
    return orderRef.id;
  });
}

/**
 * Completes checkout for a won auction atomically: verifies caller is highestBidderId,
 * auction has ended, reserve (if any) was met, and no order has been created yet.
 */
export async function completeAuctionCheckoutAtomic(params: {
  listingId: string;
  buyerId: string;
  buyerEmail: string;
  buyerName: string;
  shippingAddress: ShippingAddress;
}): Promise<string> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }

  const firestore = db;
  const listingRef = doc(firestore, 'listings', params.listingId);
  const orderRef = doc(collection(firestore, 'orders'));

  return runTransaction(firestore, async (transaction) => {
    const listingSnap = await transaction.get(listingRef);
    if (!listingSnap.exists()) {
      throw new Error('LISTING_NOT_FOUND');
    }

    const listing = listingSnap.data() as Omit<Listing, 'id'>;
    const now = Date.now();
    const isEnded = listing.status === 'ENDED' || (listing.auctionEndTime ?? 0) <= now;

    if (
      listing.listingType !== 'AUCTION' ||
      !isEnded ||
      listing.highestBidderId !== params.buyerId ||
      listing.auctionOrderCreated
    ) {
      throw new Error('AUCTION_CHECKOUT_NOT_ELIGIBLE');
    }

    if (listing.reservePrice != null && !listing.reserveMet) {
      throw new Error('RESERVE_NOT_MET');
    }

    const finalBid = listing.currentBid ?? listing.startingBid ?? 0;

    transaction.update(listingRef, {
      status: 'SOLD',
      auctionOrderCreated: true,
      updatedAt: now,
    });

    const newOrder: Omit<Order, 'id'> = {
      listingId: params.listingId,
      listingTitle: listing.title,
      listingImage: listing.images[0] ?? '',
      buyerId: params.buyerId,
      buyerEmail: params.buyerEmail,
      buyerName: params.buyerName,
      orderType: 'AUCTION_WIN',
      quantity: 1,
      unitPrice: finalBid,
      totalAmount: finalBid,
      status: 'PAID',
      shippingAddress: params.shippingAddress,
      trackingNumber: null,
      carrier: null,
      createdAt: now,
      updatedAt: now,
    };

    transaction.set(orderRef, newOrder);
    return orderRef.id;
  });
}

export function subscribeToBuyerOrders(
  buyerId: string,
  callback: (orders: Order[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }

  const q = query(
    collection(db, 'orders'),
    where('buyerId', '==', buyerId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snap) => {
    callback(
      snap.docs.map((d) => ({
        ...(d.data() as Omit<Order, 'id'>),
        id: d.id,
      }))
    );
  });
}

export function subscribeToAllOrders(
  callback: (orders: Order[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }

  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snap) => {
    callback(
      snap.docs.map((d) => ({
        ...(d.data() as Omit<Order, 'id'>),
        id: d.id,
      }))
    );
  });
}

export async function markOrderShipped(
  orderId: string,
  trackingNumber: string,
  carrier: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await updateDoc(doc(db, 'orders', orderId), {
    status: 'SHIPPED',
    trackingNumber: trackingNumber.trim(),
    carrier: carrier.trim() || 'Chilexpress',
    updatedAt: Date.now(),
  });
}

export const ORDER_PAYMENT_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Atomically cancels an expired PENDING_PAYMENT order (>15 min) and restores
 * the product's availability (stock for BUY_NOW or auction status for AUCTION_WIN).
 */
export async function cancelExpiredPendingOrderAtomic(orderId: string): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;
  const firestore = db;
  const orderRef = doc(firestore, 'orders', orderId);

  return runTransaction(firestore, async (tx) => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists()) return false;

    const order = orderSnap.data() as Omit<Order, 'id'>;
    if (order.status !== 'PENDING_PAYMENT') return false;

    const expiresAt = order.expiresAt ?? order.createdAt + ORDER_PAYMENT_TIMEOUT_MS;
    const now = Date.now();
    if (now < expiresAt) return false;

    const listingRef = doc(firestore, 'listings', order.listingId);
    const listingSnap = await tx.get(listingRef);

    tx.update(orderRef, {
      status: 'CANCELLED',
      cancelReason: 'Pago no completado en 15 minutos',
      dispatchNotes: 'Cancelada automáticamente: pago no completado en 15 minutos.',
      updatedAt: now,
    });

    if (listingSnap.exists() && order.stockReserved) {
      const listing = listingSnap.data() as Omit<Listing, 'id'>;
      if (order.orderType === 'BUY_NOW') {
        const restoredStock = (listing.stock ?? 0) + (order.quantity || 1);
        tx.update(listingRef, {
          stock: restoredStock,
          status: 'ACTIVE',
          updatedAt: now,
        });
      } else if (order.orderType === 'AUCTION_WIN') {
        tx.update(listingRef, {
          status: 'ENDED',
          auctionOrderCreated: false,
          updatedAt: now,
        });
      }
    }

    return true;
  });
}

export async function updateOrderLogistics(
  orderId: string,
  updates: {
    status: OrderStatus;
    carrier?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
    dispatchNotes?: string | null;
  }
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await updateDoc(doc(db, 'orders', orderId), {
    status: updates.status,
    carrier: updates.carrier?.trim() || null,
    trackingNumber: updates.trackingNumber?.trim() || null,
    trackingUrl: updates.trackingUrl?.trim() || null,
    dispatchNotes: updates.dispatchNotes?.trim() || null,
    updatedAt: Date.now(),
  });
}
