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

export function expandSearchAliases(normalizedQuery: string): string {
  return normalizedQuery
    .replace(/\bazzaro\s+tmw\b/g, 'azzaro the most wanted')
    .replace(/\btmw\b/g, 'the most wanted')
    .replace(/\bswyi\b/g, 'stronger with you intensely')
    .replace(/\bswya\b/g, 'stronger with you absolutely')
    .replace(/\bswy\b/g, 'stronger with you')
    .replace(/\blmlp\b/g, 'le male le parfum')
    .replace(/\blme\b/g, 'le male elixir')
    .replace(/\blblp\b/g, 'le beau le parfum')
    .replace(/\blndl\b/g, 'la nuit de l homme')
    .replace(/\bjpg\b/g, 'jean paul gaultier')
    .replace(/\bysl\b/g, 'yves saint laurent')
    .replace(/\badg\b/g, 'acqua di gio')
    .replace(/\bbdc\b/g, 'bleu de chanel')
    .replace(/\bcdnim\b/g, 'club de nuit intense man')
    .replace(/\bcdns\b/g, 'club de nuit sillage')
    .replace(/\bpdm\b/g, 'parfums de marly')
    .replace(/\bmfk\b/g, 'maison francis kurkdjian')
    .replace(/\bbr\s*540\b/g, 'baccarat rouge 540')
    .replace(/\bdhi\b/g, 'dior homme intense')
    .replace(/\bdhp\b/g, 'dior homme parfum')
    .replace(/\bdhs\b/g, 'dior homme sport')
    .replace(/\bsnoi\b/g, 'supremacy not only intense')
    .replace(/\bsce\b/g, 'supremacy collectors edition')
    .replace(/\btf\b/g, 'tom ford')
    .replace(/\s+/g, ' ')
    .trim();
}

// Levenshtein distance for fuzzy matching
function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = Array.from({ length: b.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      const cost = a[j - 1] === b[i - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,     // deletion
        matrix[i][j - 1] + 1,     // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }
  return matrix[b.length][a.length];
}

function fuzzyMatch(haystack: string, needle: string, maxDistance: number = 2): boolean {
  if (haystack.includes(needle)) return true;
  const haystackWords = haystack.split(/\s+/);
  for (const word of haystackWords) {
    if (word.length < 3) continue;
    if (levenshteinDistance(word, needle) <= maxDistance) return true;
  }
  return false;
}

export function matchesFragranceSearch(fragrance: FragranceEntry, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  const expandedQuery = expandSearchAliases(normalizedQuery);
  const tokens = expandedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  // Build searchable haystack with weighted fields
  const searchFields = [
    { text: fragrance.brand, weight: 3 },
    { text: fragrance.name, weight: 3 },
    { text: fragrance.category, weight: 2 },
    { text: fragrance.concentration, weight: 1 },
    { text: fragrance.releaseInfo, weight: 1 },
    ...fragrance.notes.top.map((n) => ({ text: n, weight: 3 })),
    ...fragrance.notes.heart.map((n) => ({ text: n, weight: 3 })),
    ...fragrance.notes.base.map((n) => ({ text: n, weight: 3 })),
    ...fragrance.occasions.map((o) => ({ text: o, weight: 1 })),
    ...fragrance.bestTimeOfDay.map((t) => ({ text: t, weight: 1 })),
    { text: fragrance.pricing.retailerName, weight: 1 },
    { text: fragrance.review.bestOccasionForMe, weight: 1 },
    { text: fragrance.review.bestWeatherForMe, weight: 1 },
  ];

  const haystack = normalizeSearchText(
    searchFields
      .filter((f) => f.text)
      .flatMap((f) => Array(f.weight).fill(f.text))
      .join(' ')
  );

  // All tokens must match (exact or fuzzy)
  return tokens.every((token) => {
    if (haystack.includes(token)) return true;
    // Fuzzy match for tokens >= 4 chars (typo tolerance)
    if (token.length >= 4) return fuzzyMatch(haystack, token, 2);
    return false;
  });
}

/** Returns a relevance score for ranking (higher = more relevant) */
export function getSearchRelevance(fragrance: FragranceEntry, query: string): number {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return 0;
  const expandedQuery = expandSearchAliases(normalizedQuery);
  const tokens = expandedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;

  let score = 0;
  const checkField = (text: string, weight: number, exactBonus = 2, partialBonus = 1) => {
    if (!text) return;
    const normalized = normalizeSearchText(text);
    for (const token of tokens) {
      if (normalized === token) score += weight * exactBonus;
      else if (normalized.includes(token)) score += weight * partialBonus;
      else if (token.length >= 4 && fuzzyMatch(normalized, token)) score += weight * 0.5;
    }
  };

  checkField(fragrance.name, 10, 3, 2);
  checkField(fragrance.brand, 8, 3, 2);
  checkField(fragrance.category, 5, 2, 1);
  checkField(fragrance.concentration, 3, 2, 1);

  [...fragrance.notes.top, ...fragrance.notes.heart, ...fragrance.notes.base].forEach(note =>
    checkField(note, 6, 2, 1.5)
  );

  fragrance.occasions.forEach(o => checkField(o, 3, 2, 1));
  fragrance.bestTimeOfDay.forEach(t => checkField(t, 2, 2, 1));
  checkField(fragrance.review.bestOccasionForMe, 3, 2, 1);
  checkField(fragrance.review.bestWeatherForMe, 3, 2, 1);

  // Boost if user has reviewed/rated it
  if (fragrance.review.personalRating !== null) score *= 1.1;
  if (isFragranceReviewed(fragrance.review)) score *= 1.05;

  return score;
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
      accentText: 'text-gold-500',
      accentBorder: 'border-gold-500/30',
      accentBg: 'bg-[#1B202B]',
      barHex: 'var(--color-gold-500)',
    };
  }

  if (/(citrus|tea|neroli|lemon|bergamot|petitgrain|aquatic|marine|mint|fresh|sport)/.test(signature)) {
    return {
      id: 'citrus',
      label: 'Citrus & Botanical',
      accentText: 'text-[#83B9AE]',
      accentBorder: 'border-[#83B9AE]/30',
      accentBg: 'bg-[#1B202B]',
      barHex: '#83B9AE',
    };
  }

  if (/(rose|jasmine|iris|tuberose|floral|crimson|cherry|plum|scandal)/.test(signature)) {
    return {
      id: 'floral',
      label: 'Floral & Couture',
      accentText: 'text-gold-500',
      accentBorder: 'border-gold-500/30',
      accentBg: 'bg-[#1B202B]',
      barHex: 'var(--color-gold-500)',
    };
  }

  return {
    id: 'chypre',
    label: 'Woody & Chypre',
    accentText: 'text-[#83B9AE]',
    accentBorder: 'border-[#83B9AE]/30',
    accentBg: 'bg-[#1B202B]',
    barHex: '#83B9AE',
  };
}

export function getStatusAccentText(status: FragranceEntry['collectionStatus']): string {
  switch (status) {
    case 'owned':
      return 'text-[#64A995]';
    case 'tested':
      return 'text-gold-500';
    case 'sampled':
      return 'text-[#83B9AE]';
    case 'wishlist':
      return 'text-[#F1EEE8]';
  }
}

export type PriceTrustKind = 'live_verified' | 'last_checked' | 'sold_out' | 'unavailable';

export interface PriceTrustMeta {
  kind: PriceTrustKind;
  label: string;
  description: string;
  toneClass: string;
}

export function getPriceTrustMeta(pricing: FragranceEntry['pricing']): PriceTrustMeta {
  const today = new Date().toISOString().slice(0, 10);
  const hasPrice = pricing.sellingPriceInr !== null && pricing.sellingPriceInr > 0;
  const isManual = pricing.primarySource === 'manual';
  const hasProductLink = Boolean(pricing.productUrl && pricing.productUrl.trim());
  const isFreshToday = Boolean(pricing.lastChecked && pricing.lastChecked >= today);

  if (pricing.stockStatus === 'in_stock' && hasPrice) {
    if (!isManual && isFreshToday && hasProductLink) {
      return {
        kind: 'live_verified',
        label: 'Live Verified Price',
        description: `Checked today (${pricing.lastChecked}) with active stock and product link.`,
        toneClass: 'text-[#64A995]',
      };
    }
    return {
      kind: 'last_checked',
      label: isManual ? 'Manual Logged Price' : 'Last Checked Price',
      description: pricing.lastChecked
        ? `Stored quote from ${pricing.lastChecked}; re-check to confirm current store stock.`
        : 'Stored historical price; run live check for today’s availability.',
      toneClass: 'text-[#83B9AE]',
    };
  }

  if (pricing.stockStatus === 'sold_out') {
    return {
      kind: 'sold_out',
      label: 'Sold Out',
      description: pricing.lastChecked
        ? `Confirmed sold out as of ${pricing.lastChecked}.`
        : 'Confirmed out of stock at checked sellers.',
      toneClass: 'text-error-500',
    };
  }

  if (hasPrice) {
    return {
      kind: 'last_checked',
      label: 'Reference Price · Stock Unconfirmed',
      description: pricing.lastChecked
        ? `Price reference from ${pricing.lastChecked}; open retailer link to confirm current stock.`
        : 'Reference price only; open retailer link to confirm current stock.',
      toneClass: 'text-gold-500',
    };
  }

  return {
    kind: 'unavailable',
    label: 'Price Unavailable',
    description:
      'No verified live retail price available across checked Indian stores.',
    toneClass: 'text-ash-400',
  };
}

export interface JournalCompletionMeta {
  stage1Done: boolean;
  stage2Done: boolean;
  stage3Done: boolean;
  stage4Done: boolean;
  completedCount: number;
  percent: number;
}

export function getJournalCompletion(review: PersonalReview): JournalCompletionMeta {
  const stage1Done = Boolean(review.firstSprayImpression.trim() || review.overallFeeling.trim());
  const stage2Done = Boolean(
    review.dryDownExperience.trim() || review.projection || review.longevity.trim()
  );
  const stage3Done = Boolean(
    review.sweetnessLevel !== null ||
      review.freshnessLevel !== null ||
      review.bestOccasionForMe.trim() ||
      review.bestWeatherForMe.trim()
  );
  const stage4Done = Boolean(
    review.personalRating !== null ||
      review.finalThoughts.liked.trim() ||
      review.finalThoughts.disliked.trim() ||
      review.finalThoughts.wouldPurchase ||
      review.finalThoughts.wouldRecommend ||
      review.personalNotes.trim()
  );
  const completedCount = [stage1Done, stage2Done, stage3Done, stage4Done].filter(Boolean).length;
  return {
    stage1Done,
    stage2Done,
    stage3Done,
    stage4Done,
    completedCount,
    percent: Math.round((completedCount / 4) * 100),
  };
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
  'watery notes': '/notes/sea-water.jpg',
  'water notes': '/notes/sea-water.jpg',
  'aquatic notes': '/notes/sea-water.jpg',
  aquatic: '/notes/sea-water.jpg',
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
  ['watery notes', '/notes/sea-water.jpg'],
  ['water notes', '/notes/sea-water.jpg'],
  ['water lily', '/notes/water-lily.jpg'],
  ['black tea', '/notes/black-tea.jpg'],
  ['fig leaf', '/notes/fig-leaf.jpg'],
  ['sea water', '/notes/sea-water.jpg'],
  ['sea notes', '/notes/sea-water.jpg'],
  ['aquatic', '/notes/sea-water.jpg'],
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

const wordBoundaryRegexCache = new Map<string, RegExp>();
function matchesWholeNoteKeyword(text: string, keyword: string): boolean {
  let re = wordBoundaryRegexCache.get(keyword);
  if (!re) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
    wordBoundaryRegexCache.set(keyword, re);
  }
  return re.test(text);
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
    if (matchesWholeNoteKeyword(rawNormalized, keyword)) {
      return path;
    }
  }

  for (const key of getSortedFragranticaKeys()) {
    if (matchesWholeNoteKeyword(rawNormalized, key)) {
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

const TIER_1_SELLERS = new Set(['belvish', 'perfume_palace', 'myntra']);

export function getBestQuoteFromPricing(pricing: FragranceEntry['pricing']) {
  const quotes = pricing.retailerQuotes || [];
  const inStockWithPrice = quotes.filter(
    (q) => q.stockStatus === 'in_stock' && q.sellingPriceInr !== null && q.sellingPriceInr > 0
  );
  if (inStockWithPrice.length > 0) {
    const tier1 = inStockWithPrice.filter((q) => TIER_1_SELLERS.has(q.retailerId));
    const pool = tier1.length > 0 ? tier1 : inStockWithPrice;
    return pool.reduce((best, cur) =>
      (cur.sellingPriceInr ?? Infinity) < (best.sellingPriceInr ?? Infinity) ? cur : best
    );
  }
  const unconfirmedPriced = quotes.filter(
    (q) => q.stockStatus === 'unavailable' && q.sellingPriceInr !== null && q.sellingPriceInr > 0
  );
  if (unconfirmedPriced.length > 0) {
    return unconfirmedPriced.reduce((best, cur) =>
      (cur.sellingPriceInr ?? Infinity) < (best.sellingPriceInr ?? Infinity) ? cur : best
    );
  }
  const soldOutWithPrice = quotes.filter(
    (q) => q.stockStatus === 'sold_out' && q.sellingPriceInr !== null && q.sellingPriceInr > 0
  );
  if (soldOutWithPrice.length > 0) {
    const tier1Sold = soldOutWithPrice.filter((q) => TIER_1_SELLERS.has(q.retailerId));
    const pool = tier1Sold.length > 0 ? tier1Sold : soldOutWithPrice;
    return pool.reduce((best, cur) =>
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
    'Belvish',
    'Perfume Palace',
    'Myntra',
    'Perfume Network India',
    'Second Theory',
    'Fragdiction',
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
    quoteSummaryFor(f, 'belvish'),
    quoteSummaryFor(f, 'perfume_palace'),
    quoteSummaryFor(f, 'myntra'),
    quoteSummaryFor(f, 'perfume_network'),
    quoteSummaryFor(f, 'second_theory'),
    quoteSummaryFor(f, 'fragdiction'),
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
  link.download = `fragpedia-comparison-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(fragrances: FragranceEntry[]): void {
  const payload = {
    app: 'Fragpedia',
    exportedAt: new Date().toISOString(),
    version: 1,
    fragrances,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fragpedia-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
