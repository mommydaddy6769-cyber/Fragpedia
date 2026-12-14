/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FragranceEntry, PersonalReview, SeasonRating } from '../../types';
import { FRAGRANTICA_NOTE_IDS } from '../data/fragranticaNoteIds';

export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return 'Price unavailable';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function matchesFragranceSearch(fragrance: FragranceEntry, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = normalizeSearchText(
    [
      fragrance.brand,
      fragrance.name,
      fragrance.category,
      fragrance.concentration,
      fragrance.releaseInfo,
      ...fragrance.notes.top,
      ...fragrance.notes.heart,
      ...fragrance.notes.base,
      ...fragrance.occasions,
      ...fragrance.bestTimeOfDay,
      fragrance.pricing.retailerName,
    ]
      .filter(Boolean)
      .join(' ')
  );

  return tokens.every((token) => haystack.includes(token));
}

export function isFragranceReviewed(review: PersonalReview): boolean {
  return Boolean(
    review.personalRating !== null ||
      review.firstSprayImpression.trim() ||
      review.dryDownExperience.trim() ||
      review.overallFeeling.trim() ||
      review.finalThoughts.liked.trim() ||
      review.finalThoughts.disliked.trim() ||
      review.personalNotes.trim()
  );
}

export function getBestSeasonsList(fragrance: FragranceEntry): string[] {
  const map: Array<{ key: keyof FragranceEntry['seasons']; label: string }> = [
    { key: 'spring', label: 'Spring' },
    { key: 'summer', label: 'Summer' },
    { key: 'autumnMonsoon', label: 'Autumn / Monsoon' },
    { key: 'winter', label: 'Winter' },
  ];
  const ideal = map.filter((m) => fragrance.seasons[m.key] === 'ideal').map((m) => m.label);
  if (ideal.length > 0) return ideal;
  return map.filter((m) => fragrance.seasons[m.key] === 'suitable').map((m) => m.label);
}

export function getSeasonLabelText(rating: SeasonRating): string {
  switch (rating) {
    case 'ideal':
      return 'Ideal';
    case 'suitable':
      return 'Suitable';
    case 'avoid':
      return 'Skip';
    default:
      return 'Unrated';
  }
}

export function getStockLabel(status: FragranceEntry['pricing']['stockStatus']): string {
  switch (status) {
    case 'in_stock':
      return 'In Stock';
    case 'sold_out':
      return 'Sold Out';
    default:
      return 'Unavailable';
  }
}

export function getCollectionStatusLabel(status: FragranceEntry['collectionStatus']): string {
  switch (status) {
    case 'owned':
      return 'Owned';
    case 'tested':
      return 'Tested';
    case 'sampled':
      return 'Sampled';
    case 'wishlist':
      return 'Wishlist';
  }
}

export interface OlfactoryTheme {
  id: 'amber' | 'citrus' | 'chypre' | 'floral';
  label: string;
  accentText: string;
  accentBorder: string;
  accentBg: string;
  barHex: string;
}

export function getOlfactoryTheme(fragrance: FragranceEntry): OlfactoryTheme {
  const signature = [
    fragrance.category,
    ...fragrance.notes.top,
    ...fragrance.notes.heart,
    ...fragrance.notes.base,
  ]
    .join(' ')
    .toLowerCase();

  if (/(gourmand|vanilla|praline|coffee|qahwa|tonka|benzoin|oriental|cinnamon)/.test(signature)) {
    return {
      id: 'amber',
      label: 'Amber & Gourmand',
      accentText: 'text-[#B45309]',
      accentBorder: 'border-[#E8C99B]',
      accentBg: 'bg-[#FEF6EB]',
      barHex: '#D97706',
    };
  }

  if (/(citrus|tea|neroli|lemon|bergamot|petitgrain|aquatic|marine|mint|fresh)/.test(signature)) {
    return {
      id: 'citrus',
      label: 'Citrus & Botanical',
      accentText: 'text-[#0F766E]',
      accentBorder: 'border-[#B8DCD5]',
      accentBg: 'bg-[#EEF8F6]',
      barHex: '#0F766E',
    };
  }

  if (/(rose|jasmine|iris|tuberose|floral|crimson|cherry|plum|scandal)/.test(signature)) {
    return {
      id: 'floral',
      label: 'Floral & Couture',
      accentText: 'text-[#9F1239]',
      accentBorder: 'border-[#E7BDC8]',
      accentBg: 'bg-[#FDF2F5]',
      barHex: '#BE123C',
    };
  }

  return {
    id: 'chypre',
    label: 'Woody & Chypre',
    accentText: 'text-[#854D0E]',
    accentBorder: 'border-[#DFC896]',
    accentBg: 'bg-[#FAF4E6]',
    barHex: '#CA8A04',
  };
}

export function getStatusAccentText(status: FragranceEntry['collectionStatus']): string {
  switch (status) {
    case 'owned':
      return 'text-[#0F766E]';
    case 'tested':
      return 'text-[#B45309]';
    case 'sampled':
      return 'text-[#9F1239]';
    case 'wishlist':
      return 'text-[#854D0E]';
  }
}

export type NoteCategory = 'citrus' | 'spice' | 'floral' | 'wood' | 'gourmand' | 'tea' | 'amber';

export function classifyNoteCategory(note: string): NoteCategory {
  const lower = note.toLowerCase();
  if (/(bergamot|lemon|orange|grapefruit|lime|mandarin|yuzu|citron|pomelo|pineapple|apple|plum|pear|peach|cherry|fig|currant|fruit)/.test(lower)) {
    return 'citrus';
  }
  if (/(cinnamon|cardamom|ginger|pepper|saffron|nutmeg|clove|anise|coriander|spice)/.test(lower)) {
    return 'spice';
  }
  if (/(floral|flower|blossom|neroli|jasmine|rose|iris|lavender|geranium|tuberose|ylang|violet|peony|magnolia|heliotrope|lily)/.test(lower)) {
    return 'floral';
  }
  if (/(tea|petitgrain|green|mint|basil|sage|rosemary|sea|water|aquatic|marine)/.test(lower)) {
    return 'tea';
  }
  if (/(vanilla|praline|coffee|caramel|tonka|cocoa|cacao|almond|sugar|honey|coconut|rum)/.test(lower)) {
    return 'gourmand';
  }
  if (/(birch|oakmoss|moss|wood|cedar|sandalwood|vetiver|patchouli|oud|agarwood|guaiac|cypress|oak|driftwood|pine)/.test(lower)) {
    return 'wood';
  }
  return 'amber';
}

const NOTE_IMAGE_MAP: Record<string, string> = {
  agarwood: '/notes/agarwood.jpg',
  'agarwood (oud)': '/notes/agarwood.jpg',
  aldehydes: '/notes/aldehydes.jpg',
  almond: '/notes/almond.jpg',
  'bitter almond': '/notes/almond.jpg',
  amber: '/notes/amber.jpg',
  ambergris: '/notes/ambergris.jpg',
  amberwood: '/notes/amberwood.jpg',
  ambroxan: '/notes/ambroxan.jpg',
  apple: '/notes/apple.jpg',
  'green apple': '/notes/apple.jpg',
  'red apple': '/notes/apple.jpg',
  benzoin: '/notes/benzoin.jpg',
  bergamot: '/notes/bergamot.jpg',
  'calabrian bergamot': '/notes/bergamot.jpg',
  'sicilian bergamot': '/notes/bergamot.jpg',
  birch: '/notes/birch.jpg',
  'black currant': '/notes/black-currant.jpg',
  blackcurrant: '/notes/black-currant.jpg',
  cassis: '/notes/black-currant.jpg',
  'black pepper': '/notes/black-pepper.jpg',
  'black tea': '/notes/black-tea.jpg',
  'chinese black tea': '/notes/black-tea.jpg',
  tea: '/notes/tea.jpg',
  'green tea': '/notes/tea.jpg',
  'white tea': '/notes/tea.jpg',
  'blood orange': '/notes/blood-orange.jpg',
  cacao: '/notes/cacao.jpg',
  cocoa: '/notes/cacao.jpg',
  'cacao pod': '/notes/cacao.jpg',
  'candied fruits': '/notes/candied-fruits.jpg',
  'candied fruit': '/notes/candied-fruits.jpg',
  caramel: '/notes/caramel.jpg',
  cardamom: '/notes/cardamom.jpg',
  'guatemalan cardamom': '/notes/cardamom.jpg',
  cashmeran: '/notes/cashmeran.jpg',
  'cashmere wood': '/notes/cashmeran.jpg',
  cedar: '/notes/cedar.jpg',
  cedarwood: '/notes/cedar.jpg',
  'virginia cedar': '/notes/cedar.jpg',
  'atlas cedar': '/notes/cedar.jpg',
  cherry: '/notes/cherry.jpg',
  'black cherry': '/notes/cherry.jpg',
  'sour cherry': '/notes/cherry.jpg',
  cinnamon: '/notes/cinnamon.jpg',
  'ceylon cinnamon': '/notes/cinnamon.jpg',
  'citrus water': '/notes/citrus-water.jpg',
  cloves: '/notes/cloves.jpg',
  clove: '/notes/cloves.jpg',
  coconut: '/notes/coconut.jpg',
  'coconut water': '/notes/coconut-water.jpg',
  coffee: '/notes/coffee.jpg',
  'arabica coffee': '/notes/coffee.jpg',
  'coffee arabica': '/notes/coffee.jpg',
  'arabic coffee': '/notes/coffee.jpg',
  qahwa: '/notes/coffee.jpg',
  coriander: '/notes/coriander.jpg',
  cypress: '/notes/cypress.jpg',
  driftwood: '/notes/driftwood.jpg',
  elemi: '/notes/elemi.jpg',
  'elemi resin': '/notes/elemi.jpg',
  fig: '/notes/fig.jpg',
  'fig leaf': '/notes/fig-leaf.jpg',
  'fruity notes': '/notes/fruity-notes.jpg',
  geranium: '/notes/geranium.jpg',
  'bourbon geranium': '/notes/geranium.jpg',
  ginger: '/notes/ginger.jpg',
  'nigerian ginger': '/notes/ginger.jpg',
  grapefruit: '/notes/grapefruit.jpg',
  'pink grapefruit': '/notes/grapefruit.jpg',
  'guaiac wood': '/notes/guaiac-wood.jpg',
  guaiac: '/notes/guaiac-wood.jpg',
  heliotrope: '/notes/heliotrope.jpg',
  honey: '/notes/honey.jpg',
  incense: '/notes/incense.jpg',
  iris: '/notes/iris.jpg',
  orris: '/notes/iris.jpg',
  'orris root': '/notes/iris.jpg',
  jasmine: '/notes/jasmine.jpg',
  juniper: '/notes/juniper.jpg',
  'juniper berries': '/notes/juniper-berries.jpg',
  labdanum: '/notes/labdanum.jpg',
  lavender: '/notes/lavender.jpg',
  leather: '/notes/leather.jpg',
  lemon: '/notes/lemon.jpg',
  'amalfi lemon': '/notes/lemon.jpg',
  'italian lemon': '/notes/lemon.jpg',
  'sicilian lemon': '/notes/lemon.jpg',
  lime: '/notes/lime.jpg',
  magnolia: '/notes/magnolia.jpg',
  'mandarin orange': '/notes/mandarin-orange.jpg',
  mandarin: '/notes/mandarin-orange.jpg',
  mint: '/notes/mint.jpg',
  peppermint: '/notes/mint.jpg',
  musk: '/notes/musk.jpg',
  'white musk': '/notes/musk.jpg',
  myrrh: '/notes/myrrh.jpg',
  neroli: '/notes/neroli.jpg',
  'tunisian neroli': '/notes/neroli.jpg',
  nutmeg: '/notes/nutmeg.jpg',
  oak: '/notes/oak.jpg',
  oakmoss: '/notes/oakmoss.jpg',
  'oak moss': '/notes/oakmoss.jpg',
  moss: '/notes/oakmoss.jpg',
  olibanum: '/notes/olibanum.jpg',
  frankincense: '/notes/olibanum.jpg',
  'olibanum (frankincense)': '/notes/olibanum.jpg',
  'orange blossom': '/notes/orange-blossom.jpg',
  orange: '/notes/orange.jpg',
  'sicilian orange': '/notes/orange.jpg',
  oud: '/notes/oud.jpg',
  patchouli: '/notes/patchouli.jpg',
  peach: '/notes/peach.jpg',
  pear: '/notes/pear.jpg',
  peony: '/notes/peony.jpg',
  pepper: '/notes/pepper.jpg',
  petitgrain: '/notes/petitgrain.jpg',
  'petit grain': '/notes/petitgrain.jpg',
  pineapple: '/notes/pineapple.jpg',
  'pink pepper': '/notes/pink-pepper.jpg',
  plum: '/notes/plum.jpg',
  pomelo: '/notes/pomelo.jpg',
  praline: '/notes/praline.jpg',
  praliné: '/notes/praline.jpg',
  resins: '/notes/resins.jpg',
  rose: '/notes/rose.jpg',
  'damask rose': '/notes/rose.jpg',
  'turkish rose': '/notes/rose.jpg',
  rosemary: '/notes/rosemary.jpg',
  rum: '/notes/rum.jpg',
  saffron: '/notes/saffron.jpg',
  sage: '/notes/sage.jpg',
  'clary sage': '/notes/sage.jpg',
  sandalwood: '/notes/sandalwood.jpg',
  'sea notes': '/notes/sea-water.jpg',
  'sea water': '/notes/sea-water.jpg',
  'marine notes': '/notes/sea-water.jpg',
  'ozonic notes': '/notes/sea-water.jpg',
  'sichuan pepper': '/notes/sichuan-pepper.jpg',
  'star anise': '/notes/star-anise.jpg',
  suede: '/notes/suede.jpg',
  tobacco: '/notes/tobacco.jpg',
  'tonka bean': '/notes/tonka-bean.jpg',
  tonka: '/notes/tonka-bean.jpg',
  tuberose: '/notes/tuberose.jpg',
  vanilla: '/notes/vanilla.jpg',
  'bourbon vanilla': '/notes/vanilla.jpg',
  'madagascar vanilla': '/notes/vanilla.jpg',
  vetiver: '/notes/vetiver.jpg',
  'haitian vetiver': '/notes/vetiver.jpg',
  violet: '/notes/violet.jpg',
  'violet leaf': '/notes/violet-leaf.jpg',
  'water lily': '/notes/water-lily.jpg',
  'watery notes': '/notes/water-lily.jpg',
  'aquatic notes': '/notes/sea-water.jpg',
  'white flowers': '/notes/white-flowers.jpg',
  'white floral': '/notes/white-flowers.jpg',
  'white blossoms': '/notes/white-flowers.jpg',
  'woody notes': '/notes/cedar.jpg',
  'ylang-ylang': '/notes/ylang-ylang.jpg',
  'ylang ylang': '/notes/ylang-ylang.jpg',
};

const NOTE_KEYWORD_FALLBACKS: Array<[string, string]> = [
  ['orange blossom', '/notes/orange-blossom.jpg'],
  ['coconut water', '/notes/coconut-water.jpg'],
  ['mandarin orange', '/notes/mandarin-orange.jpg'],
  ['juniper berries', '/notes/juniper-berries.jpg'],
  ['sichuan pepper', '/notes/sichuan-pepper.jpg'],
  ['candied fruit', '/notes/candied-fruits.jpg'],
  ['black currant', '/notes/black-currant.jpg'],
  ['black pepper', '/notes/black-pepper.jpg'],
  ['pink pepper', '/notes/pink-pepper.jpg'],
  ['blood orange', '/notes/blood-orange.jpg'],
  ['white flower', '/notes/white-flowers.jpg'],
  ['white floral', '/notes/white-flowers.jpg'],
  ['violet leaf', '/notes/violet-leaf.jpg'],
  ['ylang', '/notes/ylang-ylang.jpg'],
  ['star anise', '/notes/star-anise.jpg'],
  ['water lily', '/notes/water-lily.jpg'],
  ['black tea', '/notes/black-tea.jpg'],
  ['fig leaf', '/notes/fig-leaf.jpg'],
  ['sea water', '/notes/sea-water.jpg'],
  ['sea notes', '/notes/sea-water.jpg'],
  ['driftwood', '/notes/driftwood.jpg'],
  ['amberwood', '/notes/amberwood.jpg'],
  ['guaiac', '/notes/guaiac-wood.jpg'],
  ['tonka', '/notes/tonka-bean.jpg'],
  ['ambroxan', '/notes/ambroxan.jpg'],
  ['ambergris', '/notes/ambergris.jpg'],
  ['bergamot', '/notes/bergamot.jpg'],
  ['cinnamon', '/notes/cinnamon.jpg'],
  ['cardamom', '/notes/cardamom.jpg'],
  ['geranium', '/notes/geranium.jpg'],
  ['grapefruit', '/notes/grapefruit.jpg'],
  ['aldehydes', '/notes/aldehydes.jpg'],
  ['heliotrope', '/notes/heliotrope.jpg'],
  ['coriander', '/notes/coriander.jpg'],
  ['rosemary', '/notes/rosemary.jpg'],
  ['cashmeran', '/notes/cashmeran.jpg'],
  ['tuberose', '/notes/tuberose.jpg'],
  ['magnolia', '/notes/magnolia.jpg'],
  ['labdanum', '/notes/labdanum.jpg'],
  ['vanilla', '/notes/vanilla.jpg'],
  ['pineapple', '/notes/pineapple.jpg'],
  ['petitgrain', '/notes/petitgrain.jpg'],
  ['petit grain', '/notes/petitgrain.jpg'],
  ['sandalwood', '/notes/sandalwood.jpg'],
  ['patchouli', '/notes/patchouli.jpg'],
  ['frankincense', '/notes/olibanum.jpg'],
  ['olibanum', '/notes/olibanum.jpg'],
  ['incense', '/notes/incense.jpg'],
  ['oakmoss', '/notes/oakmoss.jpg'],
  ['lavender', '/notes/lavender.jpg'],
  ['jasmine', '/notes/jasmine.jpg'],
  ['benzoin', '/notes/benzoin.jpg'],
  ['praline', '/notes/praline.jpg'],
  ['saffron', '/notes/saffron.jpg'],
  ['tobacco', '/notes/tobacco.jpg'],
  ['vetiver', '/notes/vetiver.jpg'],
  ['coconut', '/notes/coconut.jpg'],
  ['caramel', '/notes/caramel.jpg'],
  ['juniper', '/notes/juniper.jpg'],
  ['cypress', '/notes/cypress.jpg'],
  ['ginger', '/notes/ginger.jpg'],
  ['coffee', '/notes/coffee.jpg'],
  ['neroli', '/notes/neroli.jpg'],
  ['nutmeg', '/notes/nutmeg.jpg'],
  ['almond', '/notes/almond.jpg'],
  ['cherry', '/notes/cherry.jpg'],
  ['violet', '/notes/violet.jpg'],
  ['pomelo', '/notes/pomelo.jpg'],
  ['cloves', '/notes/cloves.jpg'],
  ['pepper', '/notes/pepper.jpg'],
  ['orange', '/notes/orange.jpg'],
  ['lemon', '/notes/lemon.jpg'],
  ['apple', '/notes/apple.jpg'],
  ['birch', '/notes/birch.jpg'],
  ['cedar', '/notes/cedar.jpg'],
  ['elemi', '/notes/elemi.jpg'],
  ['honey', '/notes/honey.jpg'],
  ['leather', '/notes/leather.jpg'],
  ['suede', '/notes/suede.jpg'],
  ['myrrh', '/notes/myrrh.jpg'],
  ['peach', '/notes/peach.jpg'],
  ['peony', '/notes/peony.jpg'],
  ['cacao', '/notes/cacao.jpg'],
  ['cocoa', '/notes/cacao.jpg'],
  ['amber', '/notes/amber.jpg'],
  ['musk', '/notes/musk.jpg'],
  ['mint', '/notes/mint.jpg'],
  ['lime', '/notes/lime.jpg'],
  ['plum', '/notes/plum.jpg'],
  ['pear', '/notes/pear.jpg'],
  ['sage', '/notes/sage.jpg'],
  ['rose', '/notes/rose.jpg'],
  ['iris', '/notes/iris.jpg'],
  ['oud', '/notes/oud.jpg'],
  ['tea', '/notes/tea.jpg'],
  ['fig', '/notes/fig.jpg'],
  ['oak', '/notes/oak.jpg'],
  ['rum', '/notes/rum.jpg'],
];

const DESCRIPTOR_PREFIX_RE =
  /^(calabrian|sicilian|italian|amalfi|french|madagascar|bourbon|haitian|indian|ceylon|chinese|tunisian|guatemalan|nigerian|indonesian|turkish|bulgarian|egyptian|virginia|atlas|texas|spanish|moroccan|paraguayan|brazilian|australian|tahitian|white|black|red|green|pink|dark|blue|golden|sweet|bitter|wild|fresh|crisp|dried|roasted|smoky|icy|iced|frosty|frozen|crystallized|salted|spicy|warm)\s+/;
const DESCRIPTOR_SUFFIX_RE = /\s+(notes|note|oil|extract|resin|essence|absolute|accord|zest|peel)$/;

let sortedFragranticaKeys: string[] | null = null;
function getSortedFragranticaKeys(): string[] {
  if (!sortedFragranticaKeys) {
    sortedFragranticaKeys = Object.keys(FRAGRANTICA_NOTE_IDS)
      .filter((k) => k.length >= 4)
      .sort((a, b) => b.length - a.length);
  }
  return sortedFragranticaKeys;
}

export function getNoteImageUrl(noteName: string): string | null {
  const rawNormalized = noteName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!rawNormalized) return null;

  const variants = [
    rawNormalized,
    rawNormalized.replace(DESCRIPTOR_PREFIX_RE, '').trim(),
    rawNormalized.replace(DESCRIPTOR_SUFFIX_RE, '').trim(),
    rawNormalized.replace(DESCRIPTOR_PREFIX_RE, '').replace(DESCRIPTOR_SUFFIX_RE, '').trim(),
  ].filter(Boolean);

  for (const variant of variants) {
    if (NOTE_IMAGE_MAP[variant]) {
      return NOTE_IMAGE_MAP[variant];
    }
    const exactId = FRAGRANTICA_NOTE_IDS[variant];
    if (exactId) {
      return `/api/note-image/${exactId}`;
    }
  }

  for (const [keyword, path] of NOTE_KEYWORD_FALLBACKS) {
    if (rawNormalized.includes(keyword)) {
      return path;
    }
  }

  for (const key of getSortedFragranticaKeys()) {
    if (rawNormalized.includes(key)) {
      return `/api/note-image/${FRAGRANTICA_NOTE_IDS[key]}`;
    }
  }

  return null;
}

export function isDiagramNoteImage(noteName: string): boolean {
  const normalized = noteName.trim().toLowerCase();
  return normalized.includes('ambroxan') || normalized.includes('iso e') || normalized.includes('hedione');
}

export function getDisplayQuotes(fragrance: FragranceEntry): FragranceEntry['pricing']['retailerQuotes'] {
  if (fragrance.pricing.retailerQuotes && fragrance.pricing.retailerQuotes.length > 0) {
    return fragrance.pricing.retailerQuotes;
  }
  return [];
}

export function getSoldOutRetailers(fragrance: FragranceEntry): string[] {
  return (fragrance.pricing.retailerQuotes || [])
    .filter((q) => q.stockStatus === 'sold_out')
    .map((q) => q.retailerName.replace(' India', ''));
}

export function getBestQuoteFromPricing(pricing: FragranceEntry['pricing']) {
  const quotes = pricing.retailerQuotes || [];
  const inStockWithPrice = quotes.filter(
    (q) => q.stockStatus === 'in_stock' && q.sellingPriceInr !== null && q.sellingPriceInr > 0
  );
  if (inStockWithPrice.length > 0) {
    return inStockWithPrice.reduce((best, cur) =>
      (cur.sellingPriceInr ?? Infinity) < (best.sellingPriceInr ?? Infinity) ? cur : best
    );
  }
  const soldOutWithPrice = quotes.filter(
    (q) => q.stockStatus === 'sold_out' && q.sellingPriceInr !== null && q.sellingPriceInr > 0
  );
  if (soldOutWithPrice.length > 0) {
    return soldOutWithPrice.reduce((best, cur) =>
      (cur.sellingPriceInr ?? Infinity) < (best.sellingPriceInr ?? Infinity) ? cur : best
    );
  }
  return null;
}

export function exportFragrancesToCsv(fragrances: FragranceEntry[]): void {
  const quoteSummaryFor = (f: FragranceEntry, id: string) => {
    const q = f.pricing.retailerQuotes?.find((item) => item.retailerId === id);
    if (!q) return '';
    if (q.stockStatus === 'unavailable' || q.sellingPriceInr === null) return 'Unavailable';
    const priceStr = `₹${q.sellingPriceInr}`;
    return q.stockStatus === 'sold_out' ? `${priceStr} (Sold Out)` : `${priceStr} (In Stock)`;
  };

  const headers = [
    'Name',
    'Brand',
    'Status',
    'Favorite',
    'Concentration',
    'Bottle Size',
    'Category',
    'Release Info',
    'Top Notes',
    'Heart Notes',
    'Base Notes',
    'Best Seasons',
    'Best Time of Day',
    'Suitable Occasions',
    'Best Price Retailer',
    'Best Selling Price (INR)',
    'Original MRP (INR)',
    'Availability',
    'Perfume Network India',
    'Second Theory',
    'Fragdiction',
    'Whiff Culture',
    'Price Last Checked',
    'My Rating (/10)',
    'Sweetness (1-10)',
    'Freshness (1-10)',
    'Projection',
    'Longevity',
    'First Spray Impression',
    'Dry-Down Experience',
    'Overall Feeling',
    'Best Occasion For Me',
    'Best Weather For Me',
    'What I Liked',
    'What I Disliked',
    'Would Purchase',
    'Would Recommend',
    'Personal Notes',
    'Review Date',
  ];

  const escapeCell = (val: unknown) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = fragrances.map((f) => [
    f.name,
    f.brand,
    getCollectionStatusLabel(f.collectionStatus),
    f.isFavorite ? 'Yes' : 'No',
    f.concentration,
    f.bottleSize,
    f.category,
    f.releaseInfo,
    f.notes.top.join(', '),
    f.notes.heart.join(', '),
    f.notes.base.join(', '),
    getBestSeasonsList(f).join(', '),
    f.bestTimeOfDay.join(', '),
    f.occasions.join(', '),
    f.pricing.retailerName,
    f.pricing.sellingPriceInr ?? 'Unavailable',
    f.pricing.originalPriceInr ?? '',
    getStockLabel(f.pricing.stockStatus),
    quoteSummaryFor(f, 'perfume_network'),
    quoteSummaryFor(f, 'second_theory'),
    quoteSummaryFor(f, 'fragdiction'),
    quoteSummaryFor(f, 'whiff_culture'),
    f.pricing.lastChecked,
    f.review.personalRating ?? '',
    f.review.sweetnessLevel ?? '',
    f.review.freshnessLevel ?? '',
    f.review.projection,
    f.review.longevity,
    f.review.firstSprayImpression,
    f.review.dryDownExperience,
    f.review.overallFeeling,
    f.review.bestOccasionForMe,
    f.review.bestWeatherForMe,
    f.review.finalThoughts.liked,
    f.review.finalThoughts.disliked,
    f.review.finalThoughts.wouldPurchase,
    f.review.finalThoughts.wouldRecommend,
    f.review.personalNotes,
    f.review.reviewDate,
  ]);

  const csvContent =
    '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `scent-journal-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(fragrances: FragranceEntry[]): void {
  const payload = {
    app: 'Scent Journal',
    exportedAt: new Date().toISOString(),
    version: 1,
    fragrances,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `scent-journal-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
