/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Droplets,
  Globe,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { ActiveTab, CollectionStatus, FragranceEntry } from '../types';
import { COLLECTION_CAMPAIGN_MEDIA } from '../src/data/initialFragrances';
import {
  formatInr,
  getOlfactoryTheme,
  isFragranceReviewed,
  matchesFragranceSearch,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { FragranceCard } from './FragranceCard';

interface DashboardViewProps {
  fragrances: FragranceEntry[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectFragrance: (f: FragranceEntry) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleFavorite: (id: string) => void;
  onChangeStatus: (id: string, status: CollectionStatus) => void;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onRefreshAllPrices: () => void;
  isRefreshingPrices: boolean;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  syncStatusMessage: string;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResearchOnline?: (query: string) => void;
  heroFragrance?: FragranceEntry | null;
  heroImagesById?: Record<string, string>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  fragrances,
  searchQuery,
  onSearchChange,
  onSelectFragrance,
  onSelectTab,
  onToggleFavorite,
  onChangeStatus,
  compareIds,
  onToggleCompare,
  onRefreshAllPrices,
  isRefreshingPrices,
  userEmail,
  onSignIn,
  onSignOut,
  syncStatusMessage,
  onExportJson,
  onImportJson,
  onResearchOnline,
  heroFragrance,
  heroImagesById,
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const totalCount = fragrances.length;
  const reviewedFragrances = fragrances.filter((f) => isFragranceReviewed(f.review));
  const ratedFragrances = fragrances.filter((f) => f.review.personalRating !== null);
  const avgRating =
    ratedFragrances.length > 0
      ? (
          ratedFragrances.reduce((sum, f) => sum + (f.review.personalRating ?? 0), 0) /
          ratedFragrances.length
        ).toFixed(1)
      : null;
  const ownedCount = fragrances.filter((f) => f.collectionStatus === 'owned').length;

  const priced = fragrances.filter(
    (f) => f.pricing.sellingPriceInr !== null && f.pricing.sellingPriceInr > 0
  );
  const lowestPriced =
    priced.length > 0
      ? priced.reduce((best, cur) =>
          (cur.pricing.sellingPriceInr ?? Infinity) < (best.pricing.sellingPriceInr ?? Infinity)
            ? cur
            : best
        )
      : null;

  const filteredMatches = searchQuery.trim()
    ? fragrances.filter((f) => matchesFragranceSearch(f, searchQuery))
    : [];

  const recentlyAdded = [...fragrances].sort((a, b) => b.addedOrder - a.addedOrder).slice(0, 4);
  const highestRated = [...ratedFragrances]
    .sort((a, b) => (b.review.personalRating ?? 0) - (a.review.personalRating ?? 0))
    .slice(0, 4);

  const activeHeroFragrance =
    heroFragrance ??
    fragrances.find((f) => Boolean(COLLECTION_CAMPAIGN_MEDIA[f.id])) ??
    fragrances[0] ??
    null;
  const heroCampaign = activeHeroFragrance ? COLLECTION_CAMPAIGN_MEDIA[activeHeroFragrance.id] : null;
  const rawExternalHero =
    !heroCampaign && activeHeroFragrance ? heroImagesById?.[activeHeroFragrance.id] || '' : '';
  const externalHeroUrl = rawExternalHero && rawExternalHero !== '__none__' ? rawExternalHero : '';

  useEffect(() => {
    setHeroImgFailed(false);
  }, [activeHeroFragrance?.id, externalHeroUrl]);

  const scrollToArchive = () => {
    triggerHaptic('tap');
    const target = document.getElementById('collection-showcase');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const fullBleedHeroSrc = heroCampaign?.image || (!heroImgFailed ? externalHeroUrl : '');

  return (
    <div className="space-y-16">
      {/* Full-Bleed Editorial Hero: Foreground Typography Directly in Front of Collection Model Campaign */}
      <section className="relative bg-[#0C0B0A] text-[#FAF7F2] border-b border-white/10 min-h-[540px] lg:min-h-[600px] flex items-end lg:items-center">
        {/* Background Layer (clipped safely so search dropdown below is never clipped) */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {fullBleedHeroSrc ? (
            <>
              <img
                src={fullBleedHeroSrc}
                alt={
                  heroCampaign?.alt ||
                  `${activeHeroFragrance?.brand || ''} ${activeHeroFragrance?.name || ''} editorial campaign`
                }
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className={`w-full h-full object-cover ${heroCampaign?.objectPosition || 'object-center'}`}
              />
              {/* Subtle directional scrim: lets the real plaster wall & portrait breathe while maintaining crisp contrast */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[#0C0B0A]/45 md:bg-transparent md:bg-gradient-to-r md:from-[#0C0B0A]/75 md:via-[#0C0B0A]/25 md:to-transparent"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0C0B0A]/90 via-[#0C0B0A]/20 to-transparent"
              />
            </>
          ) : (
            <div aria-hidden="true" className="absolute inset-0 bg-[#0C0B0A]">
              {activeHeroFragrance?.imageUrl && (
                <div className="hidden md:flex absolute inset-y-0 right-0 w-[48%] items-center justify-center pr-10 lg:pr-16">
                  <div className="relative w-72 h-72 lg:w-88 lg:h-88 rounded-2xl studio-bottle-stage border border-[#E5A93C]/25 shadow-[0_32px_80px_-16px_rgba(229,169,60,0.22)] flex items-center justify-center p-6">
                    <img
                      src={activeHeroFragrance.imageUrl}
                      alt={`${activeHeroFragrance.brand} ${activeHeroFragrance.name}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain mix-blend-multiply drop-shadow-[0_24px_34px_rgba(20,18,16,0.24)]"
                    />
                  </div>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0C0B0A]/90 via-transparent to-transparent"
              />
            </div>
          )}
        </div>

        <div className="relative z-20 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 flex flex-col justify-between gap-12">
          <div className="space-y-7 max-w-xl">
            <div className="space-y-2.5">
              <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#E5A93C]">
                Fragpedia
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.85rem] font-semibold leading-[1.05] tracking-tight text-[#FAF7F2]">
                Explore. <em className="italic font-normal text-[#E5A93C]">Experience.</em> Remember.
              </h1>
            </div>

            {/* Search Bar with Instant Above-the-Fold Results */}
            <div ref={searchContainerRef} className="relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = searchQuery.trim();
                  if (!trimmed) return;
                  triggerHaptic('tap');
                  if (filteredMatches.length > 0) {
                    setIsSearchOpen(false);
                    scrollToArchive();
                  } else if (onResearchOnline) {
                    setIsSearchOpen(false);
                    onResearchOnline(trimmed);
                  }
                }}
                className="relative"
              >
                <Search className="w-4 h-4 text-[#E5A93C] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  role="searchbox"
                  value={searchQuery}
                  onFocus={() => setIsSearchOpen(true)}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setIsSearchOpen(false);
                    }
                  }}
                  placeholder="Search fragrance, house, or note (cardamom, bergamot, tea)..."
                  aria-label="Search fragrances by name, brand, or notes"
                  className="w-full pl-11 pr-10 py-3.5 rounded-lg bg-[#141210] border border-white/20 text-sm text-[#FAF7F2] placeholder-[#A89F94] focus:outline-none focus:border-[#E5A93C] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('subtle');
                      onSearchChange('');
                      setIsSearchOpen(false);
                    }}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#8E8478] hover:text-[#FAF7F2] hover:bg-white/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>

              {isSearchOpen && searchQuery.trim().length > 0 && (
                <div
                  role="region"
                  aria-label="Instant fragrance search results"
                  className="animate-atelier-reveal absolute left-0 right-0 top-full mt-2 z-40 rounded-xl bg-[#161311] border border-[#E5A93C]/40 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.85)] overflow-hidden text-left"
                >
                  <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em] text-[#A89F94]">
                    <span className="tabular-nums">
                      {filteredMatches.length} {filteredMatches.length === 1 ? 'Match' : 'Matches'} in Archive
                    </span>
                    {filteredMatches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsSearchOpen(false);
                          scrollToArchive();
                        }}
                        className="text-[#E5A93C] hover:underline font-medium normal-case tracking-normal text-xs"
                      >
                        View all below
                      </button>
                    )}
                  </div>

                  {filteredMatches.length > 0 ? (
                    <ul className="max-h-60 overflow-y-auto divide-y divide-white/10">
                      {filteredMatches.slice(0, 6).map((f) => {
                        const theme = getOlfactoryTheme(f);
                        return (
                          <li key={f.id}>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('tap');
                                setIsSearchOpen(false);
                                onSelectFragrance(f);
                              }}
                              className="w-full px-4 py-3 flex items-center gap-3.5 hover:bg-white/[0.05] transition-colors text-left"
                            >
                              <div className="w-10 h-10 rounded-lg studio-bottle-stage border border-white/15 shrink-0 flex items-center justify-center overflow-hidden">
                                {f.imageUrl ? (
                                  <img
                                    src={f.imageUrl}
                                    alt={f.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-contain p-1 mix-blend-multiply"
                                  />
                                ) : (
                                  <Droplets className="w-4 h-4" style={{ color: theme.barHex }} />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[11px] uppercase tracking-[0.1em] text-[#E5A93C] font-medium truncate">
                                  {f.brand} · {theme.label}
                                </p>
                                <p className="font-serif text-base font-medium text-[#FAF7F2] truncate">
                                  {f.name}
                                </p>
                                <p className="text-[11px] text-[#A89F94] truncate">
                                  {[...f.notes.top.slice(0, 3), ...f.notes.heart.slice(0, 2)].join(', ')}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono text-xs font-medium text-[#FAF7F2] tabular-nums">
                                  {formatInr(f.pricing.sellingPriceInr)}
                                </p>
                                <p className="text-[10px] text-[#A89F94] mt-0.5">Open dossier</p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="px-4 py-4 text-xs text-[#C5BCB0]">
                      No saved bottles in your collection match “{searchQuery.trim()}”.
                    </div>
                  )}

                  {onResearchOnline && (
                    <div className="border-t border-white/10 bg-[#0C0B0A] px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-xs text-[#A89F94] hidden sm:inline">
                        Looking for a new bottle?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap');
                          setIsSearchOpen(false);
                          onResearchOnline(searchQuery.trim());
                        }}
                        className="tactile-press ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93C] text-[#0C0B0A] text-xs font-semibold hover:bg-[#F3BC56] whitespace-nowrap"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Search &amp; Add “{searchQuery.trim()}”</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Primary Quick Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectTab('compare');
                }}
                className="tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-[#E5A93C] text-[#0C0B0A] text-xs font-semibold rounded-lg hover:bg-[#F3BC56] whitespace-nowrap shrink-0"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Compare Bottles</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectTab('journal');
                }}
                className="tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-[#9F1239] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#BE123C] whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Personal Journal</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onRefreshAllPrices();
                }}
                disabled={isRefreshingPrices}
                className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#141210] border border-white/20 text-[#FAF7F2] text-xs font-medium rounded-lg hover:border-[#E5A93C]/60 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
                <span>{isRefreshingPrices ? 'Checking Stores...' : 'Refresh Prices'}</span>
              </button>
            </div>
          </div>

          {/* Bottom Bar: 4-Column Architectural Metrics + Featured Collection Bottle Attribution */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-t border-white/15 pt-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:divide-x sm:divide-white/15 flex-1 max-w-2xl">
              <div className="sm:pr-4">
                <p className="text-[11px] tracking-[0.12em] uppercase text-[#B7ADA0]">Collection</p>
                <p className="font-mono text-xl font-medium text-[#FAF7F2] mt-0.5 tabular-nums">
                  {totalCount}
                  <span className="font-sans text-xs text-[#B7ADA0] ml-1.5">({ownedCount} owned)</span>
                </p>
              </div>

              <div className="sm:px-4">
                <p className="text-[11px] tracking-[0.12em] uppercase text-[#B7ADA0]">Reviewed</p>
                <p className="font-mono text-xl font-medium text-[#FAF7F2] mt-0.5 tabular-nums">
                  {reviewedFragrances.length}
                  <span className="text-sm text-[#B7ADA0]"> / {totalCount}</span>
                </p>
              </div>

              <div className="sm:px-4">
                <p className="text-[11px] tracking-[0.12em] uppercase text-[#B7ADA0]">Avg Rating</p>
                <p className="font-mono text-xl font-medium text-[#E5A93C] mt-0.5 tabular-nums">
                  {avgRating ? `${avgRating} / 10` : '—'}
                </p>
              </div>

              <div className="sm:pl-4">
                <p className="text-[11px] tracking-[0.12em] uppercase text-[#B7ADA0]">Best Price</p>
                <p className="font-mono text-xl font-medium text-[#2DD4BF] mt-0.5 tabular-nums">
                  {lowestPriced ? formatInr(lowestPriced.pricing.sellingPriceInr) : '—'}
                </p>
              </div>
            </div>

            {activeHeroFragrance && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectFragrance(activeHeroFragrance);
                }}
                className="tactile-press group inline-flex items-center gap-2 text-left text-xs text-[#E4DDD4] hover:text-[#E5A93C] transition-colors self-start lg:self-end"
              >
                <span className="uppercase tracking-[0.12em] text-[#B7ADA0] text-[10px]">
                  In Frame:
                </span>
                <span className="font-serif text-sm font-medium text-[#FAF7F2] group-hover:text-[#E5A93C]">
                  {activeHeroFragrance.brand} · {activeHeroFragrance.name}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E5A93C]" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div id="collection-showcase" className="scroll-mt-20 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Live Search Results (when active) */}
        {searchQuery.trim() && (
          <section className="animate-atelier-reveal space-y-5">
            <div className="flex items-center justify-between border-b border-[#E4D8C7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#141210]">
                  Search Results for “{searchQuery}”
                </h2>
                <p className="text-xs text-[#6B5F52] mt-0.5 tabular-nums">
                  {filteredMatches.length} matching fragrance{filteredMatches.length === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  onSearchChange('');
                }}
                className="tactile-press text-xs font-medium text-[#B45309] hover:underline"
              >
                Clear search
              </button>
            </div>

            {filteredMatches.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {filteredMatches.map((fragrance, idx) => (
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
              <div className="border-y border-[#E4D8C7] py-10 text-center space-y-3">
                <p className="font-serif text-xl text-[#141210]">No matching fragrances in your archive</p>
                <p className="text-xs text-[#6B5F52]">
                  Try another brand, note, or look it up online to add it directly.
                </p>
                {onResearchOnline && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap');
                        onResearchOnline(searchQuery.trim());
                      }}
                      className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1F1B18]"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>Search &amp; Add “{searchQuery.trim()}” Online</span>
                    </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* Recently Added Fragrances */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4D8C7] pb-4">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#0F766E]">
                Curated Bottles
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#141210] mt-1">
                Recently Added Fragrances
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onSelectTab('collection');
              }}
              className="tactile-press inline-flex items-center gap-1.5 text-sm font-medium text-[#141210] hover:text-[#B45309] whitespace-nowrap shrink-0"
            >
              <span>Browse full collection</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentlyAdded.map((fragrance, idx) => (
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
        </section>

        {/* Highest-Rated Fragrances */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4D8C7] pb-4">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#9F1239]">
                Personal Evaluations
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#141210] mt-1">
                My Highest-Rated Fragrances
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onSelectTab('journal');
              }}
              className="tactile-press inline-flex items-center gap-1.5 text-sm font-medium text-[#141210] hover:text-[#9F1239] whitespace-nowrap shrink-0"
            >
              <span>Open personal journal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {highestRated.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {highestRated.map((fragrance, idx) => (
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
            <div className="border-y border-[#E4D8C7] py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1 max-w-2xl">
                <h3 className="font-serif text-2xl font-semibold text-[#141210]">
                  No personal ratings logged yet
                </h3>
                <p className="text-sm text-[#5A5046] leading-relaxed">
                  Open any bottle or visit your journal to log how it wears, longevity, and your score out of 10.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectTab('journal');
                }}
                className="tactile-press px-5 py-2.5 bg-[#9F1239] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#BE123C] whitespace-nowrap shrink-0"
              >
                Write First Review
              </button>
            </div>
          )}
        </section>

        {/* Persistence, Cloud Sync & Backup Strip */}
        <section className="border-t border-[#E4D8C7] pt-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0F766E]">
              <ShieldCheck className="w-4 h-4" />
              <span>Automatic Persistence &amp; Backup</span>
            </div>
            <p className="text-sm text-[#141210] font-medium">
              {userEmail
                ? `Signed in as ${userEmail} · Cloud Sync & Local Backup active`
                : 'Saved automatically to this browser'}
            </p>
            <p className="text-xs text-[#6B5F52]">{syncStatusMessage}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {userEmail ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignOut();
                }}
                className="tactile-press px-4 py-2 bg-[#F3ECE1] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0] whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignIn();
                }}
                className="tactile-press px-4 py-2 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1F1B18] whitespace-nowrap shrink-0"
              >
                Sign In with Google to Sync
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onExportJson();
              }}
              className="tactile-press px-4 py-2 bg-[#F3ECE1] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0] whitespace-nowrap shrink-0"
            >
              Export Backup (.json)
            </button>

            <label
              onClick={() => triggerHaptic('subtle')}
              className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#F3ECE1] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Restore Backup</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJson(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
