export type Locale = 'en' | 'es';

export type CurrencyCode = 'USD' | 'CLP';
export type ThemeMode = 'dark' | 'light';

export interface Category {
  id: string; // e.g. "NINTENDO_SWITCH" or custom slug like "SEGA_GENESIS"
  name: LocalizedText;
  order: number;
  active: boolean;
}

export interface Store {
  id: string; // e.g. "maso-games-central"
  name: string;
  description?: string;
  location?: string;
  active: boolean;
  createdAt: number;
}

export interface StoreSettings {
  defaultCurrency: CurrencyCode;
  usdToClpRate: number; // e.g. 950 CLP per 1 USD
  defaultTheme?: ThemeMode;
}

export type UserRole = 'admin' | 'buyer';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  role: UserRole;
  createdAt: number; // epoch ms
}

export interface LocalizedText {
  en: string;
  es: string;
}

// Built-in default platform/category IDs (admins can also create custom categories in Firestore)
export type Platform = string;

export type ItemCondition =
  | 'NEW'
  | 'OPEN_BOX'
  | 'USED_LIKE_NEW'
  | 'USED_GOOD'
  | 'RETRO_COLLECTOR';

export type ListingType = 'BUY_NOW' | 'AUCTION';

export type ListingStatus = 'ACTIVE' | 'SOLD' | 'ENDED' | 'DRAFT';

export type RegionCode = 'NTSC-U' | 'PAL' | 'NTSC-J' | 'REGION_FREE';

export interface Listing {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  platform: Platform;
  region: RegionCode;
  condition: ItemCondition;
  includedAccessories: LocalizedText;
  images: string[];
  listingType: ListingType;
  status: ListingStatus;
  sellerId: string;
  storeId?: string;
  storeName?: string;

  // Direct Sale (BUY_NOW) fields
  price?: number;
  stock?: number;

  // Auction (AUCTION) fields
  startingBid?: number;
  currentBid?: number;
  minBidIncrement?: number;
  reservePrice?: number | null;
  reserveMet?: boolean;
  bidCount?: number;
  highestBidderId?: string | null;
  highestBidderName?: string | null; // anonymized display name
  auctionStartTime?: number; // epoch ms
  auctionEndTime?: number; // epoch ms
  extensionCount?: number;
  auctionOrderCreated?: boolean;

  createdAt: number; // epoch ms
  updatedAt: number; // epoch ms
}

export interface Bid {
  id: string;
  listingId: string;
  bidderId: string;
  bidderUsername: string; // anonymized e.g. "p***92"
  amount: number;
  createdAt: number; // epoch ms
  triggeredAntiSnipe: boolean;
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface Order {
  id: string;
  listingId: string;
  listingTitle: LocalizedText;
  listingImage: string;
  buyerId: string;
  buyerEmail: string;
  buyerName: string;
  orderType: 'BUY_NOW' | 'AUCTION_WIN';
  quantity: number;
  unitPrice: number; // CLP
  totalAmount: number; // CLP
  status: OrderStatus;
  paymentProvider?: 'MERCADOPAGO';
  mpPreferenceId?: string | null;
  mpPaymentId?: string | null;
  shippingAddress: ShippingAddress;
  trackingNumber?: string | null;
  carrier?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface MarketplaceFilters {
  search: string;
  storeId: string | 'ALL';
  platform: Platform | 'ALL';
  listingType: ListingType | 'ALL';
  condition: ItemCondition | 'ALL';
  minPrice: string;
  maxPrice: string;
  sortBy: 'newest' | 'price_asc' | 'price_desc' | 'ending_soon';
}

export const PLATFORMS: string[] = [
  'NINTENDO_SWITCH',
  'PS5',
  'XBOX',
  'RETRO_CLASSIC',
  'PC',
  'ACCESSORIES',
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'NINTENDO_SWITCH', name: { en: 'Nintendo Switch', es: 'Nintendo Switch' }, order: 1, active: true },
  { id: 'PS5', name: { en: 'PlayStation 5', es: 'PlayStation 5' }, order: 2, active: true },
  { id: 'XBOX', name: { en: 'Xbox', es: 'Xbox' }, order: 3, active: true },
  { id: 'RETRO_CLASSIC', name: { en: 'Retro / Classic', es: 'Retro / Clásico' }, order: 4, active: true },
  { id: 'PC', name: { en: 'PC Gaming', es: 'PC Gaming' }, order: 5, active: true },
  { id: 'ACCESSORIES', name: { en: 'Accessories', es: 'Accesorios' }, order: 6, active: true },
];

export const DEFAULT_STORES: Store[] = [
  {
    id: 'maso-games-central',
    name: 'Maso games Central',
    location: 'Santiago, Chile',
    description: 'Tienda principal oficial de Maso games',
    active: true,
    createdAt: 0,
  },
];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  defaultCurrency: 'CLP',
  usdToClpRate: 950,
  defaultTheme: 'dark',
};

export const CONDITIONS: ItemCondition[] = [
  'NEW',
  'OPEN_BOX',
  'USED_LIKE_NEW',
  'USED_GOOD',
  'RETRO_COLLECTOR',
];

export const REGIONS: RegionCode[] = [
  'REGION_FREE',
  'NTSC-U',
  'PAL',
  'NTSC-J',
];
