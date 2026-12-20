/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Globe, Heart, RefreshCw, Scale, Search, SlidersHorizontal, X } from 'lucide-react';
import { CollectionStatus, FragranceEntry } from '../types';
import { matchesFragranceSearch, getSearchRelevance } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { FragranceCard } from './FragranceCard';

interface CollectionViewProps {
  fragrances: FragranceEntry[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectFragrance: (f: FragranceEntry) => void;
  onToggleFavorite: (id: string) => void;
  onChangeStatus: (id: string, status: CollectionStatus) => void;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onOpenCompare: () => void;
  onAddFragrance: () => void;
  onVerifyAllNotes?: () => void;
  isVerifyingAllNotes?: boolean;
  onResearchOnline?: (query: string) => void;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  fragrances,
  searchQuery,
  onSearchChange,
  onSelectFragrance,
  onToggleFavorite,
  onChangeStatus,
  compareIds,
  onToggleCompare,
  onOpenCompare,
  onAddFragrance,
  onVerifyAllNotes,
  isVerifyingAllNotes = false,
  onResearchOnline,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | CollectionStatus>('all');
  const [seasonFilter, setSeasonFilter] = useState<'all' | 'summer' | 'winter' | 'spring' | 'autumnMonsoon'>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [maxPriceFilter, setMaxPriceFilter] = useState<string>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'order' | 'rating' | 'price_asc' | 'price_desc' | 'name' | 'relevance'>('order');

  const brands = useMemo(
    () => Array.from(new Set(fragrances.map((f) => f.brand))).sort(),
    [fragrances]
  );

  const filtered = useMemo(() => {
    let results = fragrances
      .filter((f) => {
        if (statusFilter !== 'all' && f.collectionStatus !== statusFilter) return false;
        if (favoritesOnly && !f.isFavorite) return false;
        if (brandFilter !== 'all' && f.brand !== brandFilter) return false;
        if (seasonFilter !== 'all') {
          const val = f.seasons[seasonFilter];
          if (val !== 'ideal' && val !== 'suitable') return false;
        }
        if (maxPriceFilter !== 'all') {
          const p = f.pricing.sellingPriceInr;
          if (p === null) return false;
          if (maxPriceFilter === 'under_3400' && p >= 3400) return false;
          if (maxPriceFilter === '3400_4000' && (p < 3400 || p > 4000)) return false;
          if (maxPriceFilter === 'over_4000' && p <= 4000) return false;
        }
        if (searchQuery.trim() && !matchesFragranceSearch(f, searchQuery)) {
          return false;
        }
        return true;
      });

    // When searching, default to relevance sort unless user explicitly chose another
    const effectiveSortBy = searchQuery.trim() && sortBy === 'order' ? 'relevance' : sortBy;

    results.sort((a, b) => {
      if (effectiveSortBy === 'relevance') {
        return getSearchRelevance(b, searchQuery) - getSearchRelevance(a, searchQuery);
      }
      if (effectiveSortBy === 'rating') {
        return (b.review.personalRating ?? -1) - (a.review.personalRating ?? -1);
      }
      if (effectiveSortBy === 'price_asc') {
        return (a.pricing.sellingPriceInr ?? 999999) - (b.pricing.sellingPriceInr ?? 999999);
      }
      if (effectiveSortBy === 'price_desc') {
        return (b.pricing.sellingPriceInr ?? -1) - (a.pricing.sellingPriceInr ?? -1);
      }
      if (effectiveSortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return a.addedOrder - b.addedOrder;
    });
    return results;
  }, [fragrances, statusFilter, seasonFilter, brandFilter, maxPriceFilter, favoritesOnly, searchQuery, sortBy]);

  const hasActiveFilters =
    statusFilter !== 'all' ||
    seasonFilter !== 'all' ||
    brandFilter !== 'all' ||
    maxPriceFilter !== 'all' ||
    favoritesOnly ||
    searchQuery.trim().length > 0;

  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-glass-border pb-6">
        <div>
          <p className="text-xs font-medium text-gold-500 tabular-nums">
            Personal Archive · {fragrances.length} {fragrances.length === 1 ? 'Bottle' : 'Bottles'}
          </p>
          <h1 className="font-serif text-4xl font-semibold text-ivory-100 mt-0.5">
            Fragrance Collection
          </h1>
          <p className="text-sm text-ash-400 mt-1">
            Filter by ownership, season, house, or Indian retail price range.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenCompare();
              }}
              className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-teal-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-[#97C7BD] whitespace-nowrap shrink-0"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Compare Selected ({compareIds.length})</span>
            </button>
          )}
          {onVerifyAllNotes && fragrances.length > 0 && (
            <button
              type="button"
              disabled={isVerifyingAllNotes}
              onClick={() => {
                triggerHaptic('tap');
                onVerifyAllNotes();
              }}
              className="tactile-press inline-flex items-center gap-1.5 px-3 py-2 text-ash-400 hover:text-ivory-100 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-gold-500 ${isVerifyingAllNotes ? 'animate-spin' : ''}`} />
              <span>{isVerifyingAllNotes ? 'Verifying Notes...' : 'Verify Notes'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onAddFragrance();
            }}
            className="tactile-press px-4 py-2.5 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-gold-400 whitespace-nowrap shrink-0"
          >
            Add Fragrance
          </button>
        </div>
      </div>

      {/* Unified Dark Filter Toolbar */}
      <div className="bg-obsidian-800 border border-glass-border rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-gold-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              role="searchbox"
              aria-label="Search collection by name, shorthand, brand, or notes"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, shorthand (Azzaro TMW), brand, or note..."
              className="w-full pl-10 pr-9 py-2.5 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400 focus-luxury"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  onSearchChange('');
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-ash-400 hover:text-ivory-100 hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center p-1 bg-obsidian-850 border border-glass-border rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'owned', label: 'Owned' },
                  { id: 'wishlist', label: 'Wishlist' },
                  { id: 'tested', label: 'Tested' },
                  { id: 'sampled', label: 'Sampled' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('select');
                    setStatusFilter(tab.id);
                  }}
                  className={`tactile-press px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? 'bg-gold-500 text-obsidian-900 font-semibold'
                      : 'text-ash-400 hover:text-ivory-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={favoritesOnly}
              onClick={() => {
                triggerHaptic('select');
                setFavoritesOnly((prev) => !prev);
              }}
              className={`tactile-press inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                favoritesOnly
                  ? 'bg-error-500 text-obsidian-900 border-error-500 font-semibold'
                  : 'bg-obsidian-850 text-ash-400 border-glass-border hover:text-error-500'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-obsidian-900' : ''}`} />
              <span>Favorites</span>
            </button>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-glass-border">
          <div>
            <label htmlFor="collection-season" className="block text-[11px] font-medium text-ash-400 mb-1">
              Season
            </label>
            <select
              id="collection-season"
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value as any)}
              className="w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
            >
              <option value="all">All Seasons</option>
              <option value="spring">Spring</option>
              <option value="summer">Summer</option>
              <option value="autumnMonsoon">Autumn / Monsoon</option>
              <option value="winter">Winter</option>
            </select>
          </div>

          <div>
            <label htmlFor="collection-brand" className="block text-[11px] font-medium text-ash-400 mb-1">
              House / Brand
            </label>
            <select
              id="collection-brand"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
            >
              <option value="all">All Houses</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="collection-price" className="block text-[11px] font-medium text-ash-400 mb-1">
              Indian Price Range
            </label>
            <select
              id="collection-price"
              value={maxPriceFilter}
              onChange={(e) => setMaxPriceFilter(e.target.value)}
              className="w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
            >
              <option value="all">All Prices</option>
              <option value="under_3400">Under ₹3,400</option>
              <option value="3400_4000">₹3,400 – ₹4,000</option>
              <option value="over_4000">Above ₹4,000</option>
            </select>
          </div>

          <div>
            <label htmlFor="collection-sort" className="block text-[11px] font-medium text-ash-400 mb-1">
              Sort By
            </label>
            <div className="relative">
              <SlidersHorizontal className="w-3.5 h-3.5 text-ash-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="collection-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full pl-8 pr-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
              >
                {searchQuery.trim() && <option value="relevance">Relevance (Best Match)</option>}
                <option value="order">Collection Order</option>
                <option value="rating">Personal Rating (High–Low)</option>
                <option value="price_asc">Price (Low–High)</option>
                <option value="price_desc">Price (High–Low)</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 text-xs text-ash-400">
            <span className="tabular-nums">
              Showing {filtered.length} of {fragrances.length} bottles
            </span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('subtle');
                setStatusFilter('all');
                setSeasonFilter('all');
                setBrandFilter('all');
                setMaxPriceFilter('all');
                setFavoritesOnly(false);
                onSearchChange('');
              }}
              className="text-gold-500 hover:underline font-medium"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Results Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((fragrance, idx) => (
            <FragranceCard
              key={fragrance.id}
              fragrance={fragrance}
              index={idx}
              onSelect={onSelectFragrance}
              onToggleFavorite={onToggleFavorite}
              onChangeStatus={onChangeStatus}
              isSelectedForCompare={compareIds.includes(fragrance.id)}
              onToggleCompare={onToggleCompare}
            />
          ))}
        </div>
      ) : fragrances.length === 0 ? (
        <div className="bg-obsidian-800 border border-glass-border rounded-xl p-12 text-center space-y-3">
          <p className="font-serif text-2xl text-ivory-100">Your collection is currently empty</p>
          <p className="text-sm text-ash-400 max-w-lg mx-auto">
            Add your first fragrance to look up verified Fragrantica notes, Indian store pricing, and personal journal tracking.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onAddFragrance();
              }}
              className="tactile-press inline-flex items-center gap-1.5 px-5 py-2.5 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-gold-400"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Search &amp; Add First Bottle</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-obsidian-800 border border-glass-border rounded-xl p-12 text-center space-y-3">
          <p className="font-serif text-2xl text-ivory-100">No fragrances match these filters</p>
          <p className="text-sm text-ash-400">
            Adjust your season, price range, or search term to see more bottles.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {searchQuery.trim() && onResearchOnline && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onResearchOnline(searchQuery.trim());
                }}
                className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-gold-400"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Search &amp; Add “{searchQuery.trim()}” Online</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('subtle');
                setStatusFilter('all');
                setSeasonFilter('all');
                setBrandFilter('all');
                setMaxPriceFilter('all');
                setFavoritesOnly(false);
                onSearchChange('');
              }}
              className="tactile-press px-4 py-2 bg-obsidian-700 border border-glass-border text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
