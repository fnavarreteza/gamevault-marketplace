import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import { UserProfile, UserRole } from '@/types/marketplace';

export function subscribeToAllUsers(
  callback: (users: UserProfile[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }

  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list: UserProfile[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<UserProfile, 'uid'>),
        uid: d.id,
      }));
      callback(list);
    },
    (err) => {
      console.error('Error subscribing to users:', err);
      callback([]);
    }
  );
}

export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await updateDoc(doc(db, 'users', uid), { role });
}

export async function promoteUserByEmail(email: string): Promise<string> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  const cleanEmail = email.trim().toLowerCase();
  const q = query(collection(db, 'users'), where('email', '==', cleanEmail));
  const snap = await getDocs(q);

  if (snap.empty) {
    // Also try exact case if stored with mixed casing
    const exactQ = query(collection(db, 'users'), where('email', '==', email.trim()));
    const exactSnap = await getDocs(exactQ);
    if (exactSnap.empty) {
      throw new Error('USER_NOT_FOUND');
    }
    const target = exactSnap.docs[0];
    await updateDoc(target.ref, { role: 'admin' });
    return target.id;
  }

  const target = snap.docs[0];
  await updateDoc(target.ref, { role: 'admin' });
  return target.id;
}
