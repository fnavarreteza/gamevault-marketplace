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
  DEFAULT_LOGISTICS_SETTINGS,
  DEFAULT_MERCADOPAGO_SETTINGS,
  DEFAULT_STORE_SETTINGS,
  DEFAULT_STORES,
  LogisticsSettings,
  MercadoPagoSettings,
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

function toCleanSlug(raw: string, separator: '-' | '_', upper = false): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const cased = upper ? normalized.toUpperCase() : normalized.toLowerCase();
  const regex = upper ? /[^A-Z0-9]+/g : /[^a-z0-9]+/g;
  const trimEdge = upper ? /^_+|_+$/g : /^-+|-+$/g;
  return cased.replace(regex, separator).replace(trimEdge, '');
}

export async function saveCategory(category: Category): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  const cleanId = toCleanSlug(category.id || category.name.es || category.name.en, '_', true);
  if (!cleanId) throw new Error('INVALID_CATEGORY_ID');

  await setDoc(
    doc(db, 'categories', cleanId),
    {
      name: {
        en: category.name.en.trim(),
        es: category.name.es.trim(),
      },
      order: Number(category.order) || 1,
      active: Boolean(category.active),
    },
    { merge: true }
  );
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
  const cleanId = toCleanSlug(store.id || store.name, '-', false) || `tienda-${Date.now()}`;

  await setDoc(
    doc(db, 'stores', cleanId),
    {
      name: store.name.trim(),
      location: (store.location || '').trim(),
      description: (store.description || '').trim(),
      active: Boolean(store.active),
      createdAt: store.createdAt ?? Date.now(),
    },
    { merge: true }
  );
}

export async function deleteStore(storeId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await deleteDoc(doc(db, 'stores', storeId));
}

export function subscribeToMercadoPagoSettings(
  callback: (settings: MercadoPagoSettings) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(DEFAULT_MERCADOPAGO_SETTINGS);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'settings', 'payments'),
    (snap) => {
      if (!snap.exists()) {
        callback(DEFAULT_MERCADOPAGO_SETTINGS);
        return;
      }
      const data = snap.data() as Partial<MercadoPagoSettings>;
      callback({
        ...DEFAULT_MERCADOPAGO_SETTINGS,
        ...data,
        mode: data.mode === 'production' ? 'production' : 'sandbox',
        maxInstallments: Number(data.maxInstallments) || 6,
      });
    },
    () => callback(DEFAULT_MERCADOPAGO_SETTINGS)
  );
}

export async function updateMercadoPagoSettings(
  settings: MercadoPagoSettings
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await setDoc(
    doc(db, 'settings', 'payments'),
    {
      enabled: Boolean(settings.enabled),
      mode: settings.mode === 'production' ? 'production' : 'sandbox',
      publicKey: (settings.publicKey || '').trim(),
      statementDescriptor: (settings.statementDescriptor || 'MASO GAMES').trim().slice(0, 22),
      maxInstallments: Math.max(1, Math.min(24, Math.floor(Number(settings.maxInstallments) || 6))),
      binaryMode: Boolean(settings.binaryMode),
      excludeCashPayments: Boolean(settings.excludeCashPayments),
    },
    { merge: true }
  );
}

export function subscribeToLogisticsSettings(
  callback: (settings: LogisticsSettings) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(DEFAULT_LOGISTICS_SETTINGS);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'settings', 'logistics'),
    (snap) => {
      if (!snap.exists()) {
        callback(DEFAULT_LOGISTICS_SETTINGS);
        return;
      }
      const data = snap.data() as Partial<LogisticsSettings>;
      callback({
        ...DEFAULT_LOGISTICS_SETTINGS,
        ...data,
        methods:
          Array.isArray(data.methods) && data.methods.length > 0
            ? data.methods
            : DEFAULT_LOGISTICS_SETTINGS.methods,
        couriers:
          Array.isArray(data.couriers) && data.couriers.length > 0
            ? data.couriers
            : DEFAULT_LOGISTICS_SETTINGS.couriers,
        notificationEmails: Array.isArray(data.notificationEmails)
          ? data.notificationEmails
          : [],
      });
    },
    () => callback(DEFAULT_LOGISTICS_SETTINGS)
  );
}

export async function updateLogisticsSettings(
  settings: LogisticsSettings
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  await setDoc(
    doc(db, 'settings', 'logistics'),
    {
      freeShippingEnabled: Boolean(settings.freeShippingEnabled),
      freeShippingThresholdClp: Math.max(0, Math.round(Number(settings.freeShippingThresholdClp) || 0)),
      pickupAddress: (settings.pickupAddress || '').trim(),
      couriers: settings.couriers.map((c) => c.trim()).filter(Boolean),
      notificationEmails: (settings.notificationEmails ?? [])
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
      methods: settings.methods.map((m) => ({
        id: m.id,
        name: m.name.trim(),
        description: (m.description || '').trim(),
        costClp: Math.max(0, Math.round(Number(m.costClp) || 0)),
        estimatedDays: (m.estimatedDays || '').trim(),
        isPickup: Boolean(m.isPickup),
        active: Boolean(m.active),
      })),
    },
    { merge: true }
  );
}
