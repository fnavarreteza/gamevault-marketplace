import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import {
  Category,
  DEFAULT_CATEGORIES,
  DEFAULT_STORE_SETTINGS,
  DEFAULT_STORES,
  Store,
  StoreSettings,
} from '@/types/marketplace';

export function subscribeToCategories(
  callback: (categories: Category[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(DEFAULT_CATEGORIES);
    return () => {};
  }

  const q = query(collection(db, 'categories'), orderBy('order', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        callback(DEFAULT_CATEGORIES);
        return;
      }
      const list: Category[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Category, 'id'>),
        id: d.id,
      }));
      callback(list);
    },
    (err) => {
      console.error('Error subscribing to categories:', err);
      callback(DEFAULT_CATEGORIES);
    }
  );
}

export async function saveCategory(category: Category): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  const cleanId = category.id
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleanId) throw new Error('INVALID_CATEGORY_ID');

  await setDoc(doc(db, 'categories', cleanId), {
    name: {
      en: category.name.en.trim(),
      es: category.name.es.trim(),
    },
    order: Number(category.order) || 1,
    active: Boolean(category.active),
  });
}

export async function deleteCategory(categoryId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await deleteDoc(doc(db, 'categories', categoryId));
}

export async function seedDefaultCategoriesIfEmpty(): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  for (const cat of DEFAULT_CATEGORIES) {
    await saveCategory(cat);
  }
}

export function subscribeToStoreSettings(
  callback: (settings: StoreSettings) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(DEFAULT_STORE_SETTINGS);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snap) => {
      if (!snap.exists()) {
        callback(DEFAULT_STORE_SETTINGS);
        return;
      }
      const data = snap.data() as Partial<StoreSettings>;
      callback({
        defaultCurrency: data.defaultCurrency === 'USD' ? 'USD' : 'CLP',
        usdToClpRate:
          typeof data.usdToClpRate === 'number' && data.usdToClpRate > 0
            ? data.usdToClpRate
            : DEFAULT_STORE_SETTINGS.usdToClpRate,
        defaultTheme: data.defaultTheme === 'light' ? 'light' : 'dark',
      });
    },
    () => callback(DEFAULT_STORE_SETTINGS)
  );
}

export async function updateStoreSettings(settings: StoreSettings): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await setDoc(doc(db, 'settings', 'store'), {
    defaultCurrency: settings.defaultCurrency,
    usdToClpRate: Math.max(1, Number(settings.usdToClpRate) || 950),
    defaultTheme: settings.defaultTheme === 'light' ? 'light' : 'dark',
  });
}

export function subscribeToStores(
  callback: (stores: Store[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(DEFAULT_STORES);
    return () => {};
  }

  const q = query(collection(db, 'stores'), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        callback(DEFAULT_STORES);
        return;
      }
      const list: Store[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Store, 'id'>),
        id: d.id,
      }));
      callback(list);
    },
    (err) => {
      console.error('Error subscribing to stores:', err);
      callback(DEFAULT_STORES);
    }
  );
}

export async function saveStore(store: Omit<Store, 'createdAt'> & { createdAt?: number }): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  const cleanId = store.id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleanId) throw new Error('INVALID_STORE_ID');

  await setDoc(doc(db, 'stores', cleanId), {
    name: store.name.trim(),
    location: (store.location || '').trim(),
    description: (store.description || '').trim(),
    active: Boolean(store.active),
    createdAt: store.createdAt ?? Date.now(),
  });
}

export async function deleteStore(storeId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await deleteDoc(doc(db, 'stores', storeId));
}
