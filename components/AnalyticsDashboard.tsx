/**
 * Advanced Analytics Dashboard - Collection insights, brand distribution, note frequency, gaps
 */

import React, { useMemo, useState } from 'react';
import {
  BarChart2, PieChart, TrendingUp, Target,
  Crown, Award, Zap, Timer, Droplets,
  ChevronRight, Download, Filter, RefreshCw,
  Palette, Tag, Calendar, Search
} from 'lucide-react';
import { FragranceEntry } from '../types';
import {
  getCollectionAnalytics,
  getBrandDistribution,
  getNoteFrequency,
  getPriceAnalysis,
  getSeasonCoverage,
  getCollectionGaps,
  CollectionAnalytics,
  BrandStats,
  NoteFrequency,
  PriceAnalysis,
  SeasonCoverage,
  CollectionGap
} from '../src/services/analytics';
import { formatInr } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';

interface AnalyticsDashboardProps {
  fragrances: FragranceEntry[];
}

const STAT_CARDS = [
  { key: 'totalFragrances', label: 'Total Fragrances', icon: <BarChart2 className="w-5 h-5" />, color: 'text-gold-400' },
  { key: 'totalValue', label: 'Collection Value', icon: <TrendingUp className="w-5 h-5" />, color: 'text-emerald-400' },
  { key: 'avgPrice', label: 'Avg Price', icon: <Tag className="w-5 h-5" />, color: 'text-blue-400' },
  { key: 'uniqueBrands', label: 'Unique Brands', icon: <Crown className="w-5 h-5" />, color: 'text-purple-400' },
  { key: 'uniqueNotes', label: 'Unique Notes', icon: <Droplets className="w-5 h-5" />, color: 'text-pink-400' },
  { key: 'collectionScore', label: 'Collection Score', icon: <Award className="w-5 h-5" />, color: 'text-orange-400' },
];

const VIEW_TABS = [
  { id: 'overview', label: 'Overview', icon: <BarChart2 className="w-4 h-4" /> },
  { id: 'brands', label: 'Brands', icon: <Crown className="w-4 h-4" /> },
  { id: 'notes', label: 'Notes', icon: <Droplets className="w-4 h-4" /> },
  { id: 'prices', label: 'Prices', icon: <Tag className="w-4 h-4" /> },
  { id: 'seasons', label: 'Seasons', icon: <Calendar className="w-4 h-4" /> },
  { id: 'gaps', label: 'Gaps', icon: <Target className="w-4 h-4" /> },
];

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ fragrances }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'count', direction: 'desc' });

  const ownedFragrances = useMemo(() =>
    fragrances.filter(f => f.collectionStatus !== 'wishlist'),
    [fragrances]
  );

  const analytics = useMemo(() =>
    getCollectionAnalytics(ownedFragrances),
    [ownedFragrances]
  );

  const brandStats = useMemo(() =>
    getBrandDistribution(ownedFragrances),
    [ownedFragrances]
  );

  const noteFrequency = useMemo(() =>
    getNoteFrequency(ownedFragrances),
    [ownedFragrances]
  );

  const priceAnalysis = useMemo(() =>
    getPriceAnalysis(ownedFragrances),
    [ownedFragrances]
  );

  const seasonCoverage = useMemo(() =>
    getSeasonCoverage(ownedFragrances),
    [ownedFragrances]
  );

  const gaps = useMemo(() =>
    getCollectionGaps(ownedFragrances),
    [ownedFragrances]
  );

  const handleSort = (key: string) => {
    triggerHaptic('select');
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const formatNumber = (num: number) =>
    num >= 100000 ? (num / 100000).toFixed(1) + 'L' :
    num >= 1000 ? (num / 1000).toFixed(1) + 'K' :
    num.toString();

  const renderOverview = () => (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {STAT_CARDS.map(({ key, label, icon, color }) => {
          let value: string | number;
          switch (key) {
            case 'totalFragrances': value = analytics.overview.totalFragrances; break;
            case 'totalValue': value = formatInr(analytics.overview.totalValueInr); break;
            case 'avgPrice': value = formatInr(analytics.overview.avgPriceInr); break;
            case 'uniqueBrands': value = analytics.overview.uniqueBrands; break;
            case 'uniqueNotes': value = analytics.overview.uniqueNotes; break;
            case 'collectionScore': value = `${analytics.overview.collectionScore}/100`; break;
            default: value = 0;
          }
          return (
            <div key={key} className="bg-[#151922] border border-white/[0.09] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className={color}>{icon}</span>
              </div>
              <p className="font-mono text-2xl font-bold text-[#F1EEE8] tabular-nums">{value}</p>
              <p className="text-[10px] uppercase tracking-wider text-ash-400">{label}</p>
            </div>
          );
        })}
      </div>

      {/* Top Brands */}
      <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold text-[#F1EEE8]">Top Brands by Count</h3>
        </div>
        <div className="space-y-3">
          {brandStats.slice(0, 5).map((brand, i) => (
            <div key={brand.brand} className="flex items-center gap-4">
              <span className="w-6 text-center font-mono text-xs text-ash-400">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-[#F1EEE8] truncate">{brand.brand}</p>
                <div className="h-1.5 bg-[#10141C] rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-gold-500"
                    style={{ width: `${(brand.count / brandStats[0]?.count || 1) * 100}%` }}
                  />
                </div>
              </div>
              <span className="font-mono text-sm text-gold-400 tabular-nums w-16 text-right">
                {brand.count} ({brand.percentage}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Top Notes */}
      <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold text-[#F1EEE8]">Most Common Notes</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {noteFrequency.slice(0, 15).map(note => (
            <span
              key={note.note}
              className="px-3 py-1.5 bg-[#10141C] border border-white/[0.09] rounded-lg text-xs text-[#F1EEE8] font-medium"
              style={{ opacity: 0.5 + (note.percentage / noteFrequency[0]?.percentage || 1) * 0.5 }}
            >
              {note.note} <span className="text-ash-400 font-normal">({note.count})</span>
            </span>
          ))}
        </div>
      </div>

      {/* Season Coverage */}
      <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold text-[#F1EEE8]">Seasonal Coverage</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {seasonCoverage.map(season => (
            <div key={season.season} className="text-center p-4 bg-[#10141C] border border-white/[0.09] rounded-lg">
              <p className="font-mono text-3xl font-bold text-gold-400">{season.count}</p>
              <p className="text-xs uppercase tracking-wider text-ash-400 capitalize">{season.season}</p>
              <p className="text-[10px] text-ash-500 mt-1">{season.percentage}% of collection</p>
              <div className="h-1.5 bg-[#0B0D12] rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-gold-500"
                  style={{ width: `${season.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderBrands = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-lg font-semibold text-[#F1EEE8]">All Brands ({brandStats.length})</h3>
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode('cards')}
            className={`tactile-press p-2 rounded-lg ${viewMode === 'cards' ? 'bg-gold-500/20 text-gold-400' : 'bg-[#10141C] text-ash-400 hover:text-[#F1EEE8]'}`}
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`tactile-press p-2 rounded-lg ${viewMode === 'table' ? 'bg-gold-500/20 text-gold-400' : 'bg-[#10141C] text-ash-400 hover:text-[#F1EEE8]'}`}
          >
            <BarChart2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {brandStats.map(brand => (
            <div key={brand.brand} className="bg-[#151922] border border-white/[0.09] rounded-xl p-4 space-y-3">
              <h4 className="font-serif text-base font-semibold text-[#F1EEE8]">{brand.brand}</h4>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 bg-[#10141C] rounded-lg">
                  <p className="font-mono text-xl font-bold text-gold-400">{brand.count}</p>
                  <p className="text-[10px] text-ash-400">Fragrances</p>
                </div>
                <div className="p-3 bg-[#10141C] rounded-lg">
                  <p className="font-mono text-xl font-bold text-gold-400">{formatInr(brand.totalValueInr)}</p>
                  <p className="text-[10px] text-ash-400">Total Value</p>
                </div>
                <div className="p-3 bg-[#10141C] rounded-lg">
                  <p className="font-mono text-xl font-bold text-gold-400">{formatInr(brand.avgPriceInr)}</p>
                  <p className="text-[10px] text-ash-400">Avg Price</p>
                </div>
                <div className="p-3 bg-[#10141C] rounded-lg">
                  <p className="font-mono text-xl font-bold text-gold-400">{brand.uniqueNotes}</p>
                  <p className="text-[10px] text-ash-400">Unique Notes</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {brand.topCategories.slice(0, 3).map((cat, i) => (
                  <span key={i} className="px-2 py-0.5 bg-[#10141C] border border-white/[0.09] rounded text-[10px] text-ash-400">
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/[0.09] bg-[#10141C]">
                <th className="p-3 text-left text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Brand</th>
                <th className="p-3 text-right text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Count</th>
                <th className="p-3 text-right text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Value</th>
                <th className="p-3 text-right text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Avg Price</th>
                <th className="p-3 text-right text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Notes</th>
                <th className="p-3 text-right text-[10px] uppercase tracking-wider text-ash-400 font-semibold">% of Collection</th>
              </tr>
            </thead>
            <tbody>
              {brandStats.map(brand => (
                <tr key={brand.brand} className="border-b border-white/[0.05] hover:bg-[#10141C]">
                  <td className="p-3 font-medium text-[#F1EEE8]">{brand.brand}</td>
                  <td className="p-3 font-mono text-gold-400 text-right">{brand.count}</td>
                  <td className="p-3 font-mono text-gold-400 text-right">{formatInr(brand.totalValueInr)}</td>
                  <td className="p-3 font-mono text-gold-400 text-right">{formatInr(brand.avgPriceInr)}</td>
                  <td className="p-3 font-mono text-gold-400 text-right">{brand.uniqueNotes}</td>
                  <td className="p-3 font-mono text-gold-400 text-right">{brand.percentage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderNotes = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-lg font-semibold text-[#F1EEE8]">Note Frequency ({noteFrequency.length} unique notes)</h3>
      </div>

      <div className="bg-[#151922] border border-white/[0.09] rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-white/[0.09] bg-[#10141C]">
              <th className="p-3 text-left text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Note</th>
              <th className="p-3 text-center text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Count</th>
              <th className="p-3 text-center text-[10px] uppercase tracking-wider text-ash-400 font-semibold">% of Collection</th>
              <th className="p-3 text-left text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Top Fragrances</th>
              <th className="p-3 text-left text-[10px] uppercase tracking-wider text-ash-400 font-semibold">Categories</th>
            </tr>
          </thead>
          <tbody>
            {noteFrequency.map(note => (
              <tr key={note.note} className="border-b border-white/[0.05] hover:bg-[#10141C]">
                <td className="p-3 font-medium text-[#F1EEE8]">{note.note}</td>
                <td className="p-3 font-mono text-gold-400 text-center">{note.count}</td>
                <td className="p-3 font-mono text-gold-400 text-center">{note.percentage}%</td>
                <td className="p-3 text-ash-400 text-sm">
                  {note.topFragrances.slice(0, 3).map((f, i) => (
                    <span key={i} className="block truncate">{f.brand} {f.name}</span>
                  ))}
                </td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1">
                    {note.categories.slice(0, 4).map((cat, i) => (
                      <span key={i} className="px-1.5 py-0.5 bg-[#10141C] border border-white/[0.09] rounded text-[9px] text-ash-400">
                        {cat}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderPrices = () => (
    <div className="space-y-6">
      {/* Price Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5 text-center">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Min Price</p>
          <p className="font-mono text-2xl font-bold text-gold-400">{formatInr(priceAnalysis.minPriceInr)}</p>
          <p className="text-[10px] text-ash-500 mt-1">{priceAnalysis.cheapestFragrance?.brand} {priceAnalysis.cheapestFragrance?.name}</p>
        </div>
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5 text-center">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Max Price</p>
          <p className="font-mono text-2xl font-bold text-gold-400">{formatInr(priceAnalysis.maxPriceInr)}</p>
          <p className="text-[10px] text-ash-500 mt-1">{priceAnalysis.mostExpensiveFragrance?.brand} {priceAnalysis.mostExpensiveFragrance?.name}</p>
        </div>
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5 text-center">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Avg Price</p>
          <p className="font-mono text-2xl font-bold text-gold-400">{formatInr(priceAnalysis.avgPriceInr)}</p>
          <p className="text-[10px] text-ash-500 mt-1">Across {priceAnalysis.totalFragrances} fragrances</p>
        </div>
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5 text-center">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Median</p>
          <p className="font-mono text-2xl font-bold text-gold-400">{formatInr(priceAnalysis.medianPriceInr)}</p>
          <p className="text-[10px] text-ash-500 mt-1">Std Dev: {formatInr(priceAnalysis.stdDevInr)}</p>
        </div>
      </div>

      {/* Price Distribution */}
      <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5">
        <h3 className="font-serif text-lg font-semibold text-[#F1EEE8] mb-4">Price Distribution</h3>
        <div className="space-y-3">
          {priceAnalysis.priceDistribution.map((bucket, i) => (
            <div key={i} className="flex items-center gap-4">
              <span className="w-28 font-mono text-xs text-ash-400">{bucket.range}</span>
              <div className="flex-1 h-6 bg-[#10141C] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gold-500 rounded-full transition-all"
                  style={{ width: `${(bucket.count / Math.max(...priceAnalysis.priceDistribution.map(b => b.count))) * 100}%` }}
                />
              </div>
              <span className="w-16 font-mono text-xs text-gold-400 text-right">{bucket.count}</span>
              <span className="w-20 font-mono text-xs text-ash-400 text-right">{bucket.percentage}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Price by Category */}
      <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5">
        <h3 className="font-serif text-lg font-semibold text-[#F1EEE8] mb-4">Average Price by Category</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {Object.entries(priceAnalysis.priceByCategory)
            .sort(([,a], [,b]) => b - a)
            .map(([category, avgPrice]) => (
              <div key={category} className="p-3 bg-[#10141C] border border-white/[0.09] rounded-lg text-center">
                <p className="font-mono text-lg font-bold text-gold-400">{formatInr(avgPrice)}</p>
                <p className="text-[10px] uppercase tracking-wider text-ash-400">{category}</p>
              </div>
            ))}
        </div>
      </div>
    </div>
  );

  const renderSeasons = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-lg font-semibold text-[#F1EEE8]">Seasonal Coverage</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {seasonCoverage.map(season => (
          <div key={season.season} className="bg-[#151922] border border-white/[0.09] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-base font-semibold text-[#F1EEE8] capitalize">{season.season}</h4>
              <span className="font-mono text-xl font-bold text-gold-400">{season.count}</span>
            </div>
            <div className="h-2 bg-[#10141C] rounded-full overflow-hidden">
              <div
                className="h-full bg-gold-500 rounded-full"
                style={{ width: `${season.percentage}%` }}
              />
            </div>
            <p className="text-[10px] text-ash-400">{season.percentage}% of collection</p>
            <div className="flex flex-wrap gap-1.5">
              {season.topNotes.slice(0, 4).map((note, i) => (
                <span key={i} className="px-2 py-0.5 bg-[#10141C] border border-white/[0.09] rounded text-[10px] text-ash-400">
                  {note}
                </span>
              ))}
            </div>
            <div className="pt-2 border-t border-white/[0.08]">
              <p className="text-[10px] text-ash-500">Best for: {season.bestFor.slice(0, 3).join(', ')}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Seasonal Gaps */}
      {gaps.filter(g => g.type === 'seasonal').length > 0 && (
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-5">
          <h3 className="font-serif text-lg font-semibold text-[#F1EEE8] mb-4 flex items-center gap-2">
            <Target className="w-4 h-4 text-gold-400" /> Seasonal Gaps
          </h3>
          <div className="space-y-2">
            {gaps.filter(g => g.type === 'seasonal').map(gap => (
              <div key={gap.description} className="p-3 bg-[#10141C] border border-white/[0.09] rounded-lg flex items-center justify-between">
                <div>
                  <p className="text-sm text-[#F1EEE8]">{gap.description}</p>
                  <p className="text-[10px] text-ash-400">Suggested: {gap.suggestions.slice(0, 3).join(', ')}</p>
                </div>
                <span className={`px-2 py-1 rounded text-[10px] font-medium ${
                  gap.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                  gap.priority === 'medium' ? 'bg-gold-500/20 text-gold-400' :
                  'bg-emerald-500/20 text-emerald-400'
                }`}>
                  {gap.priority}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderGaps = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-lg font-semibold text-[#F1EEE8]">Collection Gaps ({gaps.length})</h3>
      </div>

      {gaps.length === 0 ? (
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-8 text-center">
          <Award className="w-12 h-12 mx-auto text-emerald-400 mb-4" />
          <h3 className="font-serif text-xl text-[#F1EEE8] mb-2">Well Rounded Collection!</h3>
          <p className="text-ash-400">No significant gaps detected in your collection</p>
        </div>
      ) : (
        <div className="space-y-3">
          {gaps.map((gap, i) => (
            <div
              key={i}
              className={`bg-[#151922] border border-white/[0.09] rounded-xl p-4 space-y-3 ${
                gap.priority === 'high' ? 'border-red-500/30' :
                gap.priority === 'medium' ? 'border-gold-500/30' : 'border-emerald-500/30'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                      gap.type === 'note' ? 'bg-pink-500/20 text-pink-400' :
                      gap.type === 'category' ? 'bg-blue-500/20 text-blue-400' :
                      gap.type === 'seasonal' ? 'bg-orange-500/20 text-orange-400' :
                      gap.type === 'price' ? 'bg-emerald-500/20 text-emerald-400' :
                      gap.type === 'brand' ? 'bg-purple-500/20 text-purple-400' :
                      'bg-ash-500/20 text-ash-400'
                    }`}>
                      {gap.type}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                      gap.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                      gap.priority === 'medium' ? 'bg-gold-500/20 text-gold-400' :
                      'bg-emerald-500/20 text-emerald-400'
                    }`}>
                      {gap.priority} priority
                    </span>
                  </div>
                  <p className="text-sm text-[#F1EEE8]">{gap.description}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {gap.suggestions.map((suggestion, si) => (
                  <span key={si} className="px-3 py-1 bg-[#10141C] border border-white/[0.09] rounded-lg text-xs text-gold-400 font-medium">
                    + {suggestion}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderTab = () => {
    switch (activeTab) {
      case 'overview': return renderOverview();
      case 'brands': return renderBrands();
      case 'notes': return renderNotes();
      case 'prices': return renderPrices();
      case 'seasons': return renderSeasons();
      case 'gaps': return renderGaps();
      default: return renderOverview();
    }
  };

  return (
    <div className="animate-atelier-reveal space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-gold-500">Analytics Dashboard</p>
          <h2 className="font-serif text-2xl font-semibold text-[#F1EEE8]">
            Collection Insights
          </h2>
          <p className="text-sm text-ash-400 mt-1">
            Deep dive into your fragrance collection
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-2">
        <div className="flex flex-wrap gap-1" role="tablist">
          {VIEW_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => { triggerHaptic('select'); setActiveTab(tab.id); }}
              className={`tactile-press flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-gold-500 text-[#0B0D12]'
                  : 'text-ash-400 hover:text-[#F1EEE8] hover:bg-[#10141C]'
              }`}
              role="tab"
              aria-selected={activeTab === tab.id}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="animate-fade-in">
        {ownedFragrances.length === 0 ? (
          <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-8 text-center">
            <BarChart2 className="w-12 h-12 mx-auto text-ash-400 mb-4" />
            <h3 className="font-serif text-xl text-[#F1EEE8] mb-2">No fragrances in collection</h3>
            <p className="text-ash-400">Add fragrances to your collection (not wishlist) to see analytics</p>
          </div>
        ) : (
          renderTab()
        )}
      </div>
    </div>
  );
};