/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Droplets,
  Globe,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { ActiveTab, CollectionStatus, FragranceEntry } from '../types';
import { COLLECTION_CAMPAIGN_MEDIA, INITIAL_FRAGRANCES } from '../src/data/initialFragrances';
import {
  formatInr,
  getOlfactoryTheme,
  getPriceTrustMeta,
  isFragranceReviewed,
  matchesFragranceSearch,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';
import { FragranceCard } from './FragranceCard';
import { GetStartedMenu } from './GetStartedMenu';

const GitHubMark: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
  </svg>
);

const EDITORIAL_PORTRAITS = Object.values(COLLECTION_CAMPAIGN_MEDIA);
const BUNDLED_BY_ID = new Map(INITIAL_FRAGRANCES.map((item) => [item.id, item]));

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
  userAccountLabel: string | null;
  onSignInGoogle: () => void;
  onSignInGithub: () => void;
  onSignOut: () => void;
  syncStatusMessage: string;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResearchOnline?: (query: string) => void;
  heroFragrance?: FragranceEntry | null;
  heroImagesById?: Record<string, string>;
  isOnboarded: boolean;
  onDismissOnboarding: () => void;
  onReopenOnboarding: () => void;
  onLoadStarterShelf: () => void;
  onStartManualAdd: () => void;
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
  userAccountLabel,
  onSignInGoogle,
  onSignInGithub,
  onSignOut,
  syncStatusMessage,
  onExportJson,
  onImportJson,
  onResearchOnline,
  heroFragrance,
  heroImagesById,
  isOnboarded,
  onDismissOnboarding,
  onReopenOnboarding,
  onLoadStarterShelf,
  onStartManualAdd,
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const initialPortraitIndex = useMemo(() => {
    if (!heroFragrance) return 0;
    const idx = EDITORIAL_PORTRAITS.findIndex((p) => p.fragranceId === heroFragrance.id);
    return idx >= 0 ? idx : 0;
  }, [heroFragrance?.id]);

  const [portraitIndex, setPortraitIndex] = useState<number>(initialPortraitIndex);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    setPortraitIndex(initialPortraitIndex);
  }, [initialPortraitIndex]);

  useEffect(() => {
    if (heroPaused || isSearchOpen) return;
    const timer = window.setInterval(() => {
      setPortraitIndex((prev) => (prev + 1) % EDITORIAL_PORTRAITS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [heroPaused, isSearchOpen]);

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
  const favoriteFragrances = fragrances.filter((f) => f.isFavorite);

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

  const recentlyAdded = [...fragrances].sort((a, b) => b.addedOrder - a.addedOrder);

  const favoritesAndRated = useMemo(() => {
    const seen = new Set<string>();
    const combined: FragranceEntry[] = [];
    for (const f of [...favoriteFragrances].sort(
      (a, b) => (b.review.personalRating ?? -1) - (a.review.personalRating ?? -1)
    )) {
      seen.add(f.id);
      combined.push(f);
    }
    for (const f of [...ratedFragrances].sort(
      (a, b) => (b.review.personalRating ?? 0) - (a.review.personalRating ?? 0)
    )) {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        combined.push(f);
      }
    }
    return combined;
  }, [favoriteFragrances, ratedFragrances]);

  const recentlyUpdatedPrices = useMemo(() => {
    return [...fragrances]
      .filter((f) => Boolean(f.pricing.lastChecked) && f.pricing.sellingPriceInr !== null)
      .sort((a, b) => (b.pricing.lastChecked || '').localeCompare(a.pricing.lastChecked || ''))
      .slice(0, 4);
  }, [fragrances]);

  const familyDiscovery = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of fragrances) {
      const fam = getOlfactoryTheme(f).label;
      counts.set(fam, (counts.get(fam) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [fragrances]);

  const activePortrait = EDITORIAL_PORTRAITS[portraitIndex] || EDITORIAL_PORTRAITS[0];
  const matchedPortraitEntry =
    fragrances.find((f) => f.id === activePortrait.fragranceId) ||
    BUNDLED_BY_ID.get(activePortrait.fragranceId) ||
    null;

  const customHeroUrl =
    heroFragrance &&
    !COLLECTION_CAMPAIGN_MEDIA[heroFragrance.id] &&
    heroImagesById?.[heroFragrance.id] &&
    heroImagesById[heroFragrance.id] !== '__none__'
      ? heroImagesById[heroFragrance.id]
      : null;

  const openPortraitFragrance = (fragranceId: string) => {
    triggerHaptic('tap');
    const saved = fragrances.find((f) => f.id === fragranceId);
    if (saved) {
      onSelectFragrance(saved);
      return;
    }
    const bundled = BUNDLED_BY_ID.get(fragranceId);
    if (bundled && onResearchOnline) {
      onResearchOnline(`${bundled.brand} ${bundled.name}`);
      return;
    }
    onLoadStarterShelf();
  };

  const scrollToArchive = () => {
    triggerHaptic('tap');
    const target = document.getElementById('collection-showcase');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-14">
      {/* First Page Hero with Full-Bleed Model Portraits in Background */}
      <section
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="relative bg-obsidian-950 text-ivory-100 border-b border-white/[0.08]"
      >
        {/* Full-Bleed Atmospheric Background Layer (contained overflow-hidden so search dropdown is never clipped) */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          {customHeroUrl ? (
            <img
              src={customHeroUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-70"
            />
          ) : (
            EDITORIAL_PORTRAITS.map((item, idx) => (
              <img
                key={item.fragranceId}
                src={item.image}
                alt={idx === portraitIndex ? item.alt : ''}
                referrerPolicy="no-referrer"
                className={`absolute inset-0 w-full h-full object-cover ${item.objectPosition} transition-opacity duration-700 ease-out ${
                  idx === portraitIndex ? 'opacity-70 sm:opacity-80' : 'opacity-0'
                }`}
              />
            ))
          )}
          {/* Directional Editorial Obsidian Scrim: readable left text, clearly visible portrait */}
          <div className="absolute inset-0 bg-gradient-to-r from-obsidian-950/90 via-obsidian-950/58 to-obsidian-950/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950/95 via-obsidian-950/15 to-obsidian-950/40" />
        </div>

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10 sm:pt-16 lg:pt-20 lg:pb-12 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            {/* Left Foreground: Editorial Headline + Universal Search */}
            <div className="max-w-2xl space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium tracking-[0.16em] text-gold-500">
                  Fragpedia · Olfactory Publication &amp; Personal Archive
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[4rem] font-semibold leading-[1.03] tracking-tight text-ivory-100">
                  Explore. <em className="italic font-medium text-gold-500">Experience.</em> Remember.
                </h1>
                <p className="text-sm sm:text-[15px] text-ivory-100/80 max-w-xl leading-relaxed">
                  Verified Fragrantica note pyramids, Indian retail price tracking, and a guided 4-stage tasting journal for every bottle you test or collect.
                </p>
              </div>

              {/* Primary Action: Universal Fragrance Search */}
              <div ref={searchContainerRef} className="relative z-30">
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
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-gold-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      placeholder="Search perfume, shorthand (Azzaro TMW), or notes..."
                      aria-label="Search fragrances by name, shorthand, brand, or notes"
                      className="w-full pl-11 pr-10 py-3.5 rounded-lg bg-obsidian-900/90 backdrop-blur-md border border-white/[0.14] text-sm text-ivory-100 placeholder-ash-400 focus:outline-none focus:border-gold-500 transition-colors"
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
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-ash-400 hover:text-ivory-100 hover:bg-white/10 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="tactile-press inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B] whitespace-nowrap shrink-0"
                  >
                    <span>Search</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>

                {isSearchOpen && searchQuery.trim().length > 0 && (
                  <div
                    role="region"
                    aria-label="Instant fragrance search results"
                    className="animate-atelier-reveal absolute left-0 right-0 top-full mt-2 z-40 rounded-xl bg-obsidian-850 border border-gold-500/40 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.9)] overflow-hidden text-left"
                  >
                    <div className="px-4 py-2.5 border-b border-white/[0.09] flex items-center justify-between gap-2 text-xs text-ash-400">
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
                          className="text-gold-500 hover:underline font-medium text-xs"
                        >
                          Jump to results
                        </button>
                      )}
                    </div>

                    {filteredMatches.length > 0 ? (
                      <ul className="max-h-60 overflow-y-auto divide-y divide-white/[0.08]">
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
                                className="w-full px-4 py-3 flex items-center gap-3.5 hover:bg-obsidian-800 transition-colors text-left"
                              >
                                <div className="w-10 h-10 rounded-lg studio-bottle-stage border border-white/[0.09] shrink-0 flex items-center justify-center overflow-hidden">
                                  {f.imageUrl ? (
                                    <BottleImage
                                      src={f.imageUrl}
                                      alt={f.name}
                                      paddingClassName="p-1"
                                    />
                                  ) : (
                                    <Droplets className="w-4 h-4 text-gold-500" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-[11px] text-gold-500 font-medium truncate">
                                    {f.brand} · {theme.label}
                                  </p>
                                  <p className="font-serif text-base font-medium text-ivory-100 truncate">
                                    {f.name}
                                  </p>
                                  <p className="text-[11px] text-ash-400 truncate">
                                    {[...f.notes.top.slice(0, 3), ...f.notes.heart.slice(0, 2)].join(', ')}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="font-mono text-xs font-medium text-ivory-100 tabular-nums">
                                    {formatInr(f.pricing.sellingPriceInr)}
                                  </p>
                                  <p className="text-[10px] text-teal-400 mt-0.5">Open dossier</p>
                                </div>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="px-4 py-4 text-xs text-ash-400">
                        No saved bottles in your collection match “{searchQuery.trim()}”.
                      </div>
                    )}

                    {onResearchOnline && (
                      <div className="border-t border-white/[0.09] bg-obsidian-900 px-4 py-3 flex items-center justify-between gap-3">
                        <span className="text-xs text-ash-400 hidden sm:inline">
                          Research notes &amp; Indian store pricing online
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap');
                            setIsSearchOpen(false);
                            onResearchOnline(searchQuery.trim());
                          }}
                          className="tactile-press ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gold-500 text-obsidian-950 text-xs font-semibold hover:bg-[#D6AA5B] whitespace-nowrap"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Search &amp; Add “{searchQuery.trim()}”</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quiet Secondary Navigation Actions */}
              <div className="flex flex-wrap items-center gap-5 pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSelectTab('journal');
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 text-ivory-100/90 hover:text-gold-500 font-medium whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-gold-500" />
                  <span>Personal Journal</span>
                </button>

                <span aria-hidden="true" className="text-white/25">·</span>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSelectTab('compare');
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 text-ivory-100/90 hover:text-teal-400 font-medium whitespace-nowrap"
                >
                  <Scale className="w-3.5 h-3.5 text-teal-400" />
                  <span>Compare Bottles{compareIds.length > 0 ? ` (${compareIds.length})` : ''}</span>
                </button>
              </div>
            </div>

            {/* Bottom-Right Subtle Background Portrait Credit & Switcher */}
            {!customHeroUrl && (
              <div className="flex items-end justify-between lg:flex-col lg:items-end gap-3 lg:text-right shrink-0">
                <button
                  type="button"
                  onClick={() => openPortraitFragrance(activePortrait.fragranceId)}
                  className="text-left lg:text-right group min-w-0"
                >
                  <p className="text-[11px] font-medium text-gold-500 truncate">
                    {matchedPortraitEntry
                      ? `${matchedPortraitEntry.brand} · ${activePortrait.moodTitle}`
                      : activePortrait.moodTitle}
                  </p>
                  <p className="font-serif text-lg sm:text-xl font-semibold text-ivory-100 group-hover:text-gold-500 transition-colors truncate">
                    {matchedPortraitEntry ? matchedPortraitEntry.name : "Supremacy Collector's Edition"}
                  </p>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Previous background portrait"
                    onClick={() => {
                      triggerHaptic('subtle');
                      setHeroPaused(true);
                      setPortraitIndex(
                        (prev) => (prev - 1 + EDITORIAL_PORTRAITS.length) % EDITORIAL_PORTRAITS.length
                      );
                    }}
                    className="tactile-press w-7 h-7 rounded-md bg-obsidian-950/65 backdrop-blur-sm border border-white/15 flex items-center justify-center text-ivory-100 hover:border-gold-500/60 hover:text-gold-500"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[11px] text-ivory-100/80 tabular-nums px-1">
                    0{portraitIndex + 1}/0{EDITORIAL_PORTRAITS.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next background portrait"
                    onClick={() => {
                      triggerHaptic('subtle');
                      setHeroPaused(true);
                      setPortraitIndex((prev) => (prev + 1) % EDITORIAL_PORTRAITS.length);
                    }}
                    className="tactile-press w-7 h-7 rounded-md bg-obsidian-950/65 backdrop-blur-sm border border-white/15 flex items-center justify-center text-ivory-100 hover:border-gold-500/60 hover:text-gold-500"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Collection Statistics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:divide-x sm:divide-white/[0.1] border-t border-white/[0.1] pt-5">
            <div className="sm:pr-5">
              <p className="text-xs text-ivory-100/65">Collection</p>
              <p className="font-mono text-xl font-medium text-ivory-100 mt-0.5 tabular-nums">
                {totalCount}
                <span className="font-sans text-xs text-ivory-100/60 ml-1.5">({ownedCount} owned)</span>
              </p>
            </div>

            <div className="sm:px-5">
              <p className="text-xs text-ivory-100/65">Reviewed in Journal</p>
              <p className="font-mono text-xl font-medium text-ivory-100 mt-0.5 tabular-nums">
                {reviewedFragrances.length}
                <span className="text-sm text-ivory-100/60"> / {totalCount}</span>
              </p>
            </div>

            <div className="sm:px-5">
              <p className="text-xs text-ivory-100/65">Average Rating</p>
              <p className="font-mono text-xl font-medium text-gold-500 mt-0.5 tabular-nums">
                {avgRating ? `${avgRating} / 10` : '—'}
              </p>
            </div>

            <div className="sm:pl-5">
              <p className="text-xs text-ivory-100/65">Best Tracked Value</p>
              <p className="font-mono text-xl font-medium text-teal-400 mt-0.5 tabular-nums">
                {lowestPriced ? formatInr(lowestPriced.pricing.sellingPriceInr) : '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div id="collection-showcase" className="scroll-mt-20 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Live Search Results (when active) */}
        {searchQuery.trim() && (
          <section className="animate-atelier-reveal space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.09] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-ivory-100">
                  Search Results for “{searchQuery}”
                </h2>
                <p className="text-xs text-ash-400 mt-0.5 tabular-nums">
                  {filteredMatches.length} matching fragrance{filteredMatches.length === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  onSearchChange('');
                }}
                className="tactile-press text-xs font-semibold text-gold-500 hover:underline"
              >
                Clear search
              </button>
            </div>

            {filteredMatches.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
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
              <div className="border-y border-white/[0.09] py-10 text-center space-y-3">
                <p className="font-serif text-xl text-ivory-100">No matching bottles in your shelf</p>
                <p className="text-xs text-ash-400">
                  Try another house, olfactory note, or search online to import it directly.
                </p>
                {onResearchOnline && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onResearchOnline(searchQuery.trim());
                    }}
                    className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B]"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Search &amp; Add “{searchQuery.trim()}” Online</span>
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* Curated Archive & First-Time Onboarding */}
        {fragrances.length === 0 ? (
          !isOnboarded ? (
            <GetStartedMenu
              onStartSearch={(q) => {
                if (onResearchOnline) {
                  onResearchOnline(q || '');
                } else {
                  onStartManualAdd();
                }
              }}
              onStartManual={onStartManualAdd}
              onLoadStarterShelf={onLoadStarterShelf}
              onStartEmpty={onDismissOnboarding}
              onSignInGoogle={onSignInGoogle}
              onSignInGithub={onSignInGithub}
              onImportJson={onImportJson}
              userAccountLabel={userAccountLabel}
            />
          ) : (
            <section className="animate-atelier-reveal bg-obsidian-850 border border-white/[0.09] rounded-xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs font-medium text-gold-500">Empty Shelf</p>
                <h2 className="font-serif text-3xl font-semibold text-ivory-100">
                  Ready for your first fragrance
                </h2>
                <p className="text-sm text-ash-400 leading-relaxed">
                  Search any perfume above to import Fragrantica notes and Indian retail prices, or open the Get Started guide.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onStartManualAdd();
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 px-4 py-2.5 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Fragrance</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onLoadStarterShelf();
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 px-4 py-2.5 bg-teal-400 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#97C7BD]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Starter Shelf (4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('subtle');
                    onReopenOnboarding();
                  }}
                  className="tactile-press px-4 py-2.5 bg-obsidian-800 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50"
                >
                  Get Started Guide
                </button>
              </div>
            </section>
          )
        ) : (
          <>
            {/* Recently Added & Curated Archive Showcase */}
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.09] pb-3.5">
                <div>
                  <p className="text-xs font-medium text-gold-500 tabular-nums">
                    Recently Added · {totalCount} {totalCount === 1 ? 'Bottle' : 'Bottles'}
                  </p>
                  <h2 className="font-serif text-3xl font-semibold text-ivory-100 mt-0.5">
                    Curated Fragrance Shelf
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSelectTab('collection');
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 text-xs font-medium text-gold-500 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Filter &amp; sort full archive</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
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

            {/* Personal Favourites & Highest Rated */}
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.09] pb-3.5">
                <div>
                  <p className="text-xs font-medium text-teal-400 tabular-nums">
                    Personal Highlights · {favoriteFragrances.length} Favorited · {ratedFragrances.length} Rated
                  </p>
                  <h2 className="font-serif text-3xl font-semibold text-ivory-100 mt-0.5">
                    Personal Favourites &amp; Top Scores
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSelectTab('journal');
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open personal journal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {favoritesAndRated.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {favoritesAndRated.slice(0, 4).map((fragrance, idx) => (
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
                <div className="bg-obsidian-850 border border-white/[0.09] rounded-xl p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="space-y-1 max-w-2xl">
                    <h3 className="font-serif text-2xl font-semibold text-ivory-100">
                      No favourites or journal ratings recorded yet
                    </h3>
                    <p className="text-sm text-ash-400 leading-relaxed">
                      Heart the bottles you reach for most, or open your 4-stage personal journal to log first spray impressions, dry-down, and score out of 10.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onSelectTab('journal');
                    }}
                    className="tactile-press px-5 py-2.5 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B] whitespace-nowrap shrink-0"
                  >
                    Open Personal Journal
                  </button>
                </div>
              )}
            </section>

            {/* Recently Updated Indian Prices & Olfactory Families */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-obsidian-850 border border-white/[0.09] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                  <div>
                    <p className="text-xs font-medium text-gold-500">Indian Market Watch</p>
                    <h2 className="font-serif text-2xl font-semibold text-ivory-100 mt-0.5">
                      Recently Updated Prices
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onSelectTab('sources');
                    }}
                    className="tactile-press text-xs font-medium text-teal-400 hover:underline whitespace-nowrap"
                  >
                    Verify in Sources
                  </button>
                </div>

                {recentlyUpdatedPrices.length > 0 ? (
                  <div className="divide-y divide-white/[0.08]">
                    {recentlyUpdatedPrices.map((f) => {
                      const trust = getPriceTrustMeta(f.pricing);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap');
                            onSelectFragrance(f);
                          }}
                          className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-obsidian-800/70 px-2 -mx-2 rounded-lg transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ivory-100 truncate">
                              {f.brand} · <span className="font-serif">{f.name}</span>
                            </p>
                            <p className="text-xs text-ash-400 truncate mt-0.5">
                              {f.pricing.retailerName} · <span className={trust.toneClass}>{trust.label}</span>
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-sm font-semibold text-ivory-100 tabular-nums">
                              {formatInr(f.pricing.sellingPriceInr)}
                            </p>
                            <p className="font-mono text-[11px] text-ash-400 tabular-nums">
                              {f.pricing.lastChecked}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-ash-400 py-4">
                    No Indian retail price checks have been recorded yet. Visit Sources or any bottle dossier to check live store pricing.
                  </p>
                )}
              </div>

              <div className="lg:col-span-5 bg-obsidian-850 border border-white/[0.09] rounded-xl p-6 space-y-4">
                <div className="border-b border-white/[0.08] pb-3.5">
                  <p className="text-xs font-medium text-teal-400">Shelf Composition</p>
                  <h2 className="font-serif text-2xl font-semibold text-ivory-100 mt-0.5">
                    Olfactory Families in Archive
                  </h2>
                </div>

                <div className="space-y-3">
                  {familyDiscovery.map(([family, count]) => {
                    const pct = Math.round((count / Math.max(1, totalCount)) * 100);
                    return (
                      <div key={family} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ivory-100">{family}</span>
                          <span className="font-mono text-ash-400 tabular-nums">
                            {count} {count === 1 ? 'bottle' : 'bottles'} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-obsidian-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gold-500 rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSelectTab('collection');
                  }}
                  className="tactile-press w-full mt-2 py-2.5 px-4 bg-obsidian-800 border border-white/[0.09] text-xs font-medium text-ivory-100 rounded-lg hover:border-gold-500/50 inline-flex items-center justify-center gap-1.5"
                >
                  <span>Browse Full Collection</span>
                  <ArrowRight className="w-3.5 h-3.5 text-gold-500" />
                </button>
              </div>
            </section>
          </>
        )}

        {/* Archive Persistence & Cloud Sync Strip */}
        <section className="bg-obsidian-900 border border-white/[0.09] rounded-xl p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-success-500">
              <ShieldCheck className="w-4 h-4" />
              <span>Archive Persistence &amp; Cloud Sync</span>
            </div>
            <p className="text-sm text-ivory-100 font-medium">
              {userAccountLabel
                ? `Signed in as ${userAccountLabel} · Cloud Sync & Local Backup active`
                : 'Saved automatically in this browser'}
            </p>
            <p className="text-xs text-ash-400">{syncStatusMessage}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {userAccountLabel ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignOut();
                }}
                className="tactile-press px-4 py-2 bg-obsidian-850 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-800 whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSignInGoogle();
                  }}
                  className="tactile-press px-4 py-2 bg-obsidian-800 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50 whitespace-nowrap shrink-0"
                >
                  Sync with Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onSignInGithub();
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-obsidian-800 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50 whitespace-nowrap shrink-0"
                >
                  <GitHubMark className="w-3.5 h-3.5" />
                  <span>Sync with GitHub</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onExportJson();
              }}
              className="tactile-press px-4 py-2 bg-obsidian-850 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-800 whitespace-nowrap shrink-0"
            >
              Export JSON
            </button>

            <label
              onClick={() => triggerHaptic('subtle')}
              className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-obsidian-850 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-teal-400" />
              <span>Restore JSON</span>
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
