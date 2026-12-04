export type Locale = 'en' | 'es';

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

export type Platform =
  | 'NINTENDO_SWITCH'
  | 'PS5'
  | 'XBOX'
  | 'RETRO_CLASSIC'
  | 'PC'
  | 'ACCESSORIES';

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

export type OrderStatus = 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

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
  unitPrice: number;
  totalAmount: number;
  status: OrderStatus;
  shippingAddress: ShippingAddress;
  trackingNumber?: string | null;
  carrier?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface MarketplaceFilters {
  search: string;
  platform: Platform | 'ALL';
  listingType: ListingType | 'ALL';
  condition: ItemCondition | 'ALL';
  minPrice: string;
  maxPrice: string;
  sortBy: 'newest' | 'price_asc' | 'price_desc' | 'ending_soon';
}

export const PLATFORMS: Platform[] = [
  'NINTENDO_SWITCH',
  'PS5',
  'XBOX',
  'RETRO_CLASSIC',
  'PC',
  'ACCESSORIES',
];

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
