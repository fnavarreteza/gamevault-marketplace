import { Bid, Listing } from '@/types/marketplace';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * Generates 6 sample video game & accessory listings in Spanish (native CLP):
 * - 3 Direct Sales (BUY_NOW)
 * - 3 Live Auctions (AUCTION)
 * Used by scripts/seed.ts AND as a preview fallback when Firebase env vars are not yet set.
 */
export function buildSampleListings(
  sellerId: string = 'admin-seed',
  now: number = Date.now()
): Listing[] {
  return [
    // 1. BUY_NOW — Nintendo Switch OLED Bundle
    {
      id: 'switch-oled-zelda-edition',
      title: {
        en: 'Nintendo Switch Modelo OLED – Edición Tears of the Kingdom (Completa)',
        es: 'Nintendo Switch Modelo OLED – Edición Tears of the Kingdom (Completa)',
      },
      description: {
        en: 'Nintendo Switch OLED edición especial en estado impecable con Joy-Con dorados de la Trifuerza y base decorada de Hyrule. Uso adulto, protector de pantalla desde el primer día. Probada y restablecida de fábrica.',
        es: 'Nintendo Switch OLED edición especial en estado impecable con Joy-Con dorados de la Trifuerza y base decorada de Hyrule. Uso adulto, protector de pantalla desde el primer día. Probada y restablecida de fábrica.',
      },
      platform: 'NINTENDO_SWITCH',
      region: 'REGION_FREE',
      condition: 'OPEN_BOX',
      includedAccessories: {
        en: 'Caja original, Base OLED Hyrule, Joy-Con dorados izquierdo/derecho, Grip, cable HDMI, adaptador de corriente',
        es: 'Caja original, Base OLED Hyrule, Joy-Con dorados izquierdo/derecho, Grip, cable HDMI, adaptador de corriente',
      },
      images: [
        'https://images.unsplash.com/photo-1578303512597-81e6cc155b3e?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?auto=format&fit=crop&w=1200&q=80',
      ],
      listingType: 'BUY_NOW',
      status: 'ACTIVE',
      sellerId,
      price: 319990,
      stock: 3,
      createdAt: now - 3 * DAY,
      updatedAt: now - 3 * DAY,
    },

    // 2. BUY_NOW — PS5 DualSense Edge Pro Controller
    {
      id: 'ps5-dualsense-edge-controller',
      title: {
        en: 'Control Inalámbrico Pro PlayStation 5 DualSense Edge – Sellado de Fábrica',
        es: 'Control Inalámbrico Pro PlayStation 5 DualSense Edge – Sellado de Fábrica',
      },
      description: {
        en: 'Control inalámbrico Sony DualSense Edge totalmente nuevo y sellado de fábrica para PS5 y PC. Incluye botones traseros configurables, bloqueo de gatillos, módulos de joystick intercambiables y cable USB-C trenzado.',
        es: 'Control inalámbrico Sony DualSense Edge totalmente nuevo y sellado de fábrica para PS5 y PC. Incluye botones traseros configurables, bloqueo de gatillos, módulos de joystick intercambiables y cable USB-C trenzado.',
      },
      platform: 'PS5',
      region: 'REGION_FREE',
      condition: 'NEW',
      includedAccessories: {
        en: 'Estuche rígido, 6 tapas de joystick, 4 paletas traseras, cable USB-C trenzado con seguro',
        es: 'Estuche rígido, 6 tapas de joystick, 4 paletas traseras, cable USB-C trenzado con seguro',
      },
      images: [
        'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1592840496694-26d035b52b48?auto=format&fit=crop&w=1200&q=80',
      ],
      listingType: 'BUY_NOW',
      status: 'ACTIVE',
      sellerId,
      price: 174990,
      stock: 5,
      createdAt: now - 2 * DAY,
      updatedAt: now - 2 * DAY,
    },

    // 3. BUY_NOW — Mechanical RGB Gaming Keyboard & Mouse Bundle (Accessories / PC)
    {
      id: 'pro-wireless-esports-headset',
      title: {
        en: 'Audífonos Gamer Inalámbricos Pro de Baja Latencia + Base Magnética',
        es: 'Audífonos Gamer Inalámbricos Pro de Baja Latencia + Base Magnética',
      },
      description: {
        en: 'Audífonos gamer inalámbricos 2.4GHz sin pérdida de nivel torneo, compatibles con PC, PS5 y Nintendo Switch. Almohadillas de espuma viscoelástica, micrófono desmontable y 40 horas de batería.',
        es: 'Audífonos gamer inalámbricos 2.4GHz sin pérdida de nivel torneo, compatibles con PC, PS5 y Nintendo Switch. Almohadillas de espuma viscoelástica, micrófono desmontable y 40 horas de batería.',
      },
      platform: 'ACCESSORIES',
      region: 'REGION_FREE',
      condition: 'USED_LIKE_NEW',
      includedAccessories: {
        en: 'Dongle USB-C 2.4GHz, base de carga magnética, micrófono desmontable, cable de audio 3.5mm',
        es: 'Dongle USB-C 2.4GHz, base de carga magnética, micrófono desmontable, cable de audio 3.5mm',
      },
      images: [
        'https://images.unsplash.com/photo-1599669454699-248893623440?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
      ],
      listingType: 'BUY_NOW',
      status: 'ACTIVE',
      sellerId,
      price: 109990,
      stock: 4,
      createdAt: now - 1 * DAY,
      updatedAt: now - 1 * DAY,
    },

    // 4. AUCTION — Chrono Trigger SNES CIB (Retro Collector)
    {
      id: 'auction-chrono-trigger-snes-cib',
      title: {
        en: 'Chrono Trigger (SNES, 1995) – Completo en Caja con Mapas y Manual',
        es: 'Chrono Trigger (SNES, 1995) – Completo en Caja con Mapas y Manual',
      },
      description: {
        en: 'Edición auténtica norteamericana de 1995 de Chrono Trigger para Super Nintendo. Placa PCB original verificada y pila guardando partidas. Incluye caja original en gran estado, manual, ambos pósters desplegables y tarjeta de registro.',
        es: 'Edición auténtica norteamericana de 1995 de Chrono Trigger para Super Nintendo. Placa PCB original verificada y pila guardando partidas. Incluye caja original en gran estado, manual, ambos pósters desplegables y tarjeta de registro.',
      },
      platform: 'RETRO_CLASSIC',
      region: 'NTSC-U',
      condition: 'RETRO_COLLECTOR',
      includedAccessories: {
        en: 'Cartucho auténtico, caja y bandeja original, manual, 2 pósters desplegables, protector acrílico',
        es: 'Cartucho auténtico, caja y bandeja original, manual, 2 pósters desplegables, protector acrílico',
      },
      images: [
        'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1551103782-8ab07afd45c1?auto=format&fit=crop&w=1200&q=80',
      ],
      listingType: 'AUCTION',
      status: 'ACTIVE',
      sellerId,
      startingBid: 420000,
      currentBid: 590000,
      minBidIncrement: 10000,
      reservePrice: 550000,
      reserveMet: true,
      bidCount: 4,
      highestBidderId: 'demo-bidder-2',
      highestBidderName: 'r***o84',
      auctionStartTime: now - 12 * HOUR,
      auctionEndTime: now + 6 * HOUR,
      extensionCount: 0,
      createdAt: now - 12 * HOUR,
      updatedAt: now - 1 * HOUR,
    },

    // 5. AUCTION — Xbox Series X Halo Infinite Limited Edition Console
    {
      id: 'auction-xbox-series-x-halo-edition',
      title: {
        en: 'Xbox Series X 1TB – Consola Edición Limitada Halo Infinite',
        es: 'Xbox Series X 1TB – Consola Edición Limitada Halo Infinite',
      },
      description: {
        en: 'Rara Xbox Series X Edición Limitada 20° Aniversario de Halo Infinite con acabado estelar y sonido personalizado de encendido. Incluye control inalámbrico temático original. Limpia, silenciosa y de colección.',
        es: 'Rara Xbox Series X Edición Limitada 20° Aniversario de Halo Infinite con acabado estelar y sonido personalizado de encendido. Incluye control inalámbrico temático original. Limpia, silenciosa y de colección.',
      },
      platform: 'XBOX',
      region: 'NTSC-U',
      condition: 'USED_LIKE_NEW',
      includedAccessories: {
        en: 'Consola Xbox Series X Halo Infinite, control edición limitada, cable HDMI Ultra High Speed, cable de poder',
        es: 'Consola Xbox Series X Halo Infinite, control edición limitada, cable HDMI Ultra High Speed, cable de poder',
      },
      images: [
        'https://images.unsplash.com/photo-1621259182978-fbf93132d53d?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1605901309584-818e25960a8f?auto=format&fit=crop&w=1200&q=80',
      ],
      listingType: 'AUCTION',
      status: 'ACTIVE',
      sellerId,
      startingBid: 380000,
      currentBid: 460000,
      minBidIncrement: 10000,
      reservePrice: 500000,
      reserveMet: false,
      bidCount: 3,
      highestBidderId: 'demo-bidder-1',
      highestBidderName: 's***n19',
      auctionStartTime: now - 8 * HOUR,
      auctionEndTime: now + 2 * DAY,
      extensionCount: 0,
      createdAt: now - 8 * HOUR,
      updatedAt: now - 2 * HOUR,
    },

    // 6. AUCTION — Custom RTX Compact PC Gaming Rig / Handheld (Ending Soon!)
    {
      id: 'auction-steam-deck-oled-1tb-limited',
      title: {
        en: 'Steam Deck OLED 1TB Edición Limitada Humo Translúcido (PC Portátil)',
        es: 'Steam Deck OLED 1TB Edición Limitada Humo Translúcido (PC Portátil)',
      },
      description: {
        en: 'Edición limitada en carcasa humo translúcido con detalles naranja y pantalla OLED de 90Hz antirreflejo. Incluye estuche edición limitada con funda interior removible. ¡Termina pronto con protección anti-sniping!',
        es: 'Edición limitada en carcasa humo translúcido con detalles naranja y pantalla OLED de 90Hz antirreflejo. Incluye estuche edición limitada con funda interior removible. ¡Termina pronto con protección anti-sniping!',
      },
      platform: 'PC',
      region: 'REGION_FREE',
      condition: 'OPEN_BOX',
      includedAccessories: {
        en: 'Estuche edición limitada doble capa, cargador USB-C 45W, paño de microfibra, caja original',
        es: 'Estuche edición limitada doble capa, cargador USB-C 45W, paño de microfibra, caja original',
      },
      images: [
        'https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=1200&q=80',
      ],
      listingType: 'AUCTION',
      status: 'ACTIVE',
      sellerId,
      startingBid: 520000,
      currentBid: 610000,
      minBidIncrement: 10000,
      reservePrice: null,
      reserveMet: true,
      bidCount: 3,
      highestBidderId: 'demo-bidder-3',
      highestBidderName: 'v***x77',
      auctionStartTime: now - 20 * HOUR,
      auctionEndTime: now + 18 * 60 * 1000, // 18 minutes from now
      extensionCount: 0,
      createdAt: now - 20 * HOUR,
      updatedAt: now - 10 * 60 * 1000,
    },
  ];
}

export function buildSampleBids(now: number = Date.now()): Record<string, Bid[]> {
  return {
    'auction-chrono-trigger-snes-cib': [
      {
        id: 'bid-ct-4',
        listingId: 'auction-chrono-trigger-snes-cib',
        bidderId: 'demo-bidder-2',
        bidderUsername: 'r***o84',
        amount: 590000,
        createdAt: now - 45 * 60 * 1000,
        triggeredAntiSnipe: false,
      },
      {
        id: 'bid-ct-3',
        listingId: 'auction-chrono-trigger-snes-cib',
        bidderId: 'demo-bidder-1',
        bidderUsername: 's***n19',
        amount: 550000,
        createdAt: now - 2 * HOUR,
        triggeredAntiSnipe: false,
      },
      {
        id: 'bid-ct-2',
        listingId: 'auction-chrono-trigger-snes-cib',
        bidderId: 'demo-bidder-3',
        bidderUsername: 'v***x77',
        amount: 490000,
        createdAt: now - 5 * HOUR,
        triggeredAntiSnipe: false,
      },
      {
        id: 'bid-ct-1',
        listingId: 'auction-chrono-trigger-snes-cib',
        bidderId: 'demo-bidder-1',
        bidderUsername: 's***n19',
        amount: 440000,
        createdAt: now - 9 * HOUR,
        triggeredAntiSnipe: false,
      },
    ],
    'auction-xbox-series-x-halo-edition': [
      {
        id: 'bid-xb-3',
        listingId: 'auction-xbox-series-x-halo-edition',
        bidderId: 'demo-bidder-1',
        bidderUsername: 's***n19',
        amount: 460000,
        createdAt: now - 2 * HOUR,
        triggeredAntiSnipe: false,
      },
      {
        id: 'bid-xb-2',
        listingId: 'auction-xbox-series-x-halo-edition',
        bidderId: 'demo-bidder-2',
        bidderUsername: 'r***o84',
        amount: 430000,
        createdAt: now - 4 * HOUR,
        triggeredAntiSnipe: false,
      },
      {
        id: 'bid-xb-1',
        listingId: 'auction-xbox-series-x-halo-edition',
        bidderId: 'demo-bidder-3',
        bidderUsername: 'v***x77',
        amount: 400000,
        createdAt: now - 6 * HOUR,
        triggeredAntiSnipe: false,
      },
    ],
    'auction-steam-deck-oled-1tb-limited': [
      {
        id: 'bid-sd-3',
        listingId: 'auction-steam-deck-oled-1tb-limited',
        bidderId: 'demo-bidder-3',
        bidderUsername: 'v***x77',
        amount: 610000,
        createdAt: now - 10 * 60 * 1000,
        triggeredAntiSnipe: false,
      },
      {
        id: 'bid-sd-2',
        listingId: 'auction-steam-deck-oled-1tb-limited',
        bidderId: 'demo-bidder-2',
        bidderUsername: 'r***o84',
        amount: 580000,
        createdAt: now - 3 * HOUR,
        triggeredAntiSnipe: false,
      },
      {
        id: 'bid-sd-1',
        listingId: 'auction-steam-deck-oled-1tb-limited',
        bidderId: 'demo-bidder-1',
        bidderUsername: 's***n19',
        amount: 540000,
        createdAt: now - 12 * HOUR,
        triggeredAntiSnipe: false,
      },
    ],
  };
}
