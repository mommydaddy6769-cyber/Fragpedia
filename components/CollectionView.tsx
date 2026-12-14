/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Globe, Heart, RefreshCw, Scale, Search, SlidersHorizontal, X } from 'lucide-react';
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
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4D8C7] pb-6">
        <div>
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#B45309]">Personal Archive</p>
          <h1 className="font-serif text-4xl font-semibold text-[#141210] mt-1">
            Fragrance Collection
          </h1>
          <p className="text-sm text-[#5A5046] mt-1">
            Search by note, filter by season or Indian retail price range, and track owned, sampled, or wishlist bottles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenCompare();
              }}
              className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F766E] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#115E59] whitespace-nowrap shrink-0"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Compare Selected ({compareIds.length})</span>
            </button>
          )}
          {onVerifyAllNotes && (
            <button
              type="button"
              disabled={isVerifyingAllNotes}
              onClick={() => {
                triggerHaptic('tap');
                onVerifyAllNotes();
              }}
              className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#F3ECE1] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0] whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#B45309] ${isVerifyingAllNotes ? 'animate-spin' : ''}`} />
              <span>{isVerifyingAllNotes ? 'Verifying Notes...' : 'Verify All Notes'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onAddFragrance();
            }}
            className="tactile-press px-4 py-2.5 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1F1B18] whitespace-nowrap shrink-0"
          >
            Add Fragrance
          </button>
        </div>
      </div>

      {/* Search & Segmented Status Filters */}
      <div className="bg-[#F3ECE1] border border-[#E4D8C7] rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-[#B45309] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              role="searchbox"
              aria-label="Search collection by name, brand, or notes"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, brand, or note (e.g. birch, praline, ginger)..."
              className="w-full pl-10 pr-9 py-2.5 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg text-sm text-[#141210] placeholder-[#8D8174] focus:outline-none focus:border-[#B45309]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  onSearchChange('');
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#8D8174] hover:text-[#141210] hover:bg-[#EAE0D0]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-[#EAE0D0] rounded-lg">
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
                      ? 'bg-[#0C0B0A] text-[#FAF7F2] shadow-xs'
                      : 'text-[#5A5046] hover:text-[#141210]'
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
                  ? 'bg-[#9F1239] text-[#FAF7F2] border-[#9F1239]'
                  : 'bg-[#FAF7F2] text-[#4A4139] border-[#D4C3AD] hover:text-[#9F1239]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-[#FAF7F2]' : ''}`} />
              <span>Favorites</span>
            </button>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E4D8C7]">
          <div>
            <label className="block text-[11px] font-medium text-[#6B5F52] mb-1">Season</label>
            <select
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value as any)}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg text-xs text-[#141210] focus:outline-none focus:border-[#B45309]"
            >
              <option value="all">All Seasons</option>
              <option value="spring">Spring</option>
              <option value="summer">Summer</option>
              <option value="autumnMonsoon">Autumn / Monsoon</option>
              <option value="winter">Winter</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B5F52] mb-1">Brand</label>
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg text-xs text-[#141210] focus:outline-none focus:border-[#B45309]"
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
            <label className="block text-[11px] font-medium text-[#6B5F52] mb-1">Indian Price Range</label>
            <select
              value={maxPriceFilter}
              onChange={(e) => setMaxPriceFilter(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg text-xs text-[#141210] focus:outline-none focus:border-[#B45309]"
            >
              <option value="all">All Prices</option>
              <option value="under_3400">Under ₹3,400</option>
              <option value="3400_4000">₹3,400 – ₹4,000</option>
              <option value="over_4000">Above ₹4,000</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B5F52] mb-1">Sort By</label>
            <div className="relative">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#8D8174] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full pl-8 pr-3 py-2 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg text-xs text-[#141210] focus:outline-none focus:border-[#B45309]"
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
        <div className="bg-[#F3ECE1] border border-[#E4D8C7] rounded-xl p-12 text-center space-y-3">
          <p className="font-serif text-2xl text-[#141210]">No fragrances match these filters</p>
          <p className="text-sm text-[#5A5046]">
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
                className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#B45309] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#92400E]"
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
              className="tactile-press px-4 py-2 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1E1A17]"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
