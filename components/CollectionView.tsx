/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Heart, Scale, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { CollectionStatus, FragranceEntry } from '../types';
import { matchesFragranceSearch } from '../src/utils/fragranceHelpers';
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
  onResearchOnline,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | CollectionStatus>('all');
  const [seasonFilter, setSeasonFilter] = useState<'all' | 'summer' | 'winter' | 'spring' | 'autumnMonsoon'>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [maxPriceFilter, setMaxPriceFilter] = useState<string>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'order' | 'rating' | 'price_asc' | 'price_desc' | 'name'>('order');

  const brands = useMemo(
    () => Array.from(new Set(fragrances.map((f) => f.brand))).sort(),
    [fragrances]
  );

  const filtered = useMemo(() => {
    return fragrances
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
      })
      .sort((a, b) => {
        if (sortBy === 'rating') {
          return (b.review.personalRating ?? -1) - (a.review.personalRating ?? -1);
        }
        if (sortBy === 'price_asc') {
          return (a.pricing.sellingPriceInr ?? 999999) - (b.pricing.sellingPriceInr ?? 999999);
        }
        if (sortBy === 'price_desc') {
          return (b.pricing.sellingPriceInr ?? -1) - (a.pricing.sellingPriceInr ?? -1);
        }
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name);
        }
        return a.addedOrder - b.addedOrder;
      });
  }, [fragrances, statusFilter, seasonFilter, brandFilter, maxPriceFilter, favoritesOnly, searchQuery, sortBy]);

  return (
    <div className="animate-atelier-reveal max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2D9C8] pb-6">
        <div>
          <p className="text-xs font-medium text-[#255E61]">Personal Archive</p>
          <h1 className="font-serif text-4xl font-semibold text-[#101B2E] mt-1">
            Fragrance Collection
          </h1>
          <p className="text-sm text-[#4F5A6B] mt-1">
            Search by note, filter by season or Indian retail price range, and track owned, sampled, or wishlist bottles.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenCompare();
              }}
              className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#255E61] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#1E4D50] shadow-xs whitespace-nowrap shrink-0"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Compare Selected ({compareIds.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onAddFragrance();
            }}
            className="tactile-press px-4 py-2.5 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742] shadow-xs whitespace-nowrap shrink-0"
          >
            Add Fragrance
          </button>
        </div>
      </div>

      {/* Search & Segmented Status Filters */}
      <div className="bg-[#F4EFE6] border border-[#E2D9C8] rounded-xl p-5 space-y-4 shadow-[0_6px_22px_-12px_rgba(16,27,46,0.1)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-[#7B8494] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              role="searchbox"
              aria-label="Search collection by name, brand, or notes"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, brand, or note (e.g. birch, praline, ginger)..."
              className="w-full pl-10 pr-9 py-2.5 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  onSearchChange('');
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#7B8494] hover:text-[#101B2E] hover:bg-[#EAE2D3]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-[#EAE2D3] rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'owned', label: 'Owned' },
                  { id: 'tested', label: 'Tested' },
                  { id: 'sampled', label: 'Sampled' },
                  { id: 'wishlist', label: 'Wishlist' },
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
                      ? 'bg-[#FAF8F3] text-[#101B2E] shadow-xs'
                      : 'text-[#4F5A6B] hover:text-[#101B2E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setFavoritesOnly((prev) => !prev);
              }}
              className={`tactile-press inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                favoritesOnly
                  ? 'bg-[#101B2E] text-[#E6D8B8] border-[#101B2E]'
                  : 'bg-[#FAF8F3] text-[#3F4A5C] border-[#D8CEBC] hover:text-[#101B2E]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-[#E6D8B8]' : ''}`} />
              <span>Favorites</span>
            </button>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E2D9C8]">
          <div>
            <label className="block text-[11px] font-medium text-[#596475] mb-1">Season</label>
            <select
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value as any)}
              className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] focus:outline-none focus:border-[#255E61]"
            >
              <option value="all">All Seasons</option>
              <option value="spring">Spring</option>
              <option value="summer">Summer</option>
              <option value="autumnMonsoon">Autumn / Monsoon</option>
              <option value="winter">Winter</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#596475] mb-1">Brand</label>
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] focus:outline-none focus:border-[#255E61]"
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
            <label className="block text-[11px] font-medium text-[#596475] mb-1">Indian Price Range</label>
            <select
              value={maxPriceFilter}
              onChange={(e) => setMaxPriceFilter(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] focus:outline-none focus:border-[#255E61]"
            >
              <option value="all">All Prices</option>
              <option value="under_3400">Under ₹3,400</option>
              <option value="3400_4000">₹3,400 – ₹4,000</option>
              <option value="over_4000">Above ₹4,000</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#596475] mb-1">Sort By</label>
            <div className="relative">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#7B8494] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full pl-8 pr-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] focus:outline-none focus:border-[#255E61]"
              >
                <option value="order">Collection Order</option>
                <option value="rating">Personal Rating (High–Low)</option>
                <option value="price_asc">Price (Low–High)</option>
                <option value="price_desc">Price (High–Low)</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
      ) : (
        <div className="bg-[#F4EFE6] border border-[#E2D9C8] rounded-xl p-12 text-center space-y-3">
          <p className="font-serif text-2xl text-[#101B2E]">No fragrances match these filters</p>
          <p className="text-sm text-[#596475]">
            Adjust your season, price range, or search term to see more fragrances.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {searchQuery.trim() && onResearchOnline && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onResearchOnline(searchQuery.trim());
                }}
                className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#255E61] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#1E4D50]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Research &amp; Add “{searchQuery.trim()}” Online</span>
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
              className="tactile-press px-4 py-2 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742]"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
