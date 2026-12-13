/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FragranceEntry, PersonalReview, SeasonRating } from '../../types';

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

export type NoteCategory = 'citrus' | 'spice' | 'floral' | 'wood' | 'gourmand' | 'tea' | 'amber';

export function classifyNoteCategory(note: string): NoteCategory {
  const lower = note.toLowerCase();
  if (/(bergamot|lemon|orange|grapefruit|lime|mandarin|yuzu|citron|pineapple|apple|fruit)/.test(lower)) {
    return 'citrus';
  }
  if (/(cinnamon|cardamom|ginger|pepper|saffron|nutmeg|clove|spice)/.test(lower)) {
    return 'spice';
  }
  if (/(floral|flower|blossom|neroli|jasmine|rose|iris|lavender|geranium)/.test(lower)) {
    return 'floral';
  }
  if (/(tea|petitgrain|green|mint|basil|sage)/.test(lower)) {
    return 'tea';
  }
  if (/(vanilla|praline|coffee|caramel|tonka|cocoa|chocolate|sugar|honey)/.test(lower)) {
    return 'gourmand';
  }
  if (/(birch|oakmoss|wood|cedar|sandalwood|vetiver|patchouli|oud|guaiac)/.test(lower)) {
    return 'wood';
  }
  return 'amber';
}

const NOTE_IMAGE_MAP: Record<string, string> = {
  amber: '/notes/amber.jpg',
  ambergris: '/notes/ambergris.jpg',
  ambroxan: '/notes/ambroxan.jpg',
  apple: '/notes/apple.jpg',
  'green apple': '/notes/apple.jpg',
  'red apple': '/notes/apple.jpg',
  benzoin: '/notes/benzoin.jpg',
  bergamot: '/notes/bergamot.jpg',
  'calabrian bergamot': '/notes/bergamot.jpg',
  birch: '/notes/birch.jpg',
  'black pepper': '/notes/black-pepper.jpg',
  'black tea': '/notes/black-tea.jpg',
  'chinese black tea': '/notes/black-tea.jpg',
  tea: '/notes/black-tea.jpg',
  'candied fruits': '/notes/candied-fruits.jpg',
  'candied fruit': '/notes/candied-fruits.jpg',
  cardamom: '/notes/cardamom.jpg',
  'guatemalan cardamom': '/notes/cardamom.jpg',
  cedar: '/notes/cedar.jpg',
  cedarwood: '/notes/cedar.jpg',
  'virginia cedar': '/notes/cedar.jpg',
  'atlas cedar': '/notes/cedar.jpg',
  cinnamon: '/notes/cinnamon.jpg',
  'ceylon cinnamon': '/notes/cinnamon.jpg',
  coffee: '/notes/coffee.jpg',
  'arabic coffee': '/notes/coffee.jpg',
  qahwa: '/notes/coffee.jpg',
  elemi: '/notes/elemi.jpg',
  'elemi resin': '/notes/elemi.jpg',
  ginger: '/notes/ginger.jpg',
  'nigerian ginger': '/notes/ginger.jpg',
  'guaiac wood': '/notes/guaiac-wood.jpg',
  guaiac: '/notes/guaiac-wood.jpg',
  honey: '/notes/honey.jpg',
  iris: '/notes/iris.jpg',
  orris: '/notes/iris.jpg',
  jasmine: '/notes/jasmine.jpg',
  lavender: '/notes/lavender.jpg',
  leather: '/notes/leather.jpg',
  lemon: '/notes/lemon.jpg',
  'amalfi lemon': '/notes/lemon.jpg',
  'sicilian lemon': '/notes/lemon.jpg',
  mint: '/notes/mint.jpg',
  peppermint: '/notes/mint.jpg',
  musk: '/notes/musk.jpg',
  'white musk': '/notes/musk.jpg',
  neroli: '/notes/neroli.jpg',
  'tunisian neroli': '/notes/neroli.jpg',
  oakmoss: '/notes/oakmoss.jpg',
  moss: '/notes/oakmoss.jpg',
  olibanum: '/notes/olibanum.jpg',
  frankincense: '/notes/olibanum.jpg',
  incense: '/notes/olibanum.jpg',
  'orange blossom': '/notes/orange-blossom.jpg',
  orange: '/notes/orange.jpg',
  'sicilian orange': '/notes/orange.jpg',
  'blood orange': '/notes/orange.jpg',
  mandarin: '/notes/orange.jpg',
  'mandarin orange': '/notes/orange.jpg',
  oud: '/notes/oud.jpg',
  agarwood: '/notes/oud.jpg',
  patchouli: '/notes/patchouli.jpg',
  petitgrain: '/notes/petitgrain.jpg',
  pineapple: '/notes/pineapple.jpg',
  'pink pepper': '/notes/pink-pepper.jpg',
  praline: '/notes/praline.jpg',
  rose: '/notes/rose.jpg',
  'damask rose': '/notes/rose.jpg',
  saffron: '/notes/saffron.jpg',
  sandalwood: '/notes/sandalwood.jpg',
  tobacco: '/notes/tobacco.jpg',
  'tonka bean': '/notes/tonka-bean.jpg',
  tonka: '/notes/tonka-bean.jpg',
  vanilla: '/notes/vanilla.jpg',
  'bourbon vanilla': '/notes/vanilla.jpg',
  'madagascar vanilla': '/notes/vanilla.jpg',
  vetiver: '/notes/vetiver.jpg',
  'white flowers': '/notes/white-flowers.jpg',
  'white floral': '/notes/white-flowers.jpg',
  'white blossoms': '/notes/white-flowers.jpg',
};

const NOTE_KEYWORD_FALLBACKS: Array<[string, string]> = [
  ['orange blossom', '/notes/orange-blossom.jpg'],
  ['black tea', '/notes/black-tea.jpg'],
  ['black pepper', '/notes/black-pepper.jpg'],
  ['pink pepper', '/notes/pink-pepper.jpg'],
  ['candied fruit', '/notes/candied-fruits.jpg'],
  ['white flower', '/notes/white-flowers.jpg'],
  ['guaiac', '/notes/guaiac-wood.jpg'],
  ['tonka', '/notes/tonka-bean.jpg'],
  ['ambroxan', '/notes/ambroxan.jpg'],
  ['ambergris', '/notes/ambergris.jpg'],
  ['bergamot', '/notes/bergamot.jpg'],
  ['cinnamon', '/notes/cinnamon.jpg'],
  ['cardamom', '/notes/cardamom.jpg'],
  ['vanilla', '/notes/vanilla.jpg'],
  ['pineapple', '/notes/pineapple.jpg'],
  ['petitgrain', '/notes/petitgrain.jpg'],
  ['sandalwood', '/notes/sandalwood.jpg'],
  ['patchouli', '/notes/patchouli.jpg'],
  ['frankincense', '/notes/olibanum.jpg'],
  ['olibanum', '/notes/olibanum.jpg'],
  ['oakmoss', '/notes/oakmoss.jpg'],
  ['lavender', '/notes/lavender.jpg'],
  ['jasmine', '/notes/jasmine.jpg'],
  ['benzoin', '/notes/benzoin.jpg'],
  ['praline', '/notes/praline.jpg'],
  ['saffron', '/notes/saffron.jpg'],
  ['tobacco', '/notes/tobacco.jpg'],
  ['vetiver', '/notes/vetiver.jpg'],
  ['ginger', '/notes/ginger.jpg'],
  ['coffee', '/notes/coffee.jpg'],
  ['neroli', '/notes/neroli.jpg'],
  ['orange', '/notes/orange.jpg'],
  ['lemon', '/notes/lemon.jpg'],
  ['apple', '/notes/apple.jpg'],
  ['birch', '/notes/birch.jpg'],
  ['cedar', '/notes/cedar.jpg'],
  ['elemi', '/notes/elemi.jpg'],
  ['honey', '/notes/honey.jpg'],
  ['leather', '/notes/leather.jpg'],
  ['amber', '/notes/amber.jpg'],
  ['musk', '/notes/musk.jpg'],
  ['mint', '/notes/mint.jpg'],
  ['rose', '/notes/rose.jpg'],
  ['iris', '/notes/iris.jpg'],
  ['oud', '/notes/oud.jpg'],
];

export function getNoteImageUrl(noteName: string): string | null {
  const normalized = noteName.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;
  if (NOTE_IMAGE_MAP[normalized]) {
    return NOTE_IMAGE_MAP[normalized];
  }
  for (const [keyword, path] of NOTE_KEYWORD_FALLBACKS) {
    if (normalized.includes(keyword)) {
      return path;
    }
  }
  return null;
}

export function isDiagramNoteImage(noteName: string): boolean {
  const normalized = noteName.trim().toLowerCase();
  return normalized.includes('ambroxan');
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
