/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Plus,
  Printer,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { ActiveTab, FragranceEntry } from '../types';
import {
  exportFragrancesToCsv,
  formatInr,
  getBestSeasonsList,
  getCollectionStatusLabel,
  getOlfactoryTheme,
  getPriceTrustMeta,
  getStockLabel,
  matchesFragranceSearch,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';

interface ComparisonViewProps {
  fragrances: FragranceEntry[];
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onClearCompare: () => void;
  onSelectFragrance: (f: FragranceEntry) => void;
  onSelectTab: (tab: ActiveTab) => void;
}

type SortField = 'name' | 'brand' | 'price' | 'rating' | 'order';

export const ComparisonView: React.FC<ComparisonViewProps> = ({
  fragrances,
  compareIds,
  onToggleCompare,
  onClearCompare,
  onSelectFragrance,
  onSelectTab,
}) => {
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState<'all' | 'spring' | 'summer' | 'autumnMonsoon' | 'winter'>('all');
  const [familyFilter, setFamilyFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('order');
  const [sortAsc, setSortAsc] = useState(true);
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [showRetailerBreakdown, setShowRetailerBreakdown] = useState(false);
  const [mobilePairIds, setMobilePairIds] = useState<[string, string]>(['', '']);

  const brands = useMemo(() => Array.from(new Set(fragrances.map((f) => f.brand))).sort(), [fragrances]);
  const families = useMemo(() => Array.from(new Set(fragrances.map((f) => f.category))).sort(), [fragrances]);

  const handleSort = (field: SortField) => {
    triggerHaptic('subtle');
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === 'name' || field === 'brand' || field === 'price');
    }
  };

  const rows = useMemo(() => {
    return fragrances
      .filter((f) => {
        if (showSelectedOnly && !compareIds.includes(f.id)) return false;
        if (brandFilter !== 'all' && f.brand !== brandFilter) return false;
        if (familyFilter !== 'all' && f.category !== familyFilter) return false;
        if (seasonFilter !== 'all') {
          const val = f.seasons[seasonFilter];
          if (val !== 'ideal' && val !== 'suitable') return false;
        }
        if (search.trim() && !matchesFragranceSearch(f, search)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        if (sortField === 'name') return a.name.localeCompare(b.name) * dir;
        if (sortField === 'brand') return a.brand.localeCompare(b.brand) * dir;
        if (sortField === 'price') {
          return ((a.pricing.sellingPriceInr ?? 999999) - (b.pricing.sellingPriceInr ?? 999999)) * dir;
        }
        if (sortField === 'rating') {
          return ((a.review.personalRating ?? -1) - (b.review.personalRating ?? -1)) * dir;
        }
        return (a.addedOrder - b.addedOrder) * dir;
      });
  }, [fragrances, showSelectedOnly, compareIds, brandFilter, familyFilter, seasonFilter, search, sortField, sortAsc]);

  const selectedFragrances = useMemo(
    () => fragrances.filter((f) => compareIds.includes(f.id)),
    [fragrances, compareIds]
  );

  // Mobile pair defaults to the first two selected items or first two catalog items
  const mobileSourcePool = selectedFragrances.length >= 2 ? selectedFragrances : fragrances;
  const mobileBottleA =
    fragrances.find((f) => f.id === mobilePairIds[0]) || mobileSourcePool[0] || null;
  const mobileBottleB =
    fragrances.find((f) => f.id === mobilePairIds[1]) ||
    mobileSourcePool.find((f) => f.id !== mobileBottleA?.id) ||
    mobileSourcePool[1] ||
    null;

  const cleanQuotes = (f: FragranceEntry) => f.pricing.retailerQuotes || [];

  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Print Header */}
      <div className="hidden print-only border-b border-black pb-4 mb-6">
        <h1 className="font-serif text-3xl font-bold">Fragpedia — Fragrance Comparison</h1>
        <p className="text-xs mt-1">Printed on {new Date().toISOString().slice(0, 10)}</p>
      </div>

      {/* Screen Header */}
      <div className="no-print flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.09] pb-6">
        <div>
          <p className="text-xs font-medium text-gold-500">
            Side-by-Side Matrix
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ivory-100 mt-1">
            Compare Fragrances
          </h1>
          <p className="text-sm text-ash-400 mt-1.5">
            Compare olfactory pyramids, seasons, occasions, Indian retail quotes, and personal ratings. Full retailer links live in{' '}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onSelectTab('sources');
              }}
              className="tactile-press text-gold-500 font-medium hover:underline"
            >
              Sources &amp; Links
            </button>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              exportFragrancesToCsv(rows);
            }}
            className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-obsidian-850 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-800 hover:border-white/[0.16] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-teal-400" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              window.print();
            }}
            className="tactile-press inline-flex items-center gap-1.5 px-4 py-2.5 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D5AA5C] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Matrix</span>
          </button>
        </div>
      </div>

      {/* Filters & Selection Toolbar */}
      <div className="no-print bg-obsidian-850 border border-white/[0.09] rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-ash-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by fragrance, shorthand (TMW), or note..."
              className="w-full pl-9 pr-3 py-2.5 bg-obsidian-900 border border-white/[0.09] rounded-lg text-xs text-ivory-100 placeholder-ash-400 focus:outline-none focus:border-gold-500"
            />
          </div>

          <select
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-3 py-2.5 bg-obsidian-900 border border-white/[0.09] rounded-lg text-xs text-ivory-100 focus:outline-none focus:border-gold-500"
          >
            <option value="all">All Houses</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by season"
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value as any)}
            className="px-3 py-2.5 bg-obsidian-900 border border-white/[0.09] rounded-lg text-xs text-ivory-100 focus:outline-none focus:border-gold-500"
          >
            <option value="all">All Seasons</option>
            <option value="spring">Spring</option>
            <option value="summer">Summer</option>
            <option value="autumnMonsoon">Autumn / Monsoon</option>
            <option value="winter">Winter</option>
          </select>

          <select
            aria-label="Filter by fragrance family"
            value={familyFilter}
            onChange={(e) => setFamilyFilter(e.target.value)}
            className="px-3 py-2.5 bg-obsidian-900 border border-white/[0.09] rounded-lg text-xs text-ivory-100 focus:outline-none focus:border-gold-500"
          >
            <option value="all">All Families</option>
            {families.map((fam) => (
              <option key={fam} value={fam}>
                {fam}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Sort comparison rows"
              value={sortField}
              onChange={(e) => handleSort(e.target.value as SortField)}
              className="flex-1 min-w-0 px-3 py-2.5 bg-obsidian-900 border border-white/[0.09] rounded-lg text-xs text-ivory-100 focus:outline-none focus:border-gold-500"
            >
              <option value="order">Sort: Added</option>
              <option value="name">Sort: Name</option>
              <option value="brand">Sort: House</option>
              <option value="price">Sort: Price (INR)</option>
              <option value="rating">Sort: My Rating</option>
            </select>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('subtle');
                setSortAsc((prev) => !prev);
              }}
              aria-label={sortAsc ? 'Ascending order' : 'Descending order'}
              title={sortAsc ? 'Ascending order' : 'Descending order'}
              className="tactile-press p-2.5 bg-obsidian-900 border border-white/[0.09] rounded-lg text-ash-400 hover:text-ivory-100"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Selected Queue Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.09] text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-ash-400">
              <Scale className="w-3.5 h-3.5 text-gold-500" />
              <span>
                Selected to compare: <strong className="text-ivory-100 font-mono tabular-nums">{compareIds.length}</strong>
              </span>
            </span>

            {selectedFragrances.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  onToggleCompare(f.id);
                }}
                className="tactile-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-obsidian-800 border border-gold-500/35 text-[11px] text-ivory-100 hover:border-error-500/60"
                title={`Remove ${f.name} from comparison`}
              >
                <span className="truncate max-w-[140px]">{f.name}</span>
                <X className="w-3 h-3 text-ash-400" />
              </button>
            ))}

            {compareIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('select');
                    setShowSelectedOnly((prev) => !prev);
                  }}
                  className={`tactile-press px-2.5 py-1 rounded-md border font-medium transition-colors ${
                    showSelectedOnly
                      ? 'bg-gold-500 text-obsidian-950 border-gold-500'
                      : 'bg-obsidian-900 text-ivory-100 border-white/[0.09] hover:border-white/[0.2]'
                  }`}
                >
                  {showSelectedOnly ? 'Showing Selected Only' : 'Show Selected Only'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('subtle');
                    onClearCompare();
                    setShowSelectedOnly(false);
                  }}
                  className="tactile-press text-error-500 hover:underline font-medium"
                >
                  Clear all
                </button>
              </>
            )}
          </div>

          <span className="text-ash-400 font-mono text-[11px] tabular-nums">
            {rows.length} of {fragrances.length} bottles
          </span>
        </div>
      </div>

      {/* Focused Comparison Section */}
      {selectedFragrances.length >= 2 && (
        <section className="animate-atelier-reveal bg-obsidian-850 border border-white/[0.09] rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.09] pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-gold-500">
                Focused Comparison
              </p>
              <h2 className="font-serif text-2xl font-semibold text-ivory-100 mt-0.5">
                Comparing {selectedFragrances.length} Selected Bottles
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('subtle');
                setShowRetailerBreakdown((prev) => !prev);
              }}
              className="no-print tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-900 border border-white/[0.09] text-xs font-medium text-ivory-100 hover:border-gold-500/40"
            >
              <span>{showRetailerBreakdown ? 'Hide Store Breakdowns' : 'Expand Store Breakdowns'}</span>
              {showRetailerBreakdown ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Desktop/Tablet Transposed Sticky Matrix */}
          <div className="hidden md:block overflow-x-auto rounded-lg border border-white/[0.09]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-obsidian-900 border-b border-white/[0.09]">
                  <th className="sticky left-0 z-10 bg-obsidian-900 py-4 px-4 w-44 min-w-[176px] text-[11px] uppercase tracking-[0.16em] font-semibold text-ash-400 border-r border-white/[0.09]">
                    Attribute
                  </th>
                  {selectedFragrances.map((f) => {
                    const theme = getOlfactoryTheme(f);
                    return (
                      <th
                        key={f.id}
                        className="py-4 px-4 min-w-[210px] align-top border-r last:border-r-0 border-white/[0.06]"
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap');
                              onSelectFragrance(f);
                            }}
                            className="w-12 h-14 rounded-md overflow-hidden shrink-0 border border-white/[0.09] bg-obsidian-900"
                          >
                            {f.imageUrl ? (
                              <BottleImage src={f.imageUrl} alt={f.name} paddingClassName="p-1.5" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-ash-400 font-serif">
                                {f.brand.slice(0, 3)}
                              </div>
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className={`text-[10px] uppercase tracking-[0.14em] font-semibold ${theme.accentText} truncate`}>
                              {f.brand}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('tap');
                                onSelectFragrance(f);
                              }}
                              className="font-serif text-base font-semibold text-ivory-100 hover:text-gold-500 text-left leading-snug transition-colors"
                            >
                              {f.name}
                            </button>
                            <p className="text-[11px] text-ash-400 mt-0.5 font-normal">
                              {f.concentration} · {f.bottleSize}
                            </p>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-white/[0.07] text-xs">
                {/* Best Indian Price */}
                <tr className="bg-obsidian-850">
                  <th className="sticky left-0 z-10 bg-obsidian-850 py-3.5 px-4 font-medium text-ash-400 border-r border-white/[0.09] align-top">
                    Indian Retail Price
                  </th>
                  {selectedFragrances.map((f) => {
                    const trust = getPriceTrustMeta(f.pricing);
                    const quotes = cleanQuotes(f);
                    return (
                      <td key={f.id} className="py-3.5 px-4 align-top border-r last:border-r-0 border-white/[0.06]">
                        <p className="font-mono text-sm font-semibold tabular-nums text-ivory-100">
                          {formatInr(f.pricing.sellingPriceInr)}
                        </p>
                        <p className={`text-[11px] font-medium mt-0.5 ${trust.toneClass}`}>
                          {trust.label}
                          {f.pricing.sellingPriceInr !== null ? ` · ${f.pricing.retailerName}` : ''}
                        </p>
                        {showRetailerBreakdown && quotes.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-white/[0.08] space-y-1 text-[11px] text-ash-400">
                            {quotes.map((q) => (
                              <div key={`${q.retailerId}-${q.retailerName}`} className="flex items-center justify-between gap-2">
                                <span className="truncate">{q.retailerName.replace(' India', '')}</span>
                                <span className="font-mono tabular-nums text-ivory-100">
                                  {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                                  {q.stockStatus === 'sold_out' && (
                                    <span className="font-sans text-error-500 ml-1">Sold Out</span>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Family & Status */}
                <tr className="bg-obsidian-900/50">
                  <th className="sticky left-0 z-10 bg-[#131720] py-3.5 px-4 font-medium text-ash-400 border-r border-white/[0.09] align-top">
                    Family &amp; Shelf
                  </th>
                  {selectedFragrances.map((f) => (
                    <td key={f.id} className="py-3.5 px-4 align-top border-r last:border-r-0 border-white/[0.06]">
                      <p className="text-ivory-100 font-medium">{f.category}</p>
                      <p className="text-[11px] text-ash-400 mt-0.5">
                        Status: {getCollectionStatusLabel(f.collectionStatus)}
                      </p>
                    </td>
                  ))}
                </tr>

                {/* Top Notes */}
                <tr className="bg-obsidian-850">
                  <th className="sticky left-0 z-10 bg-obsidian-850 py-3.5 px-4 font-medium text-gold-500 border-r border-white/[0.09] align-top">
                    Top Notes
                  </th>
                  {selectedFragrances.map((f) => (
                    <td key={f.id} className="py-3.5 px-4 text-ivory-100/90 leading-relaxed align-top border-r last:border-r-0 border-white/[0.06]">
                      {f.notes.top.join(', ') || 'Unavailable'}
                    </td>
                  ))}
                </tr>

                {/* Heart Notes */}
                <tr className="bg-obsidian-900/50">
                  <th className="sticky left-0 z-10 bg-[#131720] py-3.5 px-4 font-medium text-teal-400 border-r border-white/[0.09] align-top">
                    Heart Notes
                  </th>
                  {selectedFragrances.map((f) => (
                    <td key={f.id} className="py-3.5 px-4 text-ivory-100/90 leading-relaxed align-top border-r last:border-r-0 border-white/[0.06]">
                      {f.notes.heart.join(', ') || 'Unavailable'}
                    </td>
                  ))}
                </tr>

                {/* Base Notes */}
                <tr className="bg-obsidian-850">
                  <th className="sticky left-0 z-10 bg-obsidian-850 py-3.5 px-4 font-medium text-gold-500 border-r border-white/[0.09] align-top">
                    Base Notes
                  </th>
                  {selectedFragrances.map((f) => (
                    <td key={f.id} className="py-3.5 px-4 text-ivory-100/90 leading-relaxed align-top border-r last:border-r-0 border-white/[0.06]">
                      {f.notes.base.join(', ') || 'Unavailable'}
                    </td>
                  ))}
                </tr>

                {/* Seasons & Occasions */}
                <tr className="bg-obsidian-900/50">
                  <th className="sticky left-0 z-10 bg-[#131720] py-3.5 px-4 font-medium text-ash-400 border-r border-white/[0.09] align-top">
                    Seasons &amp; Setting
                  </th>
                  {selectedFragrances.map((f) => (
                    <td key={f.id} className="py-3.5 px-4 align-top border-r last:border-r-0 border-white/[0.06] space-y-1">
                      <p className="text-ivory-100 font-medium">
                        {getBestSeasonsList(f).join(', ') || 'Unrated'}
                      </p>
                      <p className="text-[11px] text-ash-400">
                        {f.occasions.join(', ') || 'Occasions not specified'}
                      </p>
                    </td>
                  ))}
                </tr>

                {/* Personal Experience */}
                <tr className="bg-obsidian-850">
                  <th className="sticky left-0 z-10 bg-obsidian-850 py-3.5 px-4 font-medium text-ash-400 border-r border-white/[0.09] align-top">
                    My Rating &amp; Wear
                  </th>
                  {selectedFragrances.map((f) => (
                    <td key={f.id} className="py-3.5 px-4 align-top border-r last:border-r-0 border-white/[0.06] space-y-1">
                      <p className="font-mono text-sm font-semibold tabular-nums text-gold-500">
                        {f.review.personalRating !== null ? `${f.review.personalRating.toFixed(1)} / 10` : 'Unrated'}
                      </p>
                      {(f.review.longevity || f.review.projection) && (
                        <p className="text-[11px] text-ash-400">
                          {[f.review.longevity, f.review.projection ? `${f.review.projection} proj.` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Dedicated Mobile Head-to-Head Comparison (< 768px) */}
      {fragrances.length >= 2 && mobileBottleA && mobileBottleB && (
        <section className="md:hidden no-print bg-obsidian-850 border border-white/[0.09] rounded-xl p-4 space-y-4">
          <div>
            <p className="text-xs font-medium text-gold-500">
              Head-to-Head Comparison
            </p>
            <h2 className="font-serif text-xl font-semibold text-ivory-100 mt-0.5">
              Compare Two Bottles
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="mobile-compare-a" className="block text-[10px] uppercase tracking-wider text-ash-400 mb-1">
                Bottle A
              </label>
              <select
                id="mobile-compare-a"
                value={mobileBottleA.id}
                onChange={(e) => setMobilePairIds([e.target.value, mobileBottleB.id])}
                className="w-full px-2.5 py-2 bg-obsidian-900 border border-white/[0.09] rounded-lg text-xs text-ivory-100 focus:outline-none focus:border-gold-500"
              >
                {fragrances.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mobile-compare-b" className="block text-[10px] uppercase tracking-wider text-ash-400 mb-1">
                Bottle B
              </label>
              <select
                id="mobile-compare-b"
                value={mobileBottleB.id}
                onChange={(e) => setMobilePairIds([mobileBottleA.id, e.target.value])}
                className="w-full px-2.5 py-2 bg-obsidian-900 border border-white/[0.09] rounded-lg text-xs text-ivory-100 focus:outline-none focus:border-gold-500"
              >
                {fragrances.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-white/[0.08] border-t border-white/[0.08] text-xs">
            {[
              {
                label: 'House & Family',
                a: `${mobileBottleA.brand} · ${mobileBottleA.category}`,
                b: `${mobileBottleB.brand} · ${mobileBottleB.category}`,
              },
              {
                label: 'Indian Retail Price',
                a: `${formatInr(mobileBottleA.pricing.sellingPriceInr)} (${getPriceTrustMeta(mobileBottleA.pricing).label})`,
                b: `${formatInr(mobileBottleB.pricing.sellingPriceInr)} (${getPriceTrustMeta(mobileBottleB.pricing).label})`,
                mono: true,
              },
              {
                label: 'Top Notes',
                a: mobileBottleA.notes.top.join(', ') || 'Unavailable',
                b: mobileBottleB.notes.top.join(', ') || 'Unavailable',
              },
              {
                label: 'Heart Notes',
                a: mobileBottleA.notes.heart.join(', ') || 'Unavailable',
                b: mobileBottleB.notes.heart.join(', ') || 'Unavailable',
              },
              {
                label: 'Base Notes',
                a: mobileBottleA.notes.base.join(', ') || 'Unavailable',
                b: mobileBottleB.notes.base.join(', ') || 'Unavailable',
              },
              {
                label: 'Best Seasons',
                a: getBestSeasonsList(mobileBottleA).join(', ') || 'Unrated',
                b: getBestSeasonsList(mobileBottleB).join(', ') || 'Unrated',
              },
              {
                label: 'My Rating',
                a: mobileBottleA.review.personalRating !== null ? `${mobileBottleA.review.personalRating.toFixed(1)} / 10` : 'Unrated',
                b: mobileBottleB.review.personalRating !== null ? `${mobileBottleB.review.personalRating.toFixed(1)} / 10` : 'Unrated',
                mono: true,
              },
            ].map((row) => (
              <div key={row.label} className="py-3 space-y-1.5">
                <p className="text-[11px] font-medium text-gold-500">
                  {row.label}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <p className={`${row.mono ? 'font-mono tabular-nums' : ''} text-ivory-100 leading-relaxed`}>
                    {row.a}
                  </p>
                  <p className={`${row.mono ? 'font-mono tabular-nums' : ''} text-ivory-100 leading-relaxed border-l border-white/[0.08] pl-3`}>
                    {row.b}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Desktop Archive Matrix (Fit-to-width without clipping) */}
      <div className="hidden md:block bg-obsidian-850 border border-white/[0.09] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-obsidian-900 border-b border-white/[0.09] text-ash-400 text-[11px] uppercase tracking-[0.12em] font-semibold">
                <th className="no-print py-3.5 px-3 w-12 text-center">Select</th>
                <th className="py-3.5 px-4 min-w-[200px]">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-gold-500 whitespace-nowrap"
                  >
                    <span>Fragrance</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3.5 px-4 min-w-[230px]">Olfactory Pyramid</th>
                <th className="py-3.5 px-4 min-w-[160px]">Seasons &amp; Occasions</th>
                <th className="py-3.5 px-4 min-w-[180px]">
                  <button
                    type="button"
                    onClick={() => handleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-gold-500 whitespace-nowrap"
                  >
                    <span>Indian Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('rating')}
                    className="inline-flex items-center gap-1 hover:text-gold-500 whitespace-nowrap"
                  >
                    <span>My Rating</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07] text-xs">
              {rows.map((f) => {
                const isChecked = compareIds.includes(f.id);
                const theme = getOlfactoryTheme(f);
                const trust = getPriceTrustMeta(f.pricing);
                return (
                  <tr
                    key={f.id}
                    className={`transition-colors align-top ${
                      isChecked ? 'bg-obsidian-800/80' : 'hover:bg-obsidian-800/40'
                    }`}
                  >
                    <td className="no-print py-4 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          triggerHaptic('select');
                          onToggleCompare(f.id);
                        }}
                        aria-label={`Select ${f.name} for comparison`}
                        className="w-4 h-4 accent-gold-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-4 px-4">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap');
                          onSelectFragrance(f);
                        }}
                        className="tactile-press text-left group"
                      >
                        <div className="mb-0.5">
                          <span className={`text-[10px] uppercase tracking-[0.14em] font-semibold ${theme.accentText}`}>
                            {f.brand}
                          </span>
                        </div>
                        <p className="font-serif text-base font-semibold text-ivory-100 group-hover:text-gold-500 transition-colors">
                          {f.name}
                        </p>
                        <p className="text-[11px] text-ash-400 mt-0.5">
                          {f.category} · {f.bottleSize}
                        </p>
                      </button>
                    </td>
                    <td className="py-4 px-4 text-ash-400 leading-relaxed space-y-1">
                      <p>
                        <span className="text-gold-500 font-medium">Top:</span>{' '}
                        <span className="text-ivory-100/90">{f.notes.top.join(', ') || 'Unavailable'}</span>
                      </p>
                      <p>
                        <span className="text-teal-400 font-medium">Heart:</span>{' '}
                        <span className="text-ivory-100/90">{f.notes.heart.join(', ') || 'Unavailable'}</span>
                      </p>
                      <p>
                        <span className="text-gold-500 font-medium">Base:</span>{' '}
                        <span className="text-ivory-100/90">{f.notes.base.join(', ') || 'Unavailable'}</span>
                      </p>
                    </td>
                    <td className="py-4 px-4 leading-relaxed space-y-1">
                      <p className="text-ivory-100 font-medium">
                        {getBestSeasonsList(f).join(', ') || 'Unrated'}
                      </p>
                      <p className="text-[11px] text-ash-400">
                        {f.occasions.join(', ') || 'No occasions listed'}
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-mono text-sm font-semibold text-ivory-100 tabular-nums">
                        {formatInr(f.pricing.sellingPriceInr)}
                      </p>
                      <p className={`text-[11px] font-medium mt-0.5 ${trust.toneClass}`}>
                        {trust.label}
                      </p>
                      <p className="text-[11px] text-ash-400 mt-0.5">
                        {f.pricing.sellingPriceInr !== null ? `${f.pricing.retailerName} · ` : ''}
                        {getStockLabel(f.pricing.stockStatus)}
                        {f.pricing.lastChecked ? ` · ${f.pricing.lastChecked}` : ''}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <span className="font-mono text-sm font-semibold text-gold-500 tabular-nums">
                        {f.review.personalRating !== null ? `${f.review.personalRating.toFixed(1)} / 10` : '—'}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-sm text-ash-400">
                    {fragrances.length === 0
                      ? 'Add at least two bottles to your collection to compare notes, seasons, and Indian pricing side by side.'
                      : 'No fragrances match your current comparison filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Selectable Bottles List (< 768px) */}
      <div className="md:hidden no-print space-y-3">
        {rows.map((f) => {
          const isChecked = compareIds.includes(f.id);
          const trust = getPriceTrustMeta(f.pricing);
          return (
            <article
              key={f.id}
              className={`bg-obsidian-850 border rounded-xl p-4 space-y-3 ${
                isChecked ? 'border-gold-500/50' : 'border-white/[0.09]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSelectFragrance(f);
                  }}
                  className="text-left min-w-0 flex-1"
                >
                  <p className="text-[10px] uppercase tracking-[0.16em] font-semibold text-gold-500">
                    {f.brand}
                  </p>
                  <h3 className="font-serif text-lg font-semibold text-ivory-100 truncate">
                    {f.name}
                  </h3>
                  <p className="text-[11px] text-ash-400">
                    {f.category} · {f.bottleSize}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('select');
                    onToggleCompare(f.id);
                  }}
                  className={`tactile-press inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border shrink-0 ${
                    isChecked
                      ? 'bg-gold-500 text-obsidian-950 border-gold-500'
                      : 'bg-obsidian-900 text-ivory-100 border-white/[0.09]'
                  }`}
                >
                  {isChecked ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                  <span>{isChecked ? 'Selected' : 'Compare'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-white/[0.08] text-xs">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-ash-400">Price</p>
                  <p className="font-mono font-semibold text-ivory-100 tabular-nums">
                    {formatInr(f.pricing.sellingPriceInr)}
                  </p>
                  <p className={`text-[10px] ${trust.toneClass}`}>{trust.label}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-ash-400">My Rating</p>
                  <p className="font-mono font-semibold text-gold-500 tabular-nums">
                    {f.review.personalRating !== null ? `${f.review.personalRating.toFixed(1)} / 10` : 'Unrated'}
                  </p>
                  <p className="text-[10px] text-ash-400">{getBestSeasonsList(f).join(', ') || 'Unrated'}</p>
                </div>
              </div>
            </article>
          );
        })}

        {rows.length === 0 && (
          <div className="bg-obsidian-850 border border-white/[0.09] rounded-xl p-8 text-center text-sm text-ash-400">
            No fragrances match your current comparison filters.
          </div>
        )}
      </div>
    </div>
  );
};
