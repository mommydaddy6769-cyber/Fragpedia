/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CollectionStatus = 'owned' | 'tested' | 'sampled' | 'wishlist';
export type SeasonRating = 'ideal' | 'suitable' | 'avoid' | 'unrated';
export type ProjectionLevel = '' | 'Weak' | 'Moderate' | 'Strong' | 'Very strong';
export type StockStatus = 'in_stock' | 'sold_out' | 'unavailable';
export type RetailerId =
  | 'belvish'
  | 'perfume_palace'
  | 'myntra'
  | 'perfume_network'
  | 'second_theory'
  | 'fragdiction'
  | 'web_seller';
export type PriceSource = RetailerId | 'manual' | 'unavailable';

export interface RetailerPriceQuote {
  retailerId: RetailerId;
  retailerName: string;
  sellingPriceInr: number | null;
  originalPriceInr: number | null;
  bottleSize: string;
  stockStatus: StockStatus;
  productUrl: string;
  lastChecked: string;
}

export interface FragranceNotes {
  top: string[];
  heart: string[];
  base: string[];
}

export interface SeasonProfile {
  summer: SeasonRating;
  winter: SeasonRating;
  spring: SeasonRating;
  autumnMonsoon: SeasonRating;
}

export interface WeatherSuitability {
  hotWeather: string;
  coldWeather: string;
  communityNote: string;
  editorialNote: string;
}

export interface IndianPricing {
  primarySource: PriceSource;
  retailerName: string;
  sellingPriceInr: number | null;
  originalPriceInr: number | null;
  bottleSize: string;
  stockStatus: StockStatus;
  productUrl: string;
  fallbackChecked: boolean;
  lastChecked: string;
  retailerQuotes?: RetailerPriceQuote[];
}

export interface FragranceSources {
  fragranticaUrl: string;
  fragranticaVerified: boolean;
  belvishUrl?: string;
  perfumePalaceUrl?: string;
  myntraUrl?: string;
  perfumeNetworkUrl: string;
  secondTheoryUrl?: string;
  fragdictionUrl?: string;
  noteSourceLabel: string;
}

export interface FinalThoughts {
  liked: string;
  disliked: string;
  wouldPurchase: '' | 'Yes' | 'No' | 'Decant First' | 'Undecided';
  wouldRecommend: '' | 'Yes' | 'No' | 'Situational' | 'Undecided';
}

export interface PersonalReview {
  firstSprayImpression: string;
  dryDownExperience: string;
  overallFeeling: string;
  sweetnessLevel: number | null;
  freshnessLevel: number | null;
  projection: ProjectionLevel;
  longevity: string;
  bestOccasionForMe: string;
  bestWeatherForMe: string;
  finalThoughts: FinalThoughts;
  personalRating: number | null;
  reviewDate: string;
  personalNotes: string;
}

export interface FragranceEntry {
  id: string;
  ownerId: string;
  name: string;
  brand: string;
  imageUrl: string;
  concentration: string;
  bottleSize: string;
  category: string;
  releaseInfo: string;
  collectionStatus: CollectionStatus;
  isFavorite: boolean;
  notes: FragranceNotes;
  seasons: SeasonProfile;
  bestTimeOfDay: string[];
  occasions: string[];
  weatherSuitability: WeatherSuitability;
  pricing: IndianPricing;
  sources: FragranceSources;
  review: PersonalReview;
  addedOrder: number;
  createdAt?: any;
  updatedAt?: any;
}

export type ActiveTab =
  | 'dashboard'
  | 'collection'
  | 'compare'
  | 'journal'
  | 'sources'
  | 'wardrobe'
  | 'alerts'
  | 'analytics'
  | 'community'
  | 'dupes'
  | 'descriptions'
  | 'detail';
