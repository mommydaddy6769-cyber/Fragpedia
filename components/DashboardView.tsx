/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Droplets,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { ActiveTab, CollectionStatus, FragranceEntry } from '../types';
import { HERO_BANNER_IMAGE } from '../src/data/initialFragrances';
import { formatInr, isFragranceReviewed, matchesFragranceSearch } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { ScrollReveal } from '../src/components/ScrollReveal';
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
}) => {
  const [scrollY, setScrollY] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  const scrollToArchive = () => {
    triggerHaptic('tap');
    const target = document.getElementById('collection-showcase');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollCueOpacity = Math.max(0, 1 - scrollY / 140);
  const heroParallaxY = Math.min(scrollY * 0.16, 56);

  return (
    <div className="animate-atelier-reveal space-y-16 sm:space-y-20">
      {/* Full-Viewport Centered Editorial Hero */}
      <section className="relative min-h-[calc(100vh-4rem)] flex flex-col justify-between bg-[#0A111D] text-[#F9F6F0] border-b border-[#1D2B42]">
        {/* Atmospheric Photography Layer */}
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none"
        >
          <div
            className="absolute inset-0"
            style={{ transform: `translateY(${heroParallaxY}px)` }}
          >
            <img
              src={HERO_BANNER_IMAGE}
              alt="Fragpedia luxury perfume flacons, bergamot peel, cardamom pods, and blotter strips on dark slate and travertine"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-bottom animate-hero-settle opacity-85"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-[#0A111D]/88 via-[#0A111D]/58 to-[#0A111D]/92" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 75% 58% at 50% 38%, rgba(10, 17, 29, 0.25) 0%, rgba(10, 17, 29, 0.72) 100%)',
            }}
          />
        </div>

        {/* Top Spacer */}
        <div className="h-6 sm:h-10 shrink-0" aria-hidden="true" />

        {/* Centered Middle Text & Search Centerpiece */}
        <div className="relative z-30 max-w-[920px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 text-center space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-[0.22em] uppercase text-[#DFC484]">
              Fragpedia · Olfactory Archive &amp; Indian Retail Ledger
            </p>
            <h1 className="font-serif text-4xl sm:text-6xl lg:text-[4.65rem] font-medium leading-[1.03] tracking-tight text-[#F9F6F0]">
              Explore. <em className="italic font-normal text-[#DFC484]">Experience.</em> Remember.
            </h1>
            <p className="text-sm sm:text-base text-[#D7DDE7] max-w-xl mx-auto leading-relaxed">
              Research verified olfactory note pyramids, compare live full-bottle retail prices across India, and record how each fragrance unfolds on your skin.
            </p>
          </div>

          {/* Centered Search & Quick Actions */}
          <div className="max-w-xl mx-auto space-y-5">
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
                <Search className="w-4 h-4 text-[#DFC484]/80 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  placeholder="Search fragrance, house, or raw note (e.g. cardamom, bergamot, tea)..."
                  aria-label="Search fragrances by name, brand, or notes"
                  className="w-full pl-11 pr-10 py-3.5 rounded-lg bg-[#0F192B]/85 backdrop-blur-md border border-[#D6CCBA]/30 text-sm text-[#F9F6F0] placeholder-[#9CA8BA] focus:outline-none focus:border-[#C4A259] transition-colors shadow-[0_12px_32px_-12px_rgba(0,0,0,0.5)]"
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
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#9CA8BA] hover:text-[#F9F6F0] hover:bg-white/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>

              {/* Above-the-Fold Instant Search Dropdown */}
              {isSearchOpen && searchQuery.trim().length > 0 && (
                <div
                  role="region"
                  aria-label="Instant fragrance search results"
                  className="animate-atelier-reveal absolute left-0 right-0 top-full mt-2 z-40 rounded-xl bg-[#0F192B]/98 backdrop-blur-xl border border-[#C4A259]/40 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.7)] overflow-hidden text-left"
                >
                  <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em] text-[#9CA8BA]">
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
                        className="text-[#DFC484] hover:underline font-medium normal-case tracking-normal text-xs"
                      >
                        View all below
                      </button>
                    )}
                  </div>

                  {filteredMatches.length > 0 ? (
                    <ul className="max-h-60 overflow-y-auto divide-y divide-white/10">
                      {filteredMatches.slice(0, 6).map((f) => (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap');
                              setIsSearchOpen(false);
                              onSelectFragrance(f);
                            }}
                            className="w-full px-4 py-3 flex items-center gap-3.5 hover:bg-white/[0.06] transition-colors text-left"
                          >
                            <div className="w-10 h-10 rounded-lg studio-bottle-stage border border-[#D6CCBA]/30 shrink-0 flex items-center justify-center overflow-hidden">
                              {f.imageUrl ? (
                                <img
                                  src={f.imageUrl}
                                  alt={f.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-contain p-1 mix-blend-multiply"
                                />
                              ) : (
                                <Droplets className="w-4 h-4 text-[#235A56]" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] uppercase tracking-[0.1em] text-[#DFC484] font-medium truncate">
                                {f.brand}
                              </p>
                              <p className="font-serif text-base font-medium text-[#F9F6F0] truncate">
                                {f.name}
                              </p>
                              <p className="text-[11px] text-[#9CA8BA] truncate">
                                {[...f.notes.top.slice(0, 3), ...f.notes.heart.slice(0, 2)].join(', ')}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono text-xs font-medium text-[#F9F6F0] tabular-nums">
                                {formatInr(f.pricing.sellingPriceInr)}
                              </p>
                              <p className="text-[10px] text-[#9CA8BA] mt-0.5">Open dossier</p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-4 py-4 text-xs text-[#B7C1D1]">
                      No saved bottles in your collection match “{searchQuery.trim()}”.
                    </div>
                  )}

                  {onResearchOnline && (
                    <div className="border-t border-white/10 bg-[#0A111D]/80 px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-xs text-[#9CA8BA] hidden sm:inline">
                        Looking for a new bottle?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap');
                          setIsSearchOpen(false);
                          onResearchOnline(searchQuery.trim());
                        }}
                        className="tactile-press ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C4A259] text-[#0E1726] text-xs font-semibold hover:bg-[#DFC484] whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Research &amp; Add “{searchQuery.trim()}”</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectTab('compare');
                }}
                className="tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-[#C4A259] text-[#0E1726] text-xs font-semibold rounded-lg hover:bg-[#DFC484] shadow-sm whitespace-nowrap shrink-0"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Open Comparison Table</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectTab('journal');
                }}
                className="tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F192B]/75 backdrop-blur-md border border-[#D6CCBA]/25 text-[#F9F6F0] text-xs font-medium rounded-lg hover:border-[#C4A259] whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#DFC484]" />
                <span>Personal Fragrance Journal</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onRefreshAllPrices();
                }}
                disabled={isRefreshingPrices}
                className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-transparent border border-white/15 text-[#D7DDE7] text-xs font-medium rounded-lg hover:text-[#F9F6F0] hover:border-white/35 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
                <span>{isRefreshingPrices ? 'Checking Indian Stores...' : 'Refresh Prices'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Lower Hero: Architectural Hairline Metrics + Animated Scroll-Down Cue */}
        <div className="relative z-10 max-w-[1040px] mx-auto w-full px-4 sm:px-6 lg:px-8 pb-7 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-white/15 pt-5 gap-y-4 sm:divide-x sm:divide-white/15">
            <div className="sm:px-5 first:sm:pl-0 text-center sm:text-left">
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#9CA8BA]">Collection</p>
              <p className="font-mono text-xl sm:text-2xl font-medium text-[#F9F6F0] mt-0.5 tabular-nums">
                {totalCount}
                <span className="font-sans text-xs text-[#9CA8BA] ml-2">({ownedCount} owned)</span>
              </p>
            </div>

            <div className="sm:px-5 text-center sm:text-left">
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#9CA8BA]">Reviewed</p>
              <p className="font-mono text-xl sm:text-2xl font-medium text-[#F9F6F0] mt-0.5 tabular-nums">
                {reviewedFragrances.length}
                <span className="text-sm text-[#8E9BAE]"> / {totalCount}</span>
              </p>
            </div>

            <div className="sm:px-5 text-center sm:text-left">
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#9CA8BA]">Avg Rating</p>
              <p className="font-mono text-xl sm:text-2xl font-medium text-[#DFC484] mt-0.5 tabular-nums">
                {avgRating ? `${avgRating} / 10` : '—'}
              </p>
            </div>

            <div className="sm:px-5 last:sm:pr-0 text-center sm:text-left">
              <p className="text-[11px] tracking-[0.12em] uppercase text-[#9CA8BA]">Best Bottle</p>
              <p className="font-mono text-xl sm:text-2xl font-medium text-[#F9F6F0] mt-0.5 tabular-nums">
                {lowestPriced ? formatInr(lowestPriced.pricing.sellingPriceInr) : '—'}
              </p>
            </div>
          </div>

          {/* Animated Scroll-Down Indicator */}
          <div
            className="flex justify-center transition-opacity duration-300"
            style={{ opacity: scrollCueOpacity }}
          >
            <button
              type="button"
              onClick={scrollToArchive}
              className="tactile-press group inline-flex flex-col items-center gap-2 text-[#DFC484]/90 hover:text-[#F9F6F0] focus-visible:outline-2 focus-visible:outline-[#C4A259] rounded px-3 py-1"
            >
              <span className="text-[11px] font-medium tracking-[0.2em] uppercase">
                Scroll to explore
              </span>
              <span
                aria-hidden="true"
                className="relative w-px h-7 bg-white/20 overflow-hidden block"
              >
                <span className="animate-scroll-line absolute inset-x-0 top-0 h-3.5 bg-gradient-to-b from-transparent via-[#DFC484] to-[#DFC484]" />
              </span>
              <ChevronDown className="w-4 h-4 animate-scroll-chevron" />
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div id="collection-showcase" className="scroll-mt-20 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Live Search Results */}
        {searchQuery.trim() && (
          <section className="animate-atelier-reveal space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0E1726]">
                  Search Results for “{searchQuery}”
                </h2>
                <p className="text-xs text-[#596475] mt-0.5 tabular-nums">
                  {filteredMatches.length} matching fragrance{filteredMatches.length === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  onSearchChange('');
                }}
                className="tactile-press text-xs font-medium text-[#235A56] hover:underline"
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
              <div className="border-y border-[#E5DDD0] py-10 text-center space-y-3">
                <p className="font-serif text-xl text-[#0E1726]">No matching fragrances in your archive</p>
                <p className="text-xs text-[#596475]">
                  Try another brand, note (such as pineapple, vanilla, or black tea), or look it up online to add it.
                </p>
                {onResearchOnline && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onResearchOnline(searchQuery.trim());
                    }}
                    className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#0E1726] text-[#F9F6F0] text-xs font-medium rounded-lg hover:bg-[#17243A]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#DFC484]" />
                    <span>Research &amp; Add “{searchQuery.trim()}” Online</span>
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* Recently Added Fragrances */}
        <ScrollReveal>
          <section className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DDD0] pb-5">
              <div>
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#235A56]">
                  Curated Editions
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0E1726] mt-1">
                  Recently Added Fragrances
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectTab('collection');
                }}
                className="tactile-press inline-flex items-center gap-1.5 text-sm font-medium text-[#0E1726] hover:text-[#235A56] whitespace-nowrap shrink-0"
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
        </ScrollReveal>

        {/* Highest-Rated Fragrances */}
        <ScrollReveal delayMs={80}>
          <section className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DDD0] pb-5">
              <div>
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#4A665B]">
                  Personal Evaluations
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0E1726] mt-1">
                  My Highest-Rated Fragrances
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectTab('journal');
                }}
                className="tactile-press inline-flex items-center gap-1.5 text-sm font-medium text-[#0E1726] hover:text-[#235A56] whitespace-nowrap shrink-0"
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
              <div className="border-y border-[#E5DDD0] py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-1.5 max-w-2xl">
                  <h3 className="font-serif text-2xl font-semibold text-[#0E1726]">
                    Your personal ratings are empty by design
                  </h3>
                  <p className="text-sm text-[#4F5A6B] leading-relaxed">
                    Fragpedia never fabricates personal opinions. Open any bottle above or visit your Personal Fragrance Journal to log your first spray impression, longevity, and score out of 10.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSelectTab('journal');
                  }}
                  className="tactile-press px-5 py-2.5 bg-[#0E1726] text-[#F9F6F0] text-xs font-medium rounded-lg hover:bg-[#17243A] shadow-xs whitespace-nowrap shrink-0"
                >
                  Write First Review
                </button>
              </div>
            )}
          </section>
        </ScrollReveal>

        {/* Persistence, Cloud Sync & Backup Strip */}
        <ScrollReveal delayMs={100}>
          <section className="border-t border-[#E5DDD0] pt-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#235A56]">
                <ShieldCheck className="w-4 h-4" />
                <span>Automatic Persistence &amp; Backup</span>
              </div>
              <p className="text-sm text-[#0E1726] font-medium">
                {userEmail
                  ? `Signed in as ${userEmail} · Cloud Sync & Local Backup active`
                  : 'Saved automatically to this browser'}
              </p>
              <p className="text-xs text-[#596475]">{syncStatusMessage}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {userEmail ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSignOut();
                  }}
                  className="tactile-press px-4 py-2 bg-[#F3EEE4] border border-[#D6CCBA] text-[#0E1726] text-xs font-medium rounded-lg hover:bg-[#EAE2D3] whitespace-nowrap shrink-0"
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
                  className="tactile-press px-4 py-2 bg-[#0E1726] text-[#F9F6F0] text-xs font-medium rounded-lg hover:bg-[#17243A] whitespace-nowrap shrink-0"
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
                className="tactile-press px-4 py-2 bg-[#F3EEE4] border border-[#D6CCBA] text-[#0E1726] text-xs font-medium rounded-lg hover:bg-[#EAE2D3] whitespace-nowrap shrink-0"
              >
                Export Backup (.json)
              </button>

              <label
                onClick={() => triggerHaptic('subtle')}
                className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#F3EEE4] border border-[#D6CCBA] text-[#0E1726] text-xs font-medium rounded-lg hover:bg-[#EAE2D3] cursor-pointer whitespace-nowrap shrink-0"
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
        </ScrollReveal>
      </div>
    </div>
  );
};
