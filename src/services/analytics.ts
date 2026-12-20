/**
 * Advanced Analytics - Collection insights, value tracking, note analysis
 */

export interface CollectionAnalytics {
  overview: CollectionOverview;
  brandDistribution: BrandStat[];
  categoryDistribution: CategoryStat[];
  noteFrequency: NoteStat[];
  priceAnalysis: PriceAnalysis;
  seasonCoverage: SeasonCoverage;
  ratingDistribution: RatingStat[];
  acquisitionTimeline: TimelinePoint[];
  dupeAnalysis: DupeAnalytics;
  gaps: CollectionGap[];
}

export interface CollectionOverview {
  totalFragrances: number;
  totalValue: number;
  totalSpent: number;
  avgPrice: number;
  avgRating: number;
  fullBottles: number;
  decants: number;
  samples: number;
  wishlist: number;
  reviewedCount: number;
  uniqueBrands: number;
  uniqueCategories: number;
  mostExpensive: { name: string; brand: string; price: number } | null;
  bestRated: { name: string; brand: string; rating: number } | null;
  oldestInCollection: { name: string; brand: string; addedAt: number } | null;
  newestInCollection: { name: string; brand: string; addedAt: number } | null;
}

export interface BrandStat {
  brand: string;
  count: number;
  totalValue: number;
  avgPrice: number;
  avgRating: number;
  percentage: number;
  topFragrance: string;
}

export interface CategoryStat {
  category: string;
  count: number;
  percentage: number;
  avgPrice: number;
  avgRating: number;
  topNotes: string[];
}

export interface NoteStat {
  note: string;
  count: number;
  percentage: number;
  layer: 'top' | 'heart' | 'base';
  avgPrice: number;
  topFragrances: string[];
}

export interface PriceAnalysis {
  distribution: { range: string; count: number; percentage: number }[];
  byCategory: { category: string; avg: number; min: number; max: number }[];
  byBrand: { brand: string; avg: number; min: number; max: number }[];
  valueTrend: { month: string; value: number; count: number }[];
  retailerComparison: { retailer: string; avgPrice: number; count: number }[];
}

export interface SeasonCoverage {
  spring: { count: number; ideal: number; suitable: number; percentage: number };
  summer: { count: number; ideal: number; suitable: number; percentage: number };
  autumnMonsoon: { count: number; ideal: number; suitable: number; percentage: number };
  winter: { count: number; ideal: number; suitable: number; percentage: number };
  gaps: string[]; // Seasons with < 2 ideal fragrances
}

export interface RatingStat {
  rating: number; // 0-10
  count: number;
  percentage: number;
}

export interface TimelinePoint {
  date: string; // YYYY-MM
  added: number;
  spent: number;
  cumulativeValue: number;
  cumulativeCount: number;
}

export interface DupeAnalytics {
  totalDupePairs: number;
  potentialSavings: number; // If bought dupes instead of originals
  dupePairs: Array<{
    original: string;
    dupe: string;
    similarity: number;
    priceDiff: number;
  }>;
}

export interface CollectionGap {
  type: 'season' | 'occasion' | 'category' | 'price_range' | 'note' | 'projection' | 'longevity';
  description: string;
  severity: 'high' | 'medium' | 'low';
  suggestions: string[]; // Fragrance names to fill gap
}

const PRICE_RANGES = [
  { min: 0, max: 2000, label: 'Under ₹2K' },
  { min: 2000, max: 5000, label: '₹2K - ₹5K' },
  { min: 5000, max: 10000, label: '₹5K - ₹10K' },
  { min: 10000, max: 20000, label: '₹10K - ₹20K' },
  { min: 20000, max: 50000, label: '₹20K - ₹50K' },
  { min: 50000, max: Infinity, label: 'Above ₹50K' },
];

export function generateCollectionAnalytics(fragrances: any[]): CollectionAnalytics {
  const owned = fragrances.filter(f => f.collectionStatus !== 'wishlist');
  const reviewed = owned.filter(f => f.review.personalRating !== null);

  // Overview
  const totalValue = owned.reduce((sum, f) => sum + (f.pricing.sellingPriceInr || 0), 0);
  const totalSpent = owned.reduce((sum, f) => sum + (f.pricing.sellingPriceInr || 0), 0); // Simplified
  const ratings = reviewed.map(f => f.review.personalRating!).filter(r => r !== null);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

  const sortedByPrice = [...owned].sort((a, b) => (b.pricing.sellingPriceInr || 0) - (a.pricing.sellingPriceInr || 0));
  const sortedByRating = [...reviewed].sort((a, b) => (b.review.personalRating || 0) - (a.review.personalRating || 0));
  const sortedByDate = [...owned].sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));

  const overview: CollectionOverview = {
    totalFragrances: owned.length,
    totalValue,
    totalSpent,
    avgPrice: owned.length ? totalValue / owned.length : 0,
    avgRating,
    fullBottles: owned.filter(f => f.collectionStatus === 'full').length,
    decants: owned.filter(f => f.collectionStatus === 'decant').length,
    samples: owned.filter(f => f.collectionStatus === 'sample').length,
    wishlist: fragrances.filter(f => f.collectionStatus === 'wishlist').length,
    reviewedCount: reviewed.length,
    uniqueBrands: new Set(owned.map(f => f.brand)).size,
    uniqueCategories: new Set(owned.map(f => f.category)).size,
    mostExpensive: sortedByPrice[0] ? { name: sortedByPrice[0].name, brand: sortedByPrice[0].brand, price: sortedByPrice[0].pricing.sellingPriceInr } : null,
    bestRated: sortedByRating[0] ? { name: sortedByRating[0].name, brand: sortedByRating[0].brand, rating: sortedByRating[0].review.personalRating } : null,
    oldestInCollection: sortedByDate[0] ? { name: sortedByDate[0].name, brand: sortedByDate[0].brand, addedAt: sortedByDate[0].addedAt } : null,
    newestInCollection: sortedByDate[sortedByDate.length - 1] ? { name: sortedByDate[sortedByDate.length - 1].name, brand: sortedByDate[sortedByDate.length - 1].brand, addedAt: sortedByDate[sortedByDate.length - 1].addedAt } : null,
  };

  // Brand Distribution
  const brandMap = new Map<string, { count: number; totalValue: number; ratings: number[]; fragrances: string[] }>();
  for (const f of owned) {
    const existing = brandMap.get(f.brand) || { count: 0, totalValue: 0, ratings: [], fragrances: [] };
    existing.count++;
    existing.totalValue += f.pricing.sellingPriceInr || 0;
    if (f.review.personalRating !== null) existing.ratings.push(f.review.personalRating);
    existing.fragrances.push(f.name);
    brandMap.set(f.brand, existing);
  }

  const brandDistribution: BrandStat[] = Array.from(brandMap.entries())
    .map(([brand, data]) => ({
      brand,
      count: data.count,
      totalValue: data.totalValue,
      avgPrice: data.totalValue / data.count,
      avgRating: data.ratings.length ? data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length : 0,
      percentage: (data.count / owned.length) * 100,
      topFragrance: data.fragrances[0],
    }))
    .sort((a, b) => b.count - a.count);

  // Category Distribution
  const categoryMap = new Map<string, { count: number; totalValue: number; ratings: number[]; notes: string[] }>();
  for (const f of owned) {
    const existing = categoryMap.get(f.category) || { count: 0, totalValue: 0, ratings: [], notes: [] };
    existing.count++;
    existing.totalValue += f.pricing.sellingPriceInr || 0;
    if (f.review.personalRating !== null) existing.ratings.push(f.review.personalRating);
    existing.notes.push(...f.notes.top, ...f.notes.heart, ...f.notes.base);
    categoryMap.set(f.category, existing);
  }

  const categoryDistribution: CategoryStat[] = Array.from(categoryMap.entries())
    .map(([category, data]) => {
      const noteFreq = new Map<string, number>();
      for (const note of data.notes) {
        noteFreq.set(note, (noteFreq.get(note) || 0) + 1);
      }
      const topNotes = Array.from(noteFreq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([note]) => note);

      return {
        category,
        count: data.count,
        percentage: (data.count / owned.length) * 100,
        avgPrice: data.totalValue / data.count,
        avgRating: data.ratings.length ? data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length : 0,
        topNotes,
      };
    })
    .sort((a, b) => b.count - a.count);

  // Note Frequency
  const noteMap = new Map<string, { count: number; layers: Set<string>; prices: number[]; fragrances: string[] }>();
  for (const f of owned) {
    for (const note of f.notes.top) {
      const key = note.toLowerCase();
      const existing = noteMap.get(key) || { count: 0, layers: new Set(), prices: [], fragrances: [] };
      existing.count++;
      existing.layers.add('top');
      if (f.pricing.sellingPriceInr) existing.prices.push(f.pricing.sellingPriceInr);
      existing.fragrances.push(f.name);
      noteMap.set(key, existing);
    }
    for (const note of f.notes.heart) {
      const key = note.toLowerCase();
      const existing = noteMap.get(key) || { count: 0, layers: new Set(), prices: [], fragrances: [] };
      existing.count++;
      existing.layers.add('heart');
      if (f.pricing.sellingPriceInr) existing.prices.push(f.pricing.sellingPriceInr);
      existing.fragrances.push(f.name);
      noteMap.set(key, existing);
    }
    for (const note of f.notes.base) {
      const key = note.toLowerCase();
      const existing = noteMap.get(key) || { count: 0, layers: new Set(), prices: [], fragrances: [] };
      existing.count++;
      existing.layers.add('base');
      if (f.pricing.sellingPriceInr) existing.prices.push(f.pricing.sellingPriceInr);
      existing.fragrances.push(f.name);
      noteMap.set(key, existing);
    }
  }

  const noteFrequency: NoteStat[] = Array.from(noteMap.entries())
    .filter(([, data]) => data.count >= 2) // Only notes appearing 2+ times
    .map(([note, data]) => {
      const layer: 'top' | 'heart' | 'base' = data.layers.has('base') ? 'base' : data.layers.has('heart') ? 'heart' : 'top';
      return {
        note,
        count: data.count,
        percentage: (data.count / owned.length) * 100,
        layer,
        avgPrice: data.prices.length ? data.prices.reduce((a, b) => a + b, 0) / data.prices.length : 0,
        topFragrances: [...new Set(data.fragrances)].slice(0, 3),
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 50); // Top 50 notes

  // Price Analysis
  const priceDistribution = PRICE_RANGES.map(range => {
    const count = owned.filter(f => {
      const p = f.pricing.sellingPriceInr || 0;
      return p >= range.min && p < range.max;
    }).length;
    return {
      range: range.label,
      count,
      percentage: owned.length ? (count / owned.length) * 100 : 0,
    };
  });

  const priceByCategory = categoryDistribution.map(c => ({
    category: c.category,
    avg: c.avgPrice,
    min: Math.min(...owned.filter(f => f.category === c.category).map(f => f.pricing.sellingPriceInr || Infinity)),
    max: Math.max(...owned.filter(f => f.category === c.category).map(f => f.pricing.sellingPriceInr || 0)),
  }));

  const priceByBrand = brandDistribution.slice(0, 10).map(b => ({
    brand: b.brand,
    avg: b.avgPrice,
    min: Math.min(...owned.filter(f => f.brand === b.brand).map(f => f.pricing.sellingPriceInr || Infinity)),
    max: Math.max(...owned.filter(f => f.brand === b.brand).map(f => f.pricing.sellingPriceInr || 0)),
  }));

  // Value trend (last 12 months)
  const now = new Date();
  const valueTrend: TimelinePoint[] = [];
  let cumulativeValue = 0;
  let cumulativeCount = 0;

  for (let i = 11; i >= 0; i--) {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthStr = monthDate.toISOString().slice(0, 7);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

    const monthFragrances = owned.filter(f => {
      const added = f.addedAt ? new Date(f.addedAt) : null;
      return added && added >= monthDate && added < nextMonth;
    });

    const monthValue = monthFragrances.reduce((sum, f) => sum + (f.pricing.sellingPriceInr || 0), 0);
    cumulativeValue += monthValue;
    cumulativeCount += monthFragrances.length;

    valueTrend.push({
      date: monthStr,
      added: monthFragrances.length,
      spent: monthValue,
      cumulativeValue,
      cumulativeCount,
    });
  }

  // Retailer comparison
  const retailerMap = new Map<string, { total: number; count: number }>();
  for (const f of owned) {
    if (f.pricing.retailerName && f.pricing.sellingPriceInr) {
      const existing = retailerMap.get(f.pricing.retailerName) || { total: 0, count: 0 };
      existing.total += f.pricing.sellingPriceInr;
      existing.count++;
      retailerMap.set(f.pricing.retailerName, existing);
    }
    for (const quote of f.pricing.retailerQuotes || []) {
      if (quote.sellingPriceInr) {
        const existing = retailerMap.get(quote.retailerName) || { total: 0, count: 0 };
        existing.total += quote.sellingPriceInr;
        existing.count++;
        retailerMap.set(quote.retailerName, existing);
      }
    }
  }

  const retailerComparison = Array.from(retailerMap.entries())
    .map(([retailer, data]) => ({
      retailer,
      avgPrice: data.total / data.count,
      count: data.count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const priceAnalysis: PriceAnalysis = {
    distribution: priceDistribution,
    byCategory: priceByCategory,
    byBrand: priceByBrand,
    valueTrend: valueTrend.map(t => ({ month: t.date, value: t.cumulativeValue, count: t.cumulativeCount })),
    retailerComparison,
  };

  // Season Coverage
  const seasons: SeasonCoverage = {
    spring: { count: 0, ideal: 0, suitable: 0, percentage: 0 },
    summer: { count: 0, ideal: 0, suitable: 0, percentage: 0 },
    autumnMonsoon: { count: 0, ideal: 0, suitable: 0, percentage: 0 },
    winter: { count: 0, ideal: 0, suitable: 0, percentage: 0 },
    gaps: [],
  };

  for (const season of ['spring', 'summer', 'autumnMonsoon', 'winter'] as const) {
    const seasonFragrances = owned.filter(f => f.seasons[season] !== 'unrated' && f.seasons[season] !== 'avoid');
    const ideal = owned.filter(f => f.seasons[season] === 'ideal').length;
    const suitable = owned.filter(f => f.seasons[season] === 'suitable').length;

    seasons[season] = {
      count: seasonFragrances.length,
      ideal,
      suitable,
      percentage: owned.length ? ((ideal + suitable) / owned.length) * 100 : 0,
    };

    if (ideal < 2) {
      seasons.gaps.push(`${season.charAt(0).toUpperCase() + season.slice(1)}: only ${ideal} ideal fragrance${ideal !== 1 ? 's' : ''}`);
    }
  }

  // Rating Distribution
  const ratingDistribution: RatingStat[] = [];
  for (let r = 1; r <= 10; r++) {
    const count = reviewed.filter(f => Math.round(f.review.personalRating!) === r).length;
    ratingDistribution.push({
      rating: r,
      count,
      percentage: reviewed.length ? (count / reviewed.length) * 100 : 0,
    });
  }
  // Add unrated
  ratingDistribution.unshift({
    rating: 0,
    count: owned.length - reviewed.length,
    percentage: owned.length ? ((owned.length - reviewed.length) / owned.length) * 100 : 0,
  });

  // Acquisition Timeline (same as valueTrend but formatted)
  const acquisitionTimeline = valueTrend.map(t => ({
    date: t.date,
    added: t.added,
    spent: t.spent,
    cumulativeValue: t.cumulativeValue,
    cumulativeCount: t.cumulativeCount,
  }));

  // Dupe Analysis (simplified - would use dupeEngine)
  const dupeAnalysis: DupeAnalytics = {
    totalDupePairs: 0,
    potentialSavings: 0,
    dupePairs: [],
  };

  // Gap Analysis
  const gaps: CollectionGap[] = [];

  // Season gaps
  for (const gap of seasons.gaps) {
    gaps.push({
      type: 'season',
      description: gap,
      severity: 'high',
      suggestions: [],
    });
  }

  // Occasion gaps
  const allOccasions = ['work', 'date', 'casual', 'formal', 'party', 'wedding', 'outdoor'];
  for (const occasion of allOccasions) {
    const count = owned.filter(f => f.occasions?.includes(occasion)).length;
    if (count === 0) {
      gaps.push({
        type: 'occasion',
        description: `No fragrances marked for ${occasion}`,
        severity: 'medium',
        suggestions: [],
      });
    }
  }

  // Category gaps
  const majorCategories = ['Woody', 'Fresh', 'Amber', 'Floral', 'Aromatic', 'Citrus', 'Oriental', 'Gourmand'];
  for (const cat of majorCategories) {
    const hasCategory = owned.some(f => f.category?.toLowerCase().includes(cat.toLowerCase()));
    if (!hasCategory) {
      gaps.push({
        type: 'category',
        description: `Missing ${cat} fragrance`,
        severity: 'low',
        suggestions: [],
      });
    }
  }

  // Price range gaps
  for (const range of PRICE_RANGES) {
    const count = owned.filter(f => {
      const p = f.pricing.sellingPriceInr || 0;
      return p >= range.min && p < range.max;
    }).length;
    if (count === 0 && owned.length > 5) {
      gaps.push({
        type: 'price_range',
        description: `No fragrances in ${range.label} range`,
        severity: 'low',
        suggestions: [],
      });
    }
  }

  // Projection gaps
  const projections = ['intimate', 'moderate', 'strong', 'beast'];
  for (const proj of projections) {
    const count = owned.filter(f => f.review.projection === proj).length;
    if (count === 0) {
      gaps.push({
        type: 'projection',
        description: `No ${proj} projection fragrances`,
        severity: 'low',
        suggestions: [],
      });
    }
  }

  // Longevity gaps
  const longevities = ['poor', 'moderate', 'good', 'excellent'];
  for (const long of longevities) {
    const count = owned.filter(f => f.review.longevity === long).length;
    if (count === 0) {
      gaps.push({
        type: 'longevity',
        description: `No ${long} longevity fragrances`,
        severity: 'low',
        suggestions: [],
      });
    }
  }

  return {
    overview,
    brandDistribution,
    categoryDistribution,
    noteFrequency,
    priceAnalysis,
    seasonCoverage: seasons,
    ratingDistribution,
    acquisitionTimeline,
    dupeAnalysis,
    gaps: gaps.slice(0, 10), // Top 10 gaps
  };
}

// Export for CSV/JSON
export function exportAnalytics(analytics: CollectionAnalytics, format: 'json' | 'csv' = 'json'): string {
  if (format === 'json') {
    return JSON.stringify(analytics, null, 2);
  }

  // CSV export - simplified
  const lines = [
    'Metric,Value',
    `Total Fragrances,${analytics.overview.totalFragrances}`,
    `Total Value (INR),${analytics.overview.totalValue}`,
    `Average Price (INR),${Math.round(analytics.overview.avgPrice)}`,
    `Average Rating,${analytics.overview.avgRating.toFixed(1)}`,
    `Full Bottles,${analytics.overview.fullBottles}`,
    `Decants,${analytics.overview.decants}`,
    `Samples,${analytics.overview.samples}`,
    `Wishlist,${analytics.overview.wishlist}`,
    `Reviewed,${analytics.overview.reviewedCount}`,
    `Unique Brands,${analytics.overview.uniqueBrands}`,
    `Unique Categories,${analytics.overview.uniqueCategories}`,
    '',
    'Brand,Count,Total Value,Avg Price,Avg Rating,%',
    ...analytics.brandDistribution.map(b => `${b.brand},${b.count},${b.totalValue},${Math.round(b.avgPrice)},${b.avgRating.toFixed(1)},${b.percentage.toFixed(1)}`),
    '',
    'Category,Count,%,Avg Price,Avg Rating,Top Notes',
    ...analytics.categoryDistribution.map(c => `${c.category},${c.count},${c.percentage.toFixed(1)},${Math.round(c.avgPrice)},${c.avgRating.toFixed(1)},"${c.topNotes.join(', ')}"`),
    '',
    'Note,Count,%,Layer,Avg Price,Top Fragrances',
    ...analytics.noteFrequency.map(n => `${n.note},${n.count},${n.percentage.toFixed(1)},${n.layer},${Math.round(n.avgPrice)},"${n.topFragrances.join(', ')}"`),
  ];

  return lines.join('\n');
}