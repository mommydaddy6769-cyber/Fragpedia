/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Printer, Scale, Search } from 'lucide-react';
import { ActiveTab, FragranceEntry } from '../types';
import {
  exportFragrancesToCsv,
  formatInr,
  getBestSeasonsList,
  getStockLabel,
  matchesFragranceSearch,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';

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

  const selectedFragrances = fragrances.filter((f) => compareIds.includes(f.id));

  return (
    <div className="animate-atelier-reveal max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Print Header */}
      <div className="hidden print-only border-b border-black pb-4 mb-6">
        <h1 className="font-serif text-3xl font-bold">Fragpedia — Fragrance Comparison</h1>
        <p className="text-xs mt-1">Printed on {new Date().toISOString().slice(0, 10)}</p>
      </div>

      {/* Screen Header */}
      <div className="no-print flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2D9C8] pb-6">
        <div>
          <p className="text-xs font-medium text-[#255E61]">Side-by-Side Matrix</p>
          <h1 className="font-serif text-4xl font-semibold text-[#101B2E] mt-1">
            Fragrance Comparison Table
          </h1>
          <p className="text-sm text-[#4F5A6B] mt-1">
            Compare olfactory pyramids, seasons, occasions, Indian retail prices, and your personal ratings. External URLs are stored separately in{' '}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onSelectTab('sources');
              }}
              className="tactile-press text-[#255E61] font-medium hover:underline"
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
            className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#F4EFE6] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV / Excel</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              window.print();
            }}
            className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742] shadow-xs whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Comparison</span>
          </button>
        </div>
      </div>

      {/* Filters & Sort Controls */}
      <div className="no-print bg-[#F4EFE6] border border-[#E2D9C8] rounded-xl p-5 space-y-4 shadow-[0_6px_22px_-12px_rgba(16,27,46,0.1)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#7B8494] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by fragrance, house, or note..."
              className="w-full pl-9 pr-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
            />
          </div>

          <select
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] focus:outline-none focus:border-[#255E61]"
          >
            <option value="all">All Brands</option>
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
            className="px-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] focus:outline-none focus:border-[#255E61]"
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
            className="px-3 py-2 bg-[#FAF8F3] border border-[#D8CEBC] rounded-lg text-xs text-[#101B2E] focus:outline-none focus:border-[#255E61]"
          >
            <option value="all">All Fragrance Families</option>
            {families.map((fam) => (
              <option key={fam} value={fam}>
                {fam}
              </option>
            ))}
          </select>
        </div>

        {/* Selected Compare Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E2D9C8] text-xs">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[#3F4A5C]">
              <Scale className="w-3.5 h-3.5 text-[#255E61]" />
              <span>
                Selected for focused comparison: <strong className="text-[#101B2E] tabular-nums">{compareIds.length}</strong>
              </span>
            </span>
            {compareIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('select');
                    setShowSelectedOnly((prev) => !prev);
                  }}
                  className={`tactile-press px-2.5 py-1 rounded border font-medium ${
                    showSelectedOnly
                      ? 'bg-[#101B2E] text-[#FAF8F3] border-[#101B2E]'
                      : 'bg-[#FAF8F3] text-[#101B2E] border-[#D8CEBC]'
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
                  className="tactile-press text-[#596475] hover:text-[#101B2E] hover:underline"
                >
                  Clear selection
                </button>
              </>
            )}
          </div>

          <span className="text-[#596475] tabular-nums">
            Showing {rows.length} of {fragrances.length} fragrances
          </span>
        </div>
      </div>

      {/* Focused 2+ Side-by-Side Comparison Matrix when >= 2 selected */}
      {selectedFragrances.length >= 2 && (
        <section className="animate-atelier-reveal bg-[#FAF8F3] border border-[#D8CEBC] rounded-xl p-6 space-y-4 shadow-[0_10px_30px_-14px_rgba(16,27,46,0.12)]">
          <div className="flex items-center justify-between border-b border-[#E2D9C8] pb-3">
            <div>
              <p className="text-xs font-medium text-[#4C685D]">Focused Comparison</p>
              <h2 className="font-serif text-2xl font-semibold text-[#101B2E]">
                Comparing {selectedFragrances.length} Selected Fragrances
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {selectedFragrances.map((f) => (
              <div key={f.id} className="atelier-card-surface border border-[#E2D9C8] rounded-lg p-4 space-y-3 transition-shadow">
                <div>
                  <p className="text-xs font-medium text-[#255E61]">{f.brand}</p>
                  <h3 className="font-serif text-xl font-semibold text-[#101B2E]">{f.name}</h3>
                  <p className="text-[11px] text-[#596475]">{f.category} · {f.bottleSize}</p>
                </div>

                <div className="space-y-1.5 text-xs pt-2 border-t border-[#E2D9C8]">
                  <p>
                    <strong className="text-[#101B2E]">Best Price:</strong>{' '}
                    <span className="font-mono tabular-nums">{formatInr(f.pricing.sellingPriceInr)}</span>{' '}
                    <span className="text-[#4C685D]">({f.pricing.retailerName})</span>
                  </p>
                  {f.pricing.retailerQuotes && f.pricing.retailerQuotes.length > 0 && (
                    <div className="pt-1 pb-1 space-y-0.5 text-[11px] text-[#4F5A6B]">
                      {f.pricing.retailerQuotes.map((q) => (
                        <div key={q.retailerId} className="flex items-center justify-between gap-2">
                          <span>{q.retailerName.replace(' India', '')}</span>
                          <span className="font-mono tabular-nums">
                            {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                            {q.stockStatus === 'sold_out' && (
                              <span className="font-sans text-[#8A2B2B] font-medium ml-1.5">Sold Out</span>
                            )}
                            {q.stockStatus === 'unavailable' && (
                              <span className="font-sans text-[#7B8494] ml-1.5">Unavailable</span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p><strong className="text-[#101B2E]">Top:</strong> {f.notes.top.join(', ') || 'Unavailable'}</p>
                  <p><strong className="text-[#101B2E]">Heart:</strong> {f.notes.heart.join(', ') || 'Unavailable'}</p>
                  <p><strong className="text-[#101B2E]">Base:</strong> {f.notes.base.join(', ') || 'Unavailable'}</p>
                  <p><strong className="text-[#101B2E]">Seasons:</strong> {getBestSeasonsList(f).join(', ')}</p>
                  <p>
                    <strong className="text-[#101B2E]">My Rating:</strong>{' '}
                    <span className="font-mono tabular-nums">
                      {f.review.personalRating !== null ? `${f.review.personalRating.toFixed(1)} / 10` : 'Unrated'}
                    </span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Comparison Table */}
      <div className="bg-[#FAF8F3] border border-[#D8CEBC] rounded-xl overflow-hidden shadow-[0_8px_28px_-14px_rgba(16,27,46,0.12)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#101B2E] text-[#FAF8F3] text-xs font-medium">
                <th className="no-print py-3.5 px-3 w-10 text-center">Compare</th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-[#D2BA86] whitespace-nowrap"
                  >
                    <span>Fragrance</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3.5 px-4 min-w-[160px]">Top Notes</th>
                <th className="py-3.5 px-4 min-w-[160px]">Heart Notes</th>
                <th className="py-3.5 px-4 min-w-[160px]">Base Notes</th>
                <th className="py-3.5 px-4 min-w-[140px]">Best Seasons</th>
                <th className="py-3.5 px-4 min-w-[160px]">Best Occasions</th>
                <th className="py-3.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-[#D2BA86] whitespace-nowrap"
                  >
                    <span>Price (INR)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Availability</th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('rating')}
                    className="inline-flex items-center gap-1 hover:text-[#D2BA86] whitespace-nowrap"
                  >
                    <span>My Rating</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2D9C8] text-xs">
              {rows.map((f) => {
                const isChecked = compareIds.includes(f.id);
                return (
                  <tr key={f.id} className="hover:bg-[#F4EFE6]/70 transition-colors align-top">
                    <td className="no-print py-4 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          triggerHaptic('select');
                          onToggleCompare(f.id);
                        }}
                        aria-label={`Select ${f.name} for comparison`}
                        className="w-4 h-4 accent-[#255E61] cursor-pointer"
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
                        <p className="font-serif text-base font-semibold text-[#101B2E] group-hover:text-[#255E61] transition-colors">
                          {f.name}
                        </p>
                        <p className="text-[11px] text-[#596475] mt-0.5">
                          {f.brand} · {f.category}
                        </p>
                      </button>
                    </td>
                    <td className="py-4 px-4 text-[#3F4A5C] leading-relaxed">
                      {f.notes.top.length > 0 ? f.notes.top.join(', ') : 'Unavailable'}
                    </td>
                    <td className="py-4 px-4 text-[#3F4A5C] leading-relaxed">
                      {f.notes.heart.length > 0 ? f.notes.heart.join(', ') : 'Unavailable'}
                    </td>
                    <td className="py-4 px-4 text-[#3F4A5C] leading-relaxed">
                      {f.notes.base.length > 0 ? f.notes.base.join(', ') : 'Unavailable'}
                    </td>
                    <td className="py-4 px-4 text-[#101B2E] font-medium leading-relaxed">
                      {getBestSeasonsList(f).join(', ') || 'Unrated'}
                    </td>
                    <td className="py-4 px-4 text-[#3F4A5C] leading-relaxed">
                      {f.occasions.length > 0 ? f.occasions.join(', ') : 'Unavailable'}
                    </td>
                    <td className="py-4 px-4 min-w-[220px]">
                      <div className="flex items-baseline gap-2">
                        <p className="font-mono text-sm font-semibold text-[#101B2E] tabular-nums">
                          {formatInr(f.pricing.sellingPriceInr)}
                        </p>
                        {f.pricing.stockStatus === 'in_stock' && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#255E61]">
                            Best Price
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#101B2E] font-medium mt-0.5">
                        {f.pricing.retailerName} · {f.pricing.bottleSize || f.bottleSize}
                      </p>
                      {f.pricing.retailerQuotes && f.pricing.retailerQuotes.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-[#E2D9C8] space-y-1 text-[11px] text-[#4F5A6B]">
                          {f.pricing.retailerQuotes.map((q) => (
                            <div key={q.retailerId} className="flex items-center justify-between gap-2">
                              <span className="truncate">{q.retailerName.replace(' India', '')}</span>
                              <span className="font-mono tabular-nums whitespace-nowrap">
                                {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                                {q.stockStatus === 'sold_out' && (
                                  <span className="font-sans text-[#8A2B2B] font-medium ml-1.5">Sold Out</span>
                                )}
                                {q.stockStatus === 'unavailable' && (
                                  <span className="font-sans text-[#7B8494] ml-1.5">Unavailable</span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-[#101B2E]">
                      <span className={f.pricing.stockStatus === 'sold_out' ? 'text-[#8A2B2B] font-medium' : ''}>
                        {getStockLabel(f.pricing.stockStatus)}
                      </span>
                      {f.pricing.retailerQuotes && f.pricing.retailerQuotes.some((q) => q.stockStatus === 'sold_out') && (
                        <p className="text-[11px] text-[#8A2B2B] mt-0.5 whitespace-normal max-w-[140px]">
                          Sold out on{' '}
                          {f.pricing.retailerQuotes
                            .filter((q) => q.stockStatus === 'sold_out')
                            .map((q) => q.retailerName.replace(' India', ''))
                            .join(', ')}
                        </p>
                      )}
                      <p className="text-[11px] text-[#596475] tabular-nums mt-0.5">
                        {f.pricing.lastChecked}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <span className="font-mono text-sm font-medium text-[#101B2E] tabular-nums">
                        {f.review.personalRating !== null ? `${f.review.personalRating.toFixed(1)} / 10` : '—'}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-12 px-4 text-center text-sm text-[#596475]">
                    No fragrances match your current comparison filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
