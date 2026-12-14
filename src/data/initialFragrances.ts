/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FragranceEntry, PersonalReview } from '../../types';
import heroModelSupremacyImg from '../assets/images/hero_real_supremacy_editorial_1797185115900.jpg';
import modelKhamrahQahwaImg from '../assets/images/real_khamrah_qahwa_editorial_1797185113320.jpg';
import modelLiquidBrunImg from '../assets/images/real_liquid_brun_editorial_1797185114235.jpg';
import modelArabiyatMarwaImg from '../assets/images/real_arabiyat_marwa_editorial_1797185117621.jpg';

export interface CollectionCampaignMedia {
  fragranceId: string;
  image: string;
  alt: string;
  moodTitle: string;
  notesLine: string;
  accentHex: string;
  labelColor: string;
  borderHover: string;
  objectPosition: string;
}

export const COLLECTION_CAMPAIGN_MEDIA: Record<string, CollectionCampaignMedia> = {
  'afnan-supremacy-collectors-edition': {
    fragranceId: 'afnan-supremacy-collectors-edition',
    image: heroModelSupremacyImg,
    alt: "Model in charcoal wool blazer holding Afnan Supremacy Collector's Edition",
    moodTitle: 'Chypre Fruity & Birch',
    notesLine: 'Pineapple · Orange Blossom · Smoked Birch',
    accentHex: '#E5A93C',
    labelColor: 'text-[#E5A93C]',
    borderHover: 'hover:border-[#E5A93C]/70',
    objectPosition: 'object-[78%_18%] sm:object-right-top',
  },
  'lattafa-khamrah-qahwa': {
    fragranceId: 'lattafa-khamrah-qahwa',
    image: modelKhamrahQahwaImg,
    alt: 'Model at a sunlit cafe table with Lattafa Khamrah Qahwa and an espresso cup',
    moodTitle: 'Amber & Coffee Gourmand',
    notesLine: 'Roasted Coffee · Cardamom · Praline',
    accentHex: '#D97706',
    labelColor: 'text-[#F59E0B]',
    borderHover: 'hover:border-[#141210]',
    objectPosition: 'object-center',
  },
  'french-avenue-liquid-brun': {
    fragranceId: 'french-avenue-liquid-brun',
    image: modelLiquidBrunImg,
    alt: 'Model in burgundy cotton shirt and black jacket holding French Avenue Liquid Brun',
    moodTitle: 'Spiced Vanilla & Woods',
    notesLine: 'Bourbon Vanilla · Cinnamon · Guaiac Wood',
    accentHex: '#BE123C',
    labelColor: 'text-[#FB7185]',
    borderHover: 'hover:border-[#141210]',
    objectPosition: 'object-top',
  },
  'arabiyat-prestige-marwa': {
    fragranceId: 'arabiyat-prestige-marwa',
    image: modelArabiyatMarwaImg,
    alt: 'Model in ivory linen and charcoal blazer holding Arabiyat Prestige Marwa by sunlit limestone',
    moodTitle: 'Citrus, Tea & Incense',
    notesLine: 'Bergamot · Tea & Incense · Guaiac Wood',
    accentHex: '#0F766E',
    labelColor: 'text-[#2DD4BF]',
    borderHover: 'hover:border-[#141210]',
    objectPosition: 'object-top',
  },
};

const PN_AFNAN_SUPREMACY_IMG =
  'https://cdn.shopify.com/s/files/1/0572/8183/9279/files/collector_main_2.png?v=1776761217';
const PN_KHAMRAH_QAHWA_IMG =
  'https://cdn.shopify.com/s/files/1/0572/8183/9279/files/Generated_Image_December_20_2025_-_12_25PM_2026-01-12_08_12_16_471998_png.jpg?v=1768206586';
const PN_LIQUID_BRUN_IMG =
  'https://cdn.shopify.com/s/files/1/0572/8183/9279/files/Generated_Image_November_07_2025_-_8_01PM_2026-01-12_08_33_43_586436_png.jpg?v=1768207163';
const PN_MARWA_IMG =
  'https://cdn.shopify.com/s/files/1/0572/8183/9279/files/marwa_main.png?v=1762203930';

export const createEmptyReview = (): PersonalReview => ({
  firstSprayImpression: '',
  dryDownExperience: '',
  overallFeeling: '',
  sweetnessLevel: null,
  freshnessLevel: null,
  projection: '',
  longevity: '',
  bestOccasionForMe: '',
  bestWeatherForMe: '',
  finalThoughts: {
    liked: '',
    disliked: '',
    wouldPurchase: '',
    wouldRecommend: '',
  },
  personalRating: null,
  reviewDate: '',
  personalNotes: '',
});

export const INITIAL_FRAGRANCES: FragranceEntry[] = [
  {
    id: 'afnan-supremacy-collectors-edition',
    ownerId: 'local',
    name: "Supremacy Collector's Edition",
    brand: 'Afnan',
    imageUrl: PN_AFNAN_SUPREMACY_IMG,
    concentration: 'Eau de Parfum (EDP)',
    bottleSize: '100 ml',
    category: 'Chypre Fruity',
    releaseInfo: '2024 · Perfumer: Imran Fazlani',
    collectionStatus: 'wishlist',
    isFavorite: false,
    notes: {
      top: ['Pineapple', 'Bergamot', 'Apple', 'White Flowers'],
      heart: ['Orange Blossom', 'Birch', 'Amber'],
      base: ['Oakmoss', 'Musk', 'Ambergris'],
    },
    seasons: {
      summer: 'suitable',
      winter: 'suitable',
      spring: 'ideal',
      autumnMonsoon: 'ideal',
    },
    bestTimeOfDay: ['Daytime', 'Evening'],
    occasions: ['Formal Events', 'Dates', 'Office / Smart Casual', 'Evening Outings'],
    weatherSuitability: {
      hotWeather:
        'Moderate sprays work in warm weather due to the crisp pineapple and bergamot opening, though heavy oakmoss and amber can feel dense in peak Indian midday heat.',
      coldWeather:
        'Performs gracefully in cooler temperatures where smoky birch, amber, and oakmoss project cleanly with lasting depth.',
      communityNote:
        'Fragrance communities highlight its polished fruity-smoky balance and compare it conceptually to modern Aventus Absolu-style profiles with strong 8+ hour longevity.',
      editorialNote:
        'Most versatile across transitional seasons (spring and autumn evenings) when both bright fruit and mossy woods have room to breathe.',
    },
    pricing: {
      primarySource: 'second_theory',
      retailerName: 'Second Theory',
      sellingPriceInr: 3800,
      originalPriceInr: 5400,
      bottleSize: '100ml',
      stockStatus: 'in_stock',
      productUrl: 'https://second-theory.com/products/afnan-supremacy-collectors-edition',
      fallbackChecked: true,
      lastChecked: '2026-12-13',
      retailerQuotes: [
        {
          retailerId: 'second_theory',
          retailerName: 'Second Theory',
          sellingPriceInr: 3800,
          originalPriceInr: 5400,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://second-theory.com/products/afnan-supremacy-collectors-edition',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'whiff_culture',
          retailerName: 'Whiff Culture',
          sellingPriceInr: 3959,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.whiffculture.com/products/afnan-supremacy-not-only-intense-collectors-edition',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'perfume_network',
          retailerName: 'Perfume Network India',
          sellingPriceInr: 4060,
          originalPriceInr: 7500,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.perfumenetwork.in/products/afnan-supremacy-collectors-edition-eau-de-parfum-for-men',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'fragdiction',
          retailerName: 'Fragdiction',
          sellingPriceInr: null,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'unavailable',
          productUrl: '',
          lastChecked: '2026-12-13',
        },
      ],
    },
    sources: {
      fragranticaUrl: 'https://www.fragrantica.com/perfume/Afnan/Supremacy-Collector-s-Edition-Pour-Homme-98689.html',
      fragranticaVerified: true,
      perfumeNetworkUrl: 'https://www.perfumenetwork.in/products/afnan-supremacy-collectors-edition-eau-de-parfum-for-men',
      whiffCultureUrl: 'https://www.whiffculture.com/products/afnan-supremacy-not-only-intense-collectors-edition',
      secondTheoryUrl: 'https://second-theory.com/products/afnan-supremacy-collectors-edition',
      fragdictionUrl: '',
      noteSourceLabel: 'Fragrantica · Afnan Official',
    },
    review: createEmptyReview(),
    addedOrder: 1,
  },
  {
    id: 'lattafa-khamrah-qahwa',
    ownerId: 'local',
    name: 'Khamrah Qahwa',
    brand: 'Lattafa Perfumes',
    imageUrl: PN_KHAMRAH_QAHWA_IMG,
    concentration: 'Eau de Parfum (EDP)',
    bottleSize: '100 ml',
    category: 'Oriental Vanilla Gourmand',
    releaseInfo: '2023 · Khamrah Qahwa Edition',
    collectionStatus: 'wishlist',
    isFavorite: false,
    notes: {
      top: ['Cinnamon', 'Cardamom', 'Ginger'],
      heart: ['Praline', 'Candied Fruits', 'White Flowers'],
      base: ['Coffee', 'Vanilla', 'Tonka Bean', 'Benzoin', 'Musk'],
    },
    seasons: {
      summer: 'avoid',
      winter: 'ideal',
      spring: 'avoid',
      autumnMonsoon: 'ideal',
    },
    bestTimeOfDay: ['Evening', 'Nighttime'],
    occasions: ['Dates', 'Parties', 'Festive Gatherings', 'Cold-Weather Evenings'],
    weatherSuitability: {
      hotWeather:
        'Not suited for high heat or humid daytime wear; dense praline, candied fruits, and roasted coffee can become cloying above 28°C.',
      coldWeather:
        'Thrives in crisp winter air and rainy evenings, projecting warm spiced Arabic coffee and creamy vanilla with strong sillage.',
      communityNote:
        'Reviewers consistently note that the roasted coffee and cardamom opening cuts the syrupy sweetness of the original Khamrah while preserving beast-mode longevity.',
      editorialNote:
        'Best reserved for air-conditioned evening venues, winter nights, and celebratory occasions where a rich gourmand trail feels inviting.',
    },
    pricing: {
      primarySource: 'second_theory',
      retailerName: 'Second Theory',
      sellingPriceInr: 3100,
      originalPriceInr: 5000,
      bottleSize: '100ml',
      stockStatus: 'in_stock',
      productUrl: 'https://second-theory.com/products/lattafa-khamrah-qahwa-eau-de-parfum',
      fallbackChecked: true,
      lastChecked: '2026-12-13',
      retailerQuotes: [
        {
          retailerId: 'second_theory',
          retailerName: 'Second Theory',
          sellingPriceInr: 3100,
          originalPriceInr: 5000,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://second-theory.com/products/lattafa-khamrah-qahwa-eau-de-parfum',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'whiff_culture',
          retailerName: 'Whiff Culture',
          sellingPriceInr: 3289,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.whiffculture.com/products/lattafa-khamrah-qahwa',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'perfume_network',
          retailerName: 'Perfume Network India',
          sellingPriceInr: 3300,
          originalPriceInr: 5500,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.perfumenetwork.in/products/lattafa-khamrah-qahwa-eau-de-parfum',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'fragdiction',
          retailerName: 'Fragdiction',
          sellingPriceInr: 3200,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'sold_out',
          productUrl: 'https://www.fragdiction.com/products/khamrah-qahwa-edp-100ml-retail',
          lastChecked: '2026-12-13',
        },
      ],
    },
    sources: {
      fragranticaUrl: 'https://www.fragrantica.com/perfume/Lattafa-Perfumes/Khamrah-Qahwa-88175.html',
      fragranticaVerified: true,
      perfumeNetworkUrl: 'https://www.perfumenetwork.in/products/lattafa-khamrah-qahwa-eau-de-parfum',
      whiffCultureUrl: 'https://www.whiffculture.com/products/lattafa-khamrah-qahwa',
      secondTheoryUrl: 'https://second-theory.com/products/lattafa-khamrah-qahwa-eau-de-parfum',
      fragdictionUrl: 'https://www.fragdiction.com/products/khamrah-qahwa-edp-100ml-retail',
      noteSourceLabel: 'Fragrantica · Lattafa Official',
    },
    review: createEmptyReview(),
    addedOrder: 2,
  },
  {
    id: 'french-avenue-liquid-brun',
    ownerId: 'local',
    name: 'Liquid Brun',
    brand: 'French Avenue',
    imageUrl: PN_LIQUID_BRUN_IMG,
    concentration: 'Eau de Parfum (EDP)',
    bottleSize: '100 ml',
    category: 'Amber Woody Gourmand',
    releaseInfo: '2024 · French Avenue (Fragrance World)',
    collectionStatus: 'wishlist',
    isFavorite: false,
    notes: {
      top: ['Cinnamon', 'Orange Blossom', 'Cardamom', 'Bergamot'],
      heart: ['Bourbon Vanilla', 'Elemi'],
      base: ['Praline', 'Ambroxan', 'Guaiac Wood', 'Musk'],
    },
    seasons: {
      summer: 'avoid',
      winter: 'ideal',
      spring: 'suitable',
      autumnMonsoon: 'ideal',
    },
    bestTimeOfDay: ['Evening', 'Nighttime'],
    occasions: ['Dates', 'Formal Events', 'Dinner Outings', 'Winter Parties'],
    weatherSuitability: {
      hotWeather:
        'Heavy bourbon vanilla, cinnamon, and praline perform poorly in humid summer heat; limit to cool indoor environments if worn warm-season.',
      coldWeather:
        'Excels in cool and cold temperatures, creating an enveloping cocoon of spiced vanilla, smoky guaiac wood, and subtle orange blossom.',
      communityNote:
        'Widely discussed on Fragrantica and Parfumo as a high-fidelity, long-lasting interpretation of Parfums de Marly Althaïr with 7–9+ hours of wear.',
      editorialNote:
        'Slightly airier and more balanced by orange blossom and elemi than thick bakery gourmands, making it ideal for upscale autumn and winter evenings.',
    },
    pricing: {
      primarySource: 'second_theory',
      retailerName: 'Second Theory',
      sellingPriceInr: 3200,
      originalPriceInr: null,
      bottleSize: '100ml',
      stockStatus: 'in_stock',
      productUrl: 'https://second-theory.com/products/french-avenue-liquid-brun',
      fallbackChecked: true,
      lastChecked: '2026-12-13',
      retailerQuotes: [
        {
          retailerId: 'second_theory',
          retailerName: 'Second Theory',
          sellingPriceInr: 3200,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://second-theory.com/products/french-avenue-liquid-brun',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'fragdiction',
          retailerName: 'Fragdiction',
          sellingPriceInr: 3250,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.fragdiction.com/products/liquid-brun-edp-100ml-retail',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'perfume_network',
          retailerName: 'Perfume Network India',
          sellingPriceInr: 3299,
          originalPriceInr: 4399,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.perfumenetwork.in/products/french-avenue-liquid-brun-eau-de-parfum-for-unisex',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'whiff_culture',
          retailerName: 'Whiff Culture',
          sellingPriceInr: 3369,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.whiffculture.com/products/fragrance-world-liquid-brun',
          lastChecked: '2026-12-13',
        },
      ],
    },
    sources: {
      fragranticaUrl: 'https://www.fragrantica.com/perfume/French-Avenue/Liquid-Brun-94713.html',
      fragranticaVerified: true,
      perfumeNetworkUrl: 'https://www.perfumenetwork.in/products/french-avenue-liquid-brun-eau-de-parfum-for-unisex',
      whiffCultureUrl: 'https://www.whiffculture.com/products/fragrance-world-liquid-brun',
      secondTheoryUrl: 'https://second-theory.com/products/french-avenue-liquid-brun',
      fragdictionUrl: 'https://www.fragdiction.com/products/liquid-brun-edp-100ml-retail',
      noteSourceLabel: 'Fragrantica · French Avenue',
    },
    review: createEmptyReview(),
    addedOrder: 3,
  },
  {
    id: 'arabiyat-prestige-marwa',
    ownerId: 'local',
    name: 'Marwa',
    brand: 'Arabiyat Prestige',
    imageUrl: PN_MARWA_IMG,
    concentration: 'Eau de Parfum (EDP)',
    bottleSize: '100 ml',
    category: 'Citrus Aromatic',
    releaseInfo: '2025 · Arabiyat Prestige (My Perfumes)',
    collectionStatus: 'wishlist',
    isFavorite: false,
    notes: {
      top: ['Bergamot', 'Petitgrain', 'Ginger'],
      heart: ['Geranium', 'Tea', 'Incense'],
      base: ['Guaiac Wood', 'Ambroxan', 'Musk'],
    },
    seasons: {
      summer: 'ideal',
      winter: 'suitable',
      spring: 'ideal',
      autumnMonsoon: 'ideal',
    },
    bestTimeOfDay: ['Daytime', 'Evening'],
    occasions: ['School / Campus', 'Office', 'Casual Outings', 'Summer Travel', 'Smart Casual'],
    weatherSuitability: {
      hotWeather:
        'Built specifically for warm and humid climates; crisp bergamot, petitgrain, and ginger open cleanly while dry tea and light incense keep it refreshing.',
      coldWeather:
        'Wearable indoors or on mild winter afternoons thanks to its guaiac wood, ambroxan, and subtle incense base, though projection softens in freezing air.',
      communityNote:
        'Praised in fragrance communities as a refined citrus, tea, and smoky incense daily signature aligned with Louis Vuitton Imagination, averaging 7+ hours longevity.',
      editorialNote:
        'An effortless all-weather daytime staple for Indian summers, monsoon humidity, and daily university or office wear.',
    },
    pricing: {
      primarySource: 'second_theory',
      retailerName: 'Second Theory',
      sellingPriceInr: 3000,
      originalPriceInr: null,
      bottleSize: '100ml',
      stockStatus: 'in_stock',
      productUrl: 'https://second-theory.com/products/arabiyat-prestige-marwa',
      fallbackChecked: true,
      lastChecked: '2026-12-13',
      retailerQuotes: [
        {
          retailerId: 'second_theory',
          retailerName: 'Second Theory',
          sellingPriceInr: 3000,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://second-theory.com/products/arabiyat-prestige-marwa',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'whiff_culture',
          retailerName: 'Whiff Culture',
          sellingPriceInr: 3199,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.whiffculture.com/products/arabiyat-prestige-marwa',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'fragdiction',
          retailerName: 'Fragdiction',
          sellingPriceInr: 3400,
          originalPriceInr: null,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.fragdiction.com/products/marwa-edp-100ml-retail',
          lastChecked: '2026-12-13',
        },
        {
          retailerId: 'perfume_network',
          retailerName: 'Perfume Network India',
          sellingPriceInr: 3499,
          originalPriceInr: 4999,
          bottleSize: '100ml',
          stockStatus: 'in_stock',
          productUrl: 'https://www.perfumenetwork.in/products/arabiyat-prestige-marwa-eau-de-parfum-for-men',
          lastChecked: '2026-12-13',
        },
      ],
    },
    sources: {
      fragranticaUrl: 'https://www.fragrantica.com/search/?query=Arabiyat+Prestige+Marwa',
      fragranticaVerified: false,
      perfumeNetworkUrl: 'https://www.perfumenetwork.in/products/arabiyat-prestige-marwa-eau-de-parfum-for-men',
      whiffCultureUrl: 'https://www.whiffculture.com/products/arabiyat-prestige-marwa',
      secondTheoryUrl: 'https://second-theory.com/products/arabiyat-prestige-marwa',
      fragdictionUrl: 'https://www.fragdiction.com/products/marwa-edp-100ml-retail',
      noteSourceLabel: 'Verified via Arabiyat Prestige Official & Parfumo',
    },
    review: createEmptyReview(),
    addedOrder: 4,
  },
];
