import {
  ItemCondition,
  Locale,
  OrderStatus,
  Platform,
  RegionCode,
} from '@/types/marketplace';

export interface Dictionary {
  brand: {
    name: string;
    tagline: string;
  };
  nav: {
    marketplace: string;
    auctions: string;
    buyNow: string;
    account: string;
    admin: string;
    signIn: string;
    signOut: string;
    language: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    browseBuyNow: string;
    liveAuctions: string;
    demoBanner: string;
  };
  platforms: Record<string, string>;
  conditions: Record<ItemCondition | 'ALL', string>;
  regions: Record<RegionCode, string>;
  listingTypes: {
    ALL: string;
    BUY_NOW: string;
    AUCTION: string;
  };
  orderStatuses: Record<OrderStatus, string>;
  filters: {
    searchPlaceholder: string;
    platform: string;
    listingType: string;
    condition: string;
    priceRange: string;
    minPrice: string;
    maxPrice: string;
    sortBy: string;
    sortNewest: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    sortEndingSoon: string;
    reset: string;
    resultsCount: string;
    noResults: string;
    noResultsHint: string;
  };
  card: {
    currentBid: string;
    startingBid: string;
    buyNowPrice: string;
    bids: string;
    bid: string;
    inStock: string;
    outOfStock: string;
    endsIn: string;
    ended: string;
    startsIn: string;
    reserveMet: string;
    reserveNotMet: string;
    viewItem: string;
  };
  pdp: {
    backToMarketplace: string;
    specifications: string;
    platform: string;
    region: string;
    condition: string;
    includedAccessories: string;
    description: string;
    quantity: string;
    available: string;
    buyNowCta: string;
    soldOut: string;
    liveAuction: string;
    auctionEnded: string;
    auctionNotStarted: string;
    currentHighestBid: string;
    startingBidLabel: string;
    minNextBid: string;
    yourBidAmount: string;
    placeBidCta: string;
    placingBid: string;
    signInToBid: string;
    signInToBuy: string;
    antiSnipeNotice: string;
    antiSnipeTriggered: string;
    reserveMetBadge: string;
    reserveNotMetBadge: string;
    noReserveBadge: string;
    youAreWinning: string;
    bidHistory: string;
    noBidsYet: string;
    bidder: string;
    amount: string;
    time: string;
    extendedTag: string;
    bidSuccess: string;
    bidExtendedSuccess: string;
    checkoutTitle: string;
    shippingDetails: string;
    fullName: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    orderSummary: string;
    total: string;
    confirmPurchase: string;
    processingOrder: string;
    orderConfirmed: string;
    viewInAccount: string;
    cancel: string;
    clickToZoom: string;
    notFound: string;
  };
  auth: {
    welcomeBack: string;
    createAccount: string;
    subtitle: string;
    email: string;
    password: string;
    displayName: string;
    signInBtn: string;
    signUpBtn: string;
    orContinueWith: string;
    googleBtn: string;
    switchToSignUp: string;
    switchToSignIn: string;
    alreadySignedIn: string;
    goToMarketplace: string;
  };
  admin: {
    title: string;
    subtitle: string;
    accessDenied: string;
    accessDeniedHint: string;
    createListing: string;
    editListing: string;
    tabActive: string;
    tabLiveAuctions: string;
    tabEndedAuctions: string;
    tabOrders: string;
    statsActive: string;
    statsLiveAuctions: string;
    statsPendingShip: string;
    statsRevenue: string;
    formTitleEn: string;
    formTitleEs: string;
    formDescEn: string;
    formDescEs: string;
    formAccEn: string;
    formAccEs: string;
    formBilingualHint: string;
    formListingType: string;
    formDirectSale: string;
    formAuction: string;
    formPrice: string;
    formStock: string;
    formStartingBid: string;
    formMinIncrement: string;
    formReservePrice: string;
    formStartTime: string;
    formEndTime: string;
    formPhotos: string;
    formPhotosHint: string;
    formDropzone: string;
    formCompressing: string;
    formUploading: string;
    formSave: string;
    formSaving: string;
    formDeleteConfirm: string;
    markShipped: string;
    trackingNumber: string;
    carrier: string;
    saveShipment: string;
    noItems: string;
    actions: string;
    edit: string;
    delete: string;
    endAuctionNow: string;
    mobileScannerBtn: string;
  };
  mobileScanner: {
    title: string;
    subtitle: string;
    backToAdmin: string;
    step1Title: string;
    takePhoto: string;
    pickGallery: string;
    analyzeCta: string;
    analyzing: string;
    step2Title: string;
    searchPlaceholder: string;
    lookupPriceCta: string;
    lookingUpPrice: string;
    priceChartingTitle: string;
    looseLabel: string;
    cibLabel: string;
    newLabel: string;
    tapToApply: string;
    openOnPriceCharting: string;
    noPriceMatches: string;
    step3Title: string;
    publishCta: string;
    publishing: string;
    publishedSuccess: string;
    scanAnother: string;
    viewListing: string;
    geminiNotConfigured: string;
    photoRequired: string;
  };
  account: {
    title: string;
    subtitle: string;
    signInRequired: string;
    tabActiveBids: string;
    tabWonAuctions: string;
    tabOrders: string;
    statusWinning: string;
    statusOutbid: string;
    yourHighestBid: string;
    currentHighBid: string;
    bidAgain: string;
    completeCheckout: string;
    awaitingCheckout: string;
    checkoutCompleted: string;
    noActiveBids: string;
    noWonAuctions: string;
    noOrders: string;
    orderId: string;
    tracking: string;
    notShippedYet: string;
    qty: string;
  };
  errors: {
    generic: string;
    firebaseNotConfigured: string;
    bidTooLow: string;
    alreadyHighestBidder: string;
    auctionNotActive: string;
    insufficientStock: string;
    atLeastOneTitle: string;
  };
  footer: {
    rights: string;
    poweredBy: string;
  };
}

const en: Dictionary = {
  brand: {
    name: 'Maso games',
    tagline: 'Direct Sales & Real-Time Gaming Auctions',
  },
  nav: {
    marketplace: 'Marketplace',
    auctions: 'Live Auctions',
    buyNow: 'Buy It Now',
    account: 'My Account',
    admin: 'Admin',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    language: 'Language',
  },
  hero: {
    badge: 'Live Real-Time Bidding & Direct Store',
    title: 'Collect, Play, and Bid on Authentic Video Games',
    subtitle:
      'Shop curated modern releases, rare retro classics, and pro gaming gear. Buy instantly or compete in live anti-sniping auctions.',
    browseBuyNow: 'Shop Buy It Now',
    liveAuctions: 'Explore Live Auctions',
    demoBanner:
      'Preview Mode: Displaying sample bilingual listings. Configure your Firebase credentials in .env.local to enable live authentication, bidding, and admin inventory management.',
  },
  platforms: {
    ALL: 'All Platforms',
    NINTENDO_SWITCH: 'Nintendo Switch',
    PS5: 'PlayStation 5',
    XBOX: 'Xbox',
    RETRO_CLASSIC: 'Retro / Classic',
    PC: 'PC Gaming',
    ACCESSORIES: 'Accessories',
  },
  conditions: {
    ALL: 'All Conditions',
    NEW: 'New / Sealed',
    OPEN_BOX: 'Open Box',
    USED_LIKE_NEW: 'Used - Like New',
    USED_GOOD: 'Used - Good',
    RETRO_COLLECTOR: 'Retro / Collector',
  },
  regions: {
    REGION_FREE: 'Region Free',
    'NTSC-U': 'NTSC-U (Americas)',
    PAL: 'PAL (Europe / AU)',
    'NTSC-J': 'NTSC-J (Japan)',
  },
  listingTypes: {
    ALL: 'All Types',
    BUY_NOW: 'Buy It Now',
    AUCTION: 'Auction',
  },
  orderStatuses: {
    PENDING_PAYMENT: 'Pending Payment (MercadoPago)',
    PAID: 'Paid - Processing',
    PREPARING: 'Preparing Shipment',
    SHIPPED: 'Shipped',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
  },
  filters: {
    searchPlaceholder: 'Search games, consoles, accessories...',
    platform: 'Platform',
    listingType: 'Listing Type',
    condition: 'Condition',
    priceRange: 'Price Range ($)',
    minPrice: 'Min',
    maxPrice: 'Max',
    sortBy: 'Sort By',
    sortNewest: 'Newest Listed',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    sortEndingSoon: 'Auctions: Ending Soon',
    reset: 'Reset Filters',
    resultsCount: 'items found',
    noResults: 'No listings match your filters',
    noResultsHint: 'Try clearing some filters or searching for another platform.',
  },
  card: {
    currentBid: 'Current Bid',
    startingBid: 'Starting Bid',
    buyNowPrice: 'Buy It Now',
    bids: 'bids',
    bid: 'bid',
    inStock: 'in stock',
    outOfStock: 'Sold Out',
    endsIn: 'Ends in',
    ended: 'Auction Ended',
    startsIn: 'Starts in',
    reserveMet: 'Reserve Met',
    reserveNotMet: 'Reserve Not Met',
    viewItem: 'View Item',
  },
  pdp: {
    backToMarketplace: 'Back to Marketplace',
    specifications: 'Item Specifications',
    platform: 'Platform',
    region: 'Region',
    condition: 'Condition',
    includedAccessories: 'Included Accessories',
    description: 'Description',
    quantity: 'Quantity',
    available: 'available',
    buyNowCta: 'Buy It Now',
    soldOut: 'Sold Out',
    liveAuction: 'Live Auction',
    auctionEnded: 'Auction Ended',
    auctionNotStarted: 'Upcoming Auction',
    currentHighestBid: 'Current Highest Bid',
    startingBidLabel: 'Starting Bid',
    minNextBid: 'Minimum next bid',
    yourBidAmount: 'Your Bid ($ USD)',
    placeBidCta: 'Place Bid',
    placingBid: 'Placing Bid...',
    signInToBid: 'Sign in to place a bid',
    signInToBuy: 'Sign in to buy now',
    antiSnipeNotice:
      'Anti-Sniping Protection: Any valid bid placed in the final 2 minutes automatically extends the auction by 2 minutes.',
    antiSnipeTriggered: 'Extended (+2m)',
    reserveMetBadge: 'Reserve Met',
    reserveNotMetBadge: 'Reserve Not Met',
    noReserveBadge: 'No Reserve',
    youAreWinning: 'You are the current highest bidder!',
    bidHistory: 'Bid History',
    noBidsYet: 'No bids placed yet. Be the first to bid!',
    bidder: 'Bidder',
    amount: 'Amount',
    time: 'Time',
    extendedTag: '+2m Anti-Snipe',
    bidSuccess: 'Your bid has been placed!',
    bidExtendedSuccess: 'Bid placed! Auction extended by 2 minutes (Anti-Sniping).',
    checkoutTitle: 'Complete Your Purchase',
    shippingDetails: 'Shipping Address',
    fullName: 'Full Name',
    street: 'Street Address',
    city: 'City',
    state: 'State / Province',
    postalCode: 'Postal / ZIP Code',
    country: 'Country',
    orderSummary: 'Order Summary',
    total: 'Total',
    confirmPurchase: 'Confirm & Place Order',
    processingOrder: 'Processing Order...',
    orderConfirmed: 'Order confirmed! Your purchase has been recorded.',
    viewInAccount: 'View Order in My Account',
    cancel: 'Cancel',
    clickToZoom: 'Click image to zoom',
    notFound: 'Listing not found.',
  },
  auth: {
    welcomeBack: 'Welcome back to Maso games',
    createAccount: 'Create your Maso games account',
    subtitle: 'Bid on live gaming auctions and purchase curated titles securely.',
    email: 'Email Address',
    password: 'Password',
    displayName: 'Display Name',
    signInBtn: 'Sign In',
    signUpBtn: 'Create Account',
    orContinueWith: 'Or continue with',
    googleBtn: 'Continue with Google',
    switchToSignUp: "Don't have an account? Sign up",
    switchToSignIn: 'Already have an account? Sign in',
    alreadySignedIn: 'You are signed in as',
    goToMarketplace: 'Go to Marketplace',
  },
  admin: {
    title: 'Seller Admin Dashboard',
    subtitle: 'Manage inventory, live auctions, and customer shipments.',
    accessDenied: 'Admin Access Required',
    accessDeniedHint:
      'This route is restricted to accounts with the "admin" role in Firestore (users/{uid}.role = "admin").',
    createListing: 'New Listing',
    editListing: 'Edit Listing',
    tabActive: 'Active Listings',
    tabLiveAuctions: 'Live Auctions',
    tabEndedAuctions: 'Ended Auctions',
    tabOrders: 'Sold Orders',
    statsActive: 'Active Listings',
    statsLiveAuctions: 'Live Auctions',
    statsPendingShip: 'Pending Shipment',
    statsRevenue: 'Total Sales',
    formTitleEn: 'Title (English)',
    formTitleEs: 'Title (Spanish / Español)',
    formDescEn: 'Description (English)',
    formDescEs: 'Description (Spanish / Español)',
    formAccEn: 'Included Accessories (English)',
    formAccEs: 'Included Accessories (Spanish)',
    formBilingualHint:
      'Enter both English and Spanish. If one language is left blank, the storefront automatically falls back to the other.',
    formListingType: 'Listing Type',
    formDirectSale: 'Direct Sale (Buy It Now)',
    formAuction: 'Real-Time Auction',
    formPrice: 'Fixed Price ($ USD)',
    formStock: 'Stock Quantity',
    formStartingBid: 'Starting Bid ($ USD)',
    formMinIncrement: 'Minimum Bid Increment ($ USD)',
    formReservePrice: 'Reserve Price (Optional, $ USD)',
    formStartTime: 'Auction Start Date & Time',
    formEndTime: 'Auction End Date & Time',
    formPhotos: 'Product Photos (up to 8)',
    formPhotosHint:
      'Images are automatically compressed client-side (WebP/JPEG) before uploading to Google Cloud Storage.',
    formDropzone: 'Drag & drop photos here, or click to select',
    formCompressing: 'Compressing images...',
    formUploading: 'Uploading to Cloud Storage...',
    formSave: 'Save Listing',
    formSaving: 'Saving...',
    formDeleteConfirm: 'Are you sure you want to delete this listing?',
    markShipped: 'Mark Shipped',
    trackingNumber: 'Tracking Number',
    carrier: 'Carrier (e.g. USPS, UPS, DHL)',
    saveShipment: 'Save Shipment',
    noItems: 'No items in this section yet.',
    actions: 'Actions',
    edit: 'Edit',
    delete: 'Delete',
    endAuctionNow: 'End Now',
    mobileScannerBtn: 'Mobile Photo Lister',
  },
  mobileScanner: {
    title: 'Mobile Game Scanner & Lister',
    subtitle: 'Snap game photos, auto-generate EN/ES descriptions, and pull PriceCharting.com reference prices.',
    backToAdmin: 'Back to Admin Dashboard',
    step1Title: '1. Capture or Upload Game Photos',
    takePhoto: 'Take Photo',
    pickGallery: 'Choose Photos',
    analyzeCta: 'Identify Game & Get Price',
    analyzing: 'Analyzing photo & checking PriceCharting...',
    step2Title: '2. PriceCharting.com Reference Price',
    searchPlaceholder: 'Game title (e.g. Super Mario 64, Elden Ring PS5)',
    lookupPriceCta: 'Search Price',
    lookingUpPrice: 'Searching...',
    priceChartingTitle: 'PriceCharting Reference',
    looseLabel: 'Loose',
    cibLabel: 'Complete (CIB)',
    newLabel: 'New / Sealed',
    tapToApply: 'Tap a price to apply',
    openOnPriceCharting: 'Open on PriceCharting.com',
    noPriceMatches: 'No exact match found. Try a shorter title or open PriceCharting directly.',
    step3Title: '3. Review Details & Publish',
    publishCta: 'Publish Listing Now',
    publishing: 'Publishing...',
    publishedSuccess: 'Listing published to the store!',
    scanAnother: 'Scan Another Game',
    viewListing: 'View Live Listing',
    geminiNotConfigured: 'AI photo recognition requires GEMINI_API_KEY on the server. You can still type the game title below to pull PriceCharting.com prices right now!',
    photoRequired: 'Take or upload at least one photo first.',
  },
  account: {
    title: 'My Buyer Dashboard',
    subtitle: 'Track your live bids, complete won auctions, and view order shipping updates.',
    signInRequired: 'Please sign in to access your buyer dashboard.',
    tabActiveBids: 'Active Bids',
    tabWonAuctions: 'Won Auctions',
    tabOrders: 'Purchase History',
    statusWinning: 'Winning',
    statusOutbid: 'Outbid',
    yourHighestBid: 'Your Highest Bid',
    currentHighBid: 'Current High Bid',
    bidAgain: 'Place Higher Bid',
    completeCheckout: 'Complete Checkout',
    awaitingCheckout: 'Awaiting Checkout',
    checkoutCompleted: 'Paid',
    noActiveBids: 'You have no active bids right now.',
    noWonAuctions: 'No won auctions awaiting checkout.',
    noOrders: 'You have not placed any orders yet.',
    orderId: 'Order',
    tracking: 'Tracking',
    notShippedYet: 'Preparing for shipment',
    qty: 'Qty',
  },
  errors: {
    generic: 'Something went wrong. Please try again.',
    firebaseNotConfigured:
      'Firebase is not configured yet. Add your Firebase keys to .env.local to perform live transactions.',
    bidTooLow: 'Your bid must meet or exceed the minimum next bid.',
    alreadyHighestBidder: 'You are already the highest bidder on this auction.',
    auctionNotActive: 'This auction is not currently active.',
    insufficientStock: 'Requested quantity exceeds available stock.',
    atLeastOneTitle: 'Please enter a title in at least English or Spanish.',
  },
  footer: {
    rights: 'All rights reserved.',
    poweredBy: 'Serverless Architecture on Google Cloud Run, Firestore & Firebase',
  },
};

const es: Dictionary = {
  brand: {
    name: 'Maso games',
    tagline: 'Ventas Directas y Subastas de Videojuegos en Tiempo Real',
  },
  nav: {
    marketplace: 'Tienda',
    auctions: 'Subastas en Vivo',
    buyNow: 'Compra Directa',
    account: 'Mi Cuenta',
    admin: 'Admin',
    signIn: 'Iniciar Sesión',
    signOut: 'Cerrar Sesión',
    language: 'Idioma',
  },
  hero: {
    badge: 'Subastas en Tiempo Real y Tienda Directa',
    title: 'Colecciona, Juega y Puja por Videojuegos Auténticos',
    subtitle:
      'Explora lanzamientos modernos, clásicos retro de colección y accesorios gamer. Compra al instante o compite en subastas en vivo con protección anti-sniping.',
    browseBuyNow: 'Ver Compra Directa',
    liveAuctions: 'Explorar Subastas',
    demoBanner:
      'Modo Vista Previa: Mostrando anuncios bilingües de ejemplo. Configura tus credenciales de Firebase en .env.local para habilitar autenticación, pujas en vivo y gestión de inventario.',
  },
  platforms: {
    ALL: 'Todas las Plataformas',
    NINTENDO_SWITCH: 'Nintendo Switch',
    PS5: 'PlayStation 5',
    XBOX: 'Xbox',
    RETRO_CLASSIC: 'Retro / Clásico',
    PC: 'PC Gaming',
    ACCESSORIES: 'Accesorios',
  },
  conditions: {
    ALL: 'Todas las Condiciones',
    NEW: 'Nuevo / Sellado',
    OPEN_BOX: 'Caja Abierta',
    USED_LIKE_NEW: 'Usado - Como Nuevo',
    USED_GOOD: 'Usado - Buen Estado',
    RETRO_COLLECTOR: 'Retro / Colección',
  },
  regions: {
    REGION_FREE: 'Región Libre',
    'NTSC-U': 'NTSC-U (América)',
    PAL: 'PAL (Europa / AU)',
    'NTSC-J': 'NTSC-J (Japón)',
  },
  listingTypes: {
    ALL: 'Todos los Tipos',
    BUY_NOW: 'Compra Directa',
    AUCTION: 'Subasta',
  },
  orderStatuses: {
    PENDING_PAYMENT: 'Pendiente de Pago (MercadoPago)',
    PAID: 'Pagado - Por Preparar',
    PREPARING: 'Preparando Despacho',
    SHIPPED: 'Enviado',
    DELIVERED: 'Entregado',
    CANCELLED: 'Cancelado',
  },
  filters: {
    searchPlaceholder: 'Buscar juegos, consolas, accesorios...',
    platform: 'Plataforma',
    listingType: 'Tipo de Anuncio',
    condition: 'Condición',
    priceRange: 'Rango de Precio ($)',
    minPrice: 'Mín',
    maxPrice: 'Máx',
    sortBy: 'Ordenar Por',
    sortNewest: 'Más Recientes',
    sortPriceAsc: 'Precio: Menor a Mayor',
    sortPriceDesc: 'Precio: Mayor a Menor',
    sortEndingSoon: 'Subastas: Terminan Pronto',
    reset: 'Limpiar Filtros',
    resultsCount: 'artículos encontrados',
    noResults: 'Ningún anuncio coincide con tus filtros',
    noResultsHint: 'Intenta limpiar algunos filtros o buscar en otra plataforma.',
  },
  card: {
    currentBid: 'Puja Actual',
    startingBid: 'Puja Inicial',
    buyNowPrice: 'Compra Directa',
    bids: 'pujas',
    bid: 'puja',
    inStock: 'disponibles',
    outOfStock: 'Agotado',
    endsIn: 'Termina en',
    ended: 'Subasta Finalizada',
    startsIn: 'Comienza en',
    reserveMet: 'Reserva Alcanzada',
    reserveNotMet: 'Reserva No Alcanzada',
    viewItem: 'Ver Artículo',
  },
  pdp: {
    backToMarketplace: 'Volver a la Tienda',
    specifications: 'Especificaciones del Artículo',
    platform: 'Plataforma',
    region: 'Región',
    condition: 'Condición',
    includedAccessories: 'Accesorios Incluidos',
    description: 'Descripción',
    quantity: 'Cantidad',
    available: 'disponibles',
    buyNowCta: 'Comprar Ahora',
    soldOut: 'Agotado',
    liveAuction: 'Subasta en Vivo',
    auctionEnded: 'Subasta Finalizada',
    auctionNotStarted: 'Próxima Subasta',
    currentHighestBid: 'Puja Más Alta Actual',
    startingBidLabel: 'Puja Inicial',
    minNextBid: 'Puja mínima siguiente',
    yourBidAmount: 'Tu Puja ($ CLP)',
    placeBidCta: 'Realizar Puja',
    placingBid: 'Enviando Puja...',
    signInToBid: 'Inicia sesión para pujar',
    signInToBuy: 'Inicia sesión para comprar',
    antiSnipeNotice:
      'Protección Anti-Sniping: Cualquier puja válida en los últimos 2 minutos extiende automáticamente la subasta por 2 minutos.',
    antiSnipeTriggered: 'Extendida (+2m)',
    reserveMetBadge: 'Reserva Alcanzada',
    reserveNotMetBadge: 'Reserva No Alcanzada',
    noReserveBadge: 'Sin Reserva',
    youAreWinning: '¡Eres el mejor postor actual!',
    bidHistory: 'Historial de Pujas',
    noBidsYet: 'Aún no hay pujas. ¡Sé el primero en pujar!',
    bidder: 'Postor',
    amount: 'Monto',
    time: 'Hora',
    extendedTag: '+2m Anti-Snipe',
    bidSuccess: '¡Tu puja ha sido registrada!',
    bidExtendedSuccess: '¡Puja registrada! Subasta extendida 2 minutos (Anti-Sniping).',
    checkoutTitle: 'Completa tu Compra',
    shippingDetails: 'Dirección de Envío',
    fullName: 'Nombre Completo',
    street: 'Calle y Número',
    city: 'Ciudad',
    state: 'Estado / Provincia',
    postalCode: 'Código Postal',
    country: 'País',
    orderSummary: 'Resumen del Pedido',
    total: 'Total',
    confirmPurchase: 'Confirmar y Realizar Pedido',
    processingOrder: 'Procesando Pedido...',
    orderConfirmed: '¡Pedido confirmado! Tu compra ha sido registrada.',
    viewInAccount: 'Ver Pedido en Mi Cuenta',
    cancel: 'Cancelar',
    clickToZoom: 'Haz clic en la imagen para ampliar',
    notFound: 'Anuncio no encontrado.',
  },
  auth: {
    welcomeBack: 'Bienvenido de nuevo a Maso games',
    createAccount: 'Crea tu cuenta en Maso games',
    subtitle: 'Puja en subastas de videojuegos en vivo y compra títulos seleccionados.',
    email: 'Correo Electrónico',
    password: 'Contraseña',
    displayName: 'Nombre de Usuario',
    signInBtn: 'Iniciar Sesión',
    signUpBtn: 'Crear Cuenta',
    orContinueWith: 'O continúa con',
    googleBtn: 'Continuar con Google',
    switchToSignUp: '¿No tienes cuenta? Regístrate',
    switchToSignIn: '¿Ya tienes cuenta? Inicia sesión',
    alreadySignedIn: 'Has iniciado sesión como',
    goToMarketplace: 'Ir a la Tienda',
  },
  admin: {
    title: 'Panel de Administración',
    subtitle: 'Gestiona tu inventario, subastas en vivo y envíos de pedidos.',
    accessDenied: 'Acceso Restringido a Administradores',
    accessDeniedHint:
      'Esta ruta está reservada para cuentas con el rol "admin" en Firestore (users/{uid}.role = "admin").',
    createListing: 'Nuevo Anuncio',
    editListing: 'Editar Anuncio',
    tabActive: 'Anuncios Activos',
    tabLiveAuctions: 'Subastas en Vivo',
    tabEndedAuctions: 'Subastas Finalizadas',
    tabOrders: 'Pedidos Vendidos',
    statsActive: 'Anuncios Activos',
    statsLiveAuctions: 'Subastas en Vivo',
    statsPendingShip: 'Pendientes de Envío',
    statsRevenue: 'Ventas Totales',
    formTitleEn: 'Título (Inglés / English)',
    formTitleEs: 'Título (Español)',
    formDescEn: 'Descripción (Inglés / English)',
    formDescEs: 'Descripción (Español)',
    formAccEn: 'Accesorios Incluidos (Inglés)',
    formAccEs: 'Accesorios Incluidos (Español)',
    formBilingualHint:
      'Ingresa ambos idiomas. Si dejas un idioma vacío, la tienda mostrará automáticamente el otro como respaldo.',
    formListingType: 'Tipo de Anuncio',
    formDirectSale: 'Venta Directa (Compra Ahora)',
    formAuction: 'Subasta en Tiempo Real',
    formPrice: 'Precio Fijo ($ CLP)',
    formStock: 'Cantidad en Stock',
    formStartingBid: 'Puja Inicial ($ CLP)',
    formMinIncrement: 'Incremento Mínimo ($ CLP)',
    formReservePrice: 'Precio de Reserva (Opcional, $ CLP)',
    formStartTime: 'Fecha y Hora de Inicio',
    formEndTime: 'Fecha y Hora de Fin',
    formPhotos: 'Fotos del Producto (hasta 8)',
    formPhotosHint:
      'Las imágenes se comprimen automáticamente en el navegador (WebP/JPEG) antes de subirlas a Google Cloud Storage.',
    formDropzone: 'Arrastra y suelta fotos aquí, o haz clic para seleccionar',
    formCompressing: 'Comprimiendo imágenes...',
    formUploading: 'Subiendo a Cloud Storage...',
    formSave: 'Guardar Anuncio',
    formSaving: 'Guardando...',
    formDeleteConfirm: '¿Estás seguro de que deseas eliminar este anuncio?',
    markShipped: 'Marcar Enviado',
    trackingNumber: 'Número de Rastreo',
    carrier: 'Paquetería (ej. DHL, FedEx, Estafeta)',
    saveShipment: 'Guardar Envío',
    noItems: 'No hay elementos en esta sección todavía.',
    actions: 'Acciones',
    edit: 'Editar',
    delete: 'Eliminar',
    endAuctionNow: 'Finalizar Ahora',
    mobileScannerBtn: 'Escáner Móvil',
  },
  mobileScanner: {
    title: 'Escáner Móvil de Juegos',
    subtitle: 'Toma fotos del juego, genera descripciones EN/ES y obtén el precio de referencia de PriceCharting.com.',
    backToAdmin: 'Volver al Panel Admin',
    step1Title: '1. Toma o Sube Fotos del Juego',
    takePhoto: 'Tomar Foto',
    pickGallery: 'Elegir Fotos',
    analyzeCta: 'Identificar Juego y Precio',
    analyzing: 'Analizando foto y buscando en PriceCharting...',
    step2Title: '2. Precio de Referencia (PriceCharting.com)',
    searchPlaceholder: 'Título del juego (ej. Super Mario 64, Elden Ring PS5)',
    lookupPriceCta: 'Buscar Precio',
    lookingUpPrice: 'Buscando...',
    priceChartingTitle: 'Referencia PriceCharting',
    looseLabel: 'Suelto (Loose)',
    cibLabel: 'Completo (CIB)',
    newLabel: 'Nuevo / Sellado',
    tapToApply: 'Toca un precio para aplicarlo',
    openOnPriceCharting: 'Abrir en PriceCharting.com',
    noPriceMatches: 'No se encontró coincidencia exacta. Prueba un título más corto o abre PriceCharting.',
    step3Title: '3. Revisa Detalles y Publica',
    publishCta: 'Publicar Anuncio Ahora',
    publishing: 'Publicando...',
    publishedSuccess: '¡Anuncio publicado en la tienda!',
    scanAnother: 'Escanear Otro Juego',
    viewListing: 'Ver Anuncio en Vivo',
    geminiNotConfigured: 'El reconocimiento por foto requiere GEMINI_API_KEY en el servidor. ¡Igual puedes escribir el nombre del juego abajo para obtener precios de PriceCharting.com ahora mismo!',
    photoRequired: 'Toma o sube al menos una foto primero.',
  },
  account: {
    title: 'Mi Panel de Comprador',
    subtitle: 'Sigue tus pujas activas, completa subastas ganadas y revisa el envío de tus compras.',
    signInRequired: 'Por favor inicia sesión para acceder a tu panel de comprador.',
    tabActiveBids: 'Pujas Activas',
    tabWonAuctions: 'Subastas Ganadas',
    tabOrders: 'Historial de Compras',
    statusWinning: 'Ganando',
    statusOutbid: 'Superado',
    yourHighestBid: 'Tu Puja Más Alta',
    currentHighBid: 'Puja Más Alta Actual',
    bidAgain: 'Pujar Más Alto',
    completeCheckout: 'Completar Pago',
    awaitingCheckout: 'Pendiente de Pago',
    checkoutCompleted: 'Pagado',
    noActiveBids: 'No tienes pujas activas en este momento.',
    noWonAuctions: 'No tienes subastas ganadas pendientes de pago.',
    noOrders: 'Aún no has realizado ningún pedido.',
    orderId: 'Pedido',
    tracking: 'Rastreo',
    notShippedYet: 'Preparando envío',
    qty: 'Cant.',
  },
  errors: {
    generic: 'Ocurrió un error. Por favor intenta de nuevo.',
    firebaseNotConfigured:
      'Firebase aún no está configurado. Agrega tus claves en .env.local para realizar transacciones en vivo.',
    bidTooLow: 'Tu puja debe ser igual o mayor a la puja mínima siguiente.',
    alreadyHighestBidder: 'Ya eres el mejor postor en esta subasta.',
    auctionNotActive: 'Esta subasta no está activa en este momento.',
    insufficientStock: 'La cantidad solicitada supera el stock disponible.',
    atLeastOneTitle: 'Por favor ingresa un título en al menos inglés o español.',
  },
  footer: {
    rights: 'Todos los derechos reservados.',
    poweredBy: 'Arquitectura Serverless en Google Cloud Run, Firestore y Firebase',
  },
};

const dictionaries: Record<Locale, Dictionary> = { en, es };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries.en;
}
