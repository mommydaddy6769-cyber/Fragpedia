/**
 * Dupe Finder Component - Shows dupes/alternatives for fragrances
 */

import React, { useMemo, useState } from 'react';
import { Search, Tag, ArrowRight, Target, Coins, Sparkles, ExternalLink } from 'lucide-react';
import { FragranceEntry } from '../types';
import { findDupesForFragrance, searchDupes, DupeMatch } from '../src/services/dupeEngine';
import { formatInr } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';

interface DupeFinderProps {
  fragrances: FragranceEntry[];
  selectedFragrance?: FragranceEntry;
  onSelectFragrance: (f: FragranceEntry) => void;
  onClose?: () => void;
}

const MATCH_TYPE_STYLES: Record<DupeMatch['matchType'], { bg: string; text: string; border: string; icon: string }> = {
  confirmed_dupe: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/40', icon: '✓' },
  likely_dupe: { bg: 'bg-gold-500/20', text: 'text-gold-400', border: 'border-gold-500/40', icon: '≈' },
  note_overlap: { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/40', icon: '⧉' },
  community_reported: { bg: 'bg-purple-500/20', text: 'text-purple-400', border: 'border-purple-500/40', icon: '★' },
};

const SOURCE_LABELS: Record<DupeMatch['source'], string> = {
  clonespreadsheet: 'CloneSpreadsheet',
  note_analysis: 'AI Note Analysis',
  community: 'Community',
};

export const DupeFinder: React.FC<DupeFinderProps> = ({
  fragrances,
  selectedFragrance,
  onSelectFragrance,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'confirmed_dupe' | 'likely_dupe' | 'owned' | 'wishlist'>('all');
  const [sortBy, setSortBy] = useState<'similarity' | 'price_ratio' | 'savings'>('similarity');

  const ownedFragrances = useMemo(() =>
    fragrances.filter(f => f.collectionStatus !== 'wishlist'),
    [fragrances]
  );

  const dupes = useMemo(() => {
    if (!selectedFragrance) return [];
    return findDupesForFragrance(selectedFragrance, ownedFragrances, { minSimilarity: 50 });
  }, [selectedFragrance, ownedFragrances]);

  const filteredDupes = useMemo(() => {
    let result = [...dupes];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(d =>
        d.dupe.toLowerCase().includes(q) ||
        d.dupeBrand.toLowerCase().includes(q) ||
        d.original.toLowerCase().includes(q) ||
        d.originalBrand.toLowerCase().includes(q)
      );
    }

    if (filterType !== 'all') {
      if (filterType === 'owned') {
        result = result.filter(d =>
          fragrances.some(f => f.name === d.dupe && f.brand === d.dupeBrand && f.collectionStatus !== 'wishlist')
        );
      } else if (filterType === 'wishlist') {
        result = result.filter(d =>
          fragrances.some(f => f.name === d.dupe && f.brand === d.dupeBrand && f.collectionStatus === 'wishlist')
        );
      } else {
        result = result.filter(d => d.matchType === filterType as DupeMatch['matchType']);
      }
    }

    if (sortBy === 'price_ratio') {
      result.sort((a, b) => (a.priceRatio || 999) - (b.priceRatio || 999));
    } else if (sortBy === 'savings') {
      result.sort((a, b) => {
        const savingsA = a.priceRatio ? (1 - a.priceRatio) * 100 : 0;
        const savingsB = b.priceRatio ? (1 - b.priceRatio) * 100 : 0;
        return savingsB - savingsA;
      });
    }

    return result;
  }, [dupes, searchQuery, filterType, sortBy, fragrances]);

  const selectedDupe = filteredDupes.find(d =>
    fragrances.some(f => f.name === d.dupe && f.brand === d.dupeBrand)
  );

  if (!selectedFragrance) {
    return (
      <div className="bg-obsidian-800 border border-glass-border rounded-xl p-8 text-center">
        <Sparkles className="w-12 h-12 mx-auto text-ash-400 mb-4" />
        <h3 className="font-serif text-xl text-ivory-100 mb-2">Find Your Dupes</h3>
        <p className="text-ash-400 mb-4">Select a fragrance from your collection to discover affordable alternatives and clones</p>
        <p className="text-xs text-ash-500">Data sourced from CloneSpreadsheet.com + AI note analysis</p>
      </div>
    );
  }

  return (
    <div className="animate-atelier-reveal space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-gold-500">Dupe Finder</p>
          <h2 className="font-serif text-2xl font-semibold text-ivory-100">
            Alternatives for <span className="text-gold-500">{selectedFragrance.brand} {selectedFragrance.name}</span>
          </h2>
          <p className="text-sm text-ash-400 mt-1">
            {dupes.length} matches found · {dupes.filter(d => d.matchType === 'confirmed_dupe').length} confirmed dupes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value as any)}
            className="px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
          >
            <option value="all">All Matches</option>
            <option value="confirmed_dupe">Confirmed Dupes</option>
            <option value="likely_dupe">Likely Dupes</option>
            <option value="note_overlap">Note Overlap</option>
            <option value="owned">In My Collection</option>
            <option value="wishlist">On Wishlist</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
          >
            <option value="similarity">Sort: Similarity</option>
            <option value="price_ratio">Sort: Price Ratio</option>
            <option value="savings">Sort: Max Savings</option>
          </select>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-ash-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search dupes by name, brand, or note..."
          className="w-full pl-10 pr-3 py-2.5 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 placeholder-ash-400 focus-luxury"
        />
      </div>

      {/* Original Fragrance Card */}
      <div className="bg-obsidian-800 border border-glass-border rounded-xl p-4">
        <div className="flex items-start gap-4">
          <button
            onClick={() => onSelectFragrance(selectedFragrance)}
            className="w-20 h-24 rounded-lg overflow-hidden shrink-0 border border-glass-border bg-obsidian-850 tactile-press"
          >
            {selectedFragrance.imageUrl ? (
              <BottleImage src={selectedFragrance.imageUrl} alt={selectedFragrance.name} />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[10px] text-ash-400 font-serif">
                {selectedFragrance.brand.slice(0, 3)}
              </div>
            )}
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-gold-500">Original</p>
            <h3 className="font-serif text-lg font-semibold text-ivory-100 truncate">{selectedFragrance.name}</h3>
            <p className="text-[11px] text-ash-400">{selectedFragrance.brand} · {selectedFragrance.category}</p>
            <p className="font-mono text-sm font-semibold text-ivory-100 mt-1 tabular-nums">
              {formatInr(selectedFragrance.pricing.sellingPriceInr)}
            </p>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gold-500/20 text-gold-400 text-[10px] font-medium border border-gold-500/30">
              <Target className="w-3 h-3" />
              Reference
            </span>
          </div>
        </div>
      </div>

      {/* Results */}
      {filteredDupes.length === 0 ? (
        <div className="bg-obsidian-800 border border-glass-border rounded-xl p-8 text-center">
          <Tag className="w-12 h-12 mx-auto text-ash-400 mb-4 opacity-50" />
          <h3 className="font-serif text-lg text-ivory-100 mb-2">No dupes found</h3>
          <p className="text-ash-400">Try adjusting your filters or search query</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDupes.map((dupe, index) => {
            const isOwned = fragrances.some(f =>
              f.name === dupe.dupe && f.brand === dupe.dupeBrand && f.collectionStatus !== 'wishlist'
            );
            const isWishlist = fragrances.some(f =>
              f.name === dupe.dupe && f.brand === dupe.dupeBrand && f.collectionStatus === 'wishlist'
            );
            const ownedFragrance = fragrances.find(f =>
              f.name === dupe.dupe && f.brand === dupe.dupeBrand
            );

            const style = MATCH_TYPE_STYLES[dupe.matchType];
            const savings = dupe.priceRatio ? Math.round((1 - dupe.priceRatio) * 100) : null;

            return (
              <article
                key={`${dupe.dupeBrand}-${dupe.dupe}-${index}`}
                className={`bg-obsidian-800 border rounded-xl p-4 transition-all ${isOwned ? 'border-emerald-500/30' : isWishlist ? 'border-blue-500/30' : 'border-glass-border hover:border-gold-500/20'}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  {/* Dupe Bottle */}
                  <button
                    onClick={() => ownedFragrance && onSelectFragrance(ownedFragrance)}
                    className="w-16 h-20 rounded-lg overflow-hidden shrink-0 border border-glass-border bg-obsidian-850 tactile-press"
                  >
                    {ownedFragrance?.imageUrl ? (
                      <BottleImage src={ownedFragrance.imageUrl} alt={ownedFragrance.name} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-ash-400 font-serif">
                        {dupe.dupeBrand.slice(0, 3)}
                      </div>
                    )}
                  </button>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-gold-500">Dupe</p>
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded ${style.bg} ${style.text} ${style.border} text-[10px] font-medium`}>
                        {style.icon} {dupe.matchType.replace('_', ' ')}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-obsidian-850 border border-glass-border text-[10px] text-ash-400">
                        {SOURCE_LABELS[dupe.source]}
                      </span>
                      {isOwned && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-medium border border-emerald-500/30">
                          ✓ Owned
                        </span>
                      )}
                      {isWishlist && !isOwned && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-500/20 text-blue-400 text-[10px] font-medium border border-blue-500/30">
                          ★ Wishlist
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif text-base font-semibold text-ivory-100 truncate">{dupe.dupe}</h3>
                    <p className="text-[11px] text-ash-400">{dupe.dupeBrand} · {dupe.similarity}% similar</p>
                    {dupe.notes && <p className="text-[11px] text-ash-500 mt-1 line-clamp-1">{dupe.notes}</p>}
                  </div>

                  {/* Price & Action */}
                  <div className="flex flex-col items-end gap-2 sm:w-48">
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold text-ivory-100 tabular-nums">
                        {ownedFragrance?.pricing.sellingPriceInr ? formatInr(ownedFragrance.pricing.sellingPriceInr) : '—'}
                      </p>
                      <p className="text-[11px] text-ash-400">Your price</p>
                    </div>

                    {dupe.priceRatio && (
                      <div className="text-right">
                        <p className="font-mono text-sm font-semibold text-gold-500 tabular-nums">
                          {dupe.priceRatio < 1 ? savings + '% cheaper' : dupe.priceRatio > 1 ? (Math.round((dupe.priceRatio - 1) * 100) + '% more') : 'Same price'}
                        </p>
                        <p className="text-[11px] text-ash-400">vs Original</p>
                      </div>
                    )}

                    {dupe.priceRatio && dupe.priceRatio < 0.5 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-[10px] font-medium border border-emerald-500/30">
                        <Coins className="w-3 h-3" />
                        Save ~{Math.round((1 - dupe.priceRatio) * 100)}%
                      </span>
                    )}

                    <button
                      onClick={() => {
                        triggerHaptic('tap');
                        if (ownedFragrance) onSelectFragrance(ownedFragrance);
                      }}
                      disabled={!ownedFragrance}
                      className={`tactile-press w-full px-3 py-2 rounded-lg text-[11px] font-medium transition-colors ${
                        ownedFragrance
                          ? 'bg-gold-500 text-obsidian-900 hover:bg-[#D5AA5C]'
                          : 'bg-obsidian-850 text-ash-400 border border-glass-border cursor-not-allowed'
                      }`}
                    >
                      {ownedFragrance ? 'View Details' : 'Not in Collection'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Global Search - Find dupes for any fragrance */}
      <div className="bg-obsidian-800 border border-glass-border rounded-xl p-4 mt-4">
        <h3 className="font-serif text-lg font-semibold text-ivory-100 mb-3 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-gold-500" />
          Search All Known Dupes
        </h3>
        <p className="text-sm text-ash-400 mb-3">Search the CloneSpreadsheet database for any fragrance, not just your selection</p>
        <div className="flex gap-2">
          <input
            type="search"
            placeholder='e.g., "Baccarat Rouge 540", "Aventus", "Tobacco Vanille"...'
            className="flex-1 px-3 py-2.5 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 placeholder-ash-400 focus-luxury"
            onKeyDown={e => {
              if (e.key === 'Enter') {
                const results = searchDupes(e.currentTarget.value);
                console.log('Global dupe search:', results);
                alert(`Found ${results.length} known dupe pairs. Check console for details.`);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
};