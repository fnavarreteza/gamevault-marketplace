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
    formTitleEs: string;
    formDescEs: string;
    formAccEs: string;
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

const es: Dictionary = {
  brand: {
    name: 'Maso Games',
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
      'Modo Vista Previa: Mostrando anuncios de ejemplo en Español. Configura tus credenciales de Firebase en .env.local para habilitar autenticación, pujas en vivo y gestión de inventario.',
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
    welcomeBack: 'Bienvenido de nuevo a Maso Games',
    createAccount: 'Crea tu cuenta en Maso Games',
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
    formTitleEs: 'Título (Español)',
    formDescEs: 'Descripción (Español)',
    formAccEs: 'Accesorios Incluidos (Español)',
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
    atLeastOneTitle: 'Por favor ingresa un título para el anuncio.',
  },
  footer: {
    rights: 'Todos los derechos reservados.',
    poweredBy: 'Arquitectura Serverless en Google Cloud Run, Firestore y Firebase',
  },
};

export function getDictionary(_locale: Locale = 'es'): Dictionary {
  return es;
}