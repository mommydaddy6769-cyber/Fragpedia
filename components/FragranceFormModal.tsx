/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CollectionStatus,
  FragranceEntry,
  IndianPricing,
  SeasonRating,
  StockStatus,
} from '../types';
import { createEmptyReview } from '../src/data/initialFragrances';
import { formatInr, getStockLabel } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';

interface FragranceFormModalProps {
  initial?: FragranceEntry | null;
  initialSearchQuery?: string;
  autoResearch?: boolean;
  nextOrder: number;
  onClose: () => void;
  onSave: (entry: FragranceEntry, isNew: boolean, heroImageUrl?: string) => void;
}

const parseList = (str: string) =>
  str
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const INPUT_CLASS =
  'w-full px-3.5 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400 focus-luxury';

const COMPACT_INPUT_CLASS =
  'w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 placeholder-ash-400 focus-luxury';

interface SearchCandidateOption {
  query: string;
  name: string;
  brand: string;
  concentration: string;
  releaseYear: string;
  category: string;
  fragranticaVerified: boolean;
  imageUrl?: string;
}

const CANONICAL_FRAGRANTICA_RE =
  /^https?:\/\/(?:www\.)?fragrantica\.com\/perfume\/[^/]+\/[^/?#]+-\d{3,7}\.html(?:\?.*)?$/i;

export const FragranceFormModal: React.FC<FragranceFormModalProps> = ({
  initial,
  initialSearchQuery,
  autoResearch = false,
  nextOrder,
  onClose,
  onSave,
}) => {
  const isNew = !initial;

  const [searchQuery, setSearchQuery] = useState(initial?.name || initialSearchQuery || '');
  const [isResearching, setIsResearching] = useState(false);
  const [hasResearched, setHasResearched] = useState(false);
  const [candidates, setCandidates] = useState<SearchCandidateOption[]>([]);
  const [showFullFields, setShowFullFields] = useState(!isNew);
  const autoTriggeredRef = useRef(false);
  const [researchedPricing, setResearchedPricing] = useState<IndianPricing | null>(
    initial?.pricing || null
  );
  const [researchedFragranticaVerified, setResearchedFragranticaVerified] = useState<boolean>(
    initial?.sources.fragranticaVerified ?? false
  );

  const [name, setName] = useState(initial?.name || '');
  const [brand, setBrand] = useState(initial?.brand || '');
  const [concentration, setConcentration] = useState(
    initial?.concentration || 'Eau de Parfum (EDP)'
  );
  const [bottleSize, setBottleSize] = useState(initial?.bottleSize || '100 ml');
  const [category, setCategory] = useState(initial?.category || '');
  const [releaseInfo, setReleaseInfo] = useState(initial?.releaseInfo || '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || '');
  const [researchedHeroImageUrl, setResearchedHeroImageUrl] = useState('');
  const [collectionStatus, setCollectionStatus] = useState<CollectionStatus>(
    initial?.collectionStatus || 'wishlist'
  );

  const [topNotes, setTopNotes] = useState(initial?.notes.top.join(', ') || '');
  const [heartNotes, setHeartNotes] = useState(initial?.notes.heart.join(', ') || '');
  const [baseNotes, setBaseNotes] = useState(initial?.notes.base.join(', ') || '');

  const [summer, setSummer] = useState<SeasonRating>(initial?.seasons.summer || 'unrated');
  const [winter, setWinter] = useState<SeasonRating>(initial?.seasons.winter || 'unrated');
  const [spring, setSpring] = useState<SeasonRating>(initial?.seasons.spring || 'unrated');
  const [autumnMonsoon, setAutumnMonsoon] = useState<SeasonRating>(
    initial?.seasons.autumnMonsoon || 'unrated'
  );

  const [bestTime, setBestTime] = useState(initial?.bestTimeOfDay.join(', ') || 'Evening');
  const [occasions, setOccasions] = useState(initial?.occasions.join(', ') || '');
  const [hotWeather, setHotWeather] = useState(initial?.weatherSuitability.hotWeather || '');
  const [coldWeather, setColdWeather] = useState(initial?.weatherSuitability.coldWeather || '');
  const [communityNote, setCommunityNote] = useState(
    initial?.weatherSuitability.communityNote || ''
  );
  const [editorialNote, setEditorialNote] = useState(
    initial?.weatherSuitability.editorialNote || ''
  );

  const [retailerName, setRetailerName] = useState(
    initial?.pricing.retailerName || 'Belvish'
  );
  const [sellingPriceInr, setSellingPriceInr] = useState(
    initial?.pricing.sellingPriceInr !== null && initial?.pricing.sellingPriceInr !== undefined
      ? String(initial.pricing.sellingPriceInr)
      : ''
  );
  const [originalPriceInr, setOriginalPriceInr] = useState(
    initial?.pricing.originalPriceInr !== null && initial?.pricing.originalPriceInr !== undefined
      ? String(initial.pricing.originalPriceInr)
      : ''
  );
  const [stockStatus, setStockStatus] = useState<StockStatus>(
    initial?.pricing.stockStatus || 'unavailable'
  );

  const [fragranticaUrl, setFragranticaUrl] = useState(initial?.sources.fragranticaUrl || '');
  const [belvishUrl, setBelvishUrl] = useState(initial?.sources.belvishUrl || '');
  const [perfumePalaceUrl, setPerfumePalaceUrl] = useState(initial?.sources.perfumePalaceUrl || '');
  const [myntraUrl, setMyntraUrl] = useState(initial?.sources.myntraUrl || '');
  const [perfumeNetworkUrl, setPerfumeNetworkUrl] = useState(
    initial?.sources.perfumeNetworkUrl || ''
  );
  const [secondTheoryUrl, setSecondTheoryUrl] = useState(initial?.sources.secondTheoryUrl || '');
  const [fragdictionUrl, setFragdictionUrl] = useState(initial?.sources.fragdictionUrl || '');
  const [noteSourceLabel, setNoteSourceLabel] = useState(
    initial?.sources.noteSourceLabel || 'Fragrantica · Manual Entry'
  );
  const [errorMsg, setErrorMsg] = useState('');

  const applyResearchedData = (data: any, isPartial: boolean) => {
    setName(data.name || searchQuery.trim());
    setBrand(data.brand || (isPartial ? '' : 'Independent House'));
    setConcentration(data.concentration || 'Eau de Parfum (EDP)');
    setBottleSize(data.bottleSize || '100 ml');
    setCategory(data.category || (isPartial ? '' : 'Unclassified'));
    setReleaseInfo(data.releaseInfo || '');
    setImageUrl(String(data.imageUrl || '').trim());
    setResearchedHeroImageUrl(String(data.heroImageUrl || '').trim());

    setTopNotes(Array.isArray(data.notes?.top) ? data.notes.top.join(', ') : '');
    setHeartNotes(Array.isArray(data.notes?.heart) ? data.notes.heart.join(', ') : '');
    setBaseNotes(Array.isArray(data.notes?.base) ? data.notes.base.join(', ') : '');

    setSummer(data.seasons?.summer || 'unrated');
    setWinter(data.seasons?.winter || 'unrated');
    setSpring(data.seasons?.spring || 'unrated');
    setAutumnMonsoon(data.seasons?.autumnMonsoon || 'unrated');

    setBestTime(
      Array.isArray(data.bestTimeOfDay) && data.bestTimeOfDay.length > 0
        ? data.bestTimeOfDay.join(', ')
        : 'Evening'
    );
    setOccasions(Array.isArray(data.occasions) ? data.occasions.join(', ') : '');
    setHotWeather(data.weatherSuitability?.hotWeather || '');
    setColdWeather(data.weatherSuitability?.coldWeather || '');
    setCommunityNote(data.weatherSuitability?.communityNote || '');
    setEditorialNote(data.weatherSuitability?.editorialNote || '');

    const nextPricing: IndianPricing = data.pricing || {
      primarySource: 'unavailable',
      retailerName: 'Unavailable',
      sellingPriceInr: null,
      originalPriceInr: null,
      bottleSize: data.bottleSize || '100ml',
      stockStatus: 'unavailable',
      productUrl: '',
      fallbackChecked: true,
      lastChecked: new Date().toISOString().slice(0, 10),
      retailerQuotes: [],
    };
    setResearchedPricing(nextPricing);
    setRetailerName(nextPricing.retailerName || 'Unavailable');
    setSellingPriceInr(
      nextPricing.sellingPriceInr !== null && nextPricing.sellingPriceInr !== undefined
        ? String(nextPricing.sellingPriceInr)
        : ''
    );
    setOriginalPriceInr(
      nextPricing.originalPriceInr !== null && nextPricing.originalPriceInr !== undefined
        ? String(nextPricing.originalPriceInr)
        : ''
    );
    setStockStatus(nextPricing.stockStatus || 'unavailable');

    setFragranticaUrl(data.sources?.fragranticaUrl || '');
    setResearchedFragranticaVerified(Boolean(data.sources?.fragranticaVerified));
    setBelvishUrl(data.sources?.belvishUrl || '');
    setPerfumePalaceUrl(data.sources?.perfumePalaceUrl || '');
    setMyntraUrl(data.sources?.myntraUrl || '');
    setPerfumeNetworkUrl(data.sources?.perfumeNetworkUrl || '');
    setSecondTheoryUrl(data.sources?.secondTheoryUrl || '');
    setFragdictionUrl(data.sources?.fragdictionUrl || '');
    setNoteSourceLabel(
      data.sources?.noteSourceLabel ||
        (isPartial ? 'Notes Pending · Live Indian Store Pricing' : 'Fragrantica · Live Search')
    );
  };

  const runResearchQuery = async (rawQuery: string, skipDisambiguation = false) => {
    const query = rawQuery.trim();
    if (!query) {
      setErrorMsg('Please enter the fragrance name to search sources.');
      return;
    }

    setErrorMsg('');
    setIsResearching(true);
    if (skipDisambiguation) {
      setCandidates([]);
    }
    triggerHaptic('tap');

    try {
      if (!skipDisambiguation) {
        const candResp = await fetch('/api/search-candidates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
        });
        if (candResp.ok) {
          const candData = await candResp.json().catch(() => ({}));
          if (candData?.ambiguous && Array.isArray(candData.candidates) && candData.candidates.length > 1) {
            setCandidates(candData.candidates);
            setIsResearching(false);
            return;
          }
        }
      }

      setCandidates([]);
      const response = await fetch('/api/research-fragrance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data?.partialFragrance) {
          applyResearchedData(data.partialFragrance, true);
          setHasResearched(true);
          setShowFullFields(true);
          setErrorMsg(
            data.error ||
              'Note lookup quota exceeded. Live store pricing has been loaded so you can enter notes manually.'
          );
          return;
        }
        throw new Error(data?.error || 'Could not retrieve fragrance details.');
      }

      applyResearchedData(data, false);
      setHasResearched(true);
      triggerHaptic('success');
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Failed to research fragrance details. You can try again or enter details manually.'
      );
    } finally {
      setIsResearching(false);
    }
  };

  const handleResearchFragrance = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await runResearchQuery(searchQuery, false);
  };

  useEffect(() => {
    if (isNew && autoResearch && initialSearchQuery?.trim() && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      runResearchQuery(initialSearchQuery, false);
    }
  }, [isNew, autoResearch, initialSearchQuery]);

  const handleResetLookup = () => {
    triggerHaptic('subtle');
    setHasResearched(false);
    setCandidates([]);
    setShowFullFields(false);
    setErrorMsg('');
    setResearchedPricing(null);
    setResearchedFragranticaVerified(false);
    setName('');
    setBrand('');
    setImageUrl('');
    setResearchedHeroImageUrl('');
    setCategory('');
    setReleaseInfo('');
    setTopNotes('');
    setHeartNotes('');
    setBaseNotes('');
    setOccasions('');
    setHotWeather('');
    setColdWeather('');
    setCommunityNote('');
    setEditorialNote('');
    setSellingPriceInr('');
    setOriginalPriceInr('');
    setStockStatus('unavailable');
    setFragranticaUrl('');
    setBelvishUrl('');
    setPerfumePalaceUrl('');
    setMyntraUrl('');
    setPerfumeNetworkUrl('');
    setSecondTheoryUrl('');
    setFragdictionUrl('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !brand.trim()) {
      setErrorMsg('Please search for a fragrance or enter both the fragrance name and brand.');
      return;
    }

    const slugId =
      initial?.id ||
      `${brand}-${name}-${Date.now().toString(36)}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 100);

    const parsedSell = sellingPriceInr.trim() ? Number(sellingPriceInr.trim()) : null;
    const parsedOrig = originalPriceInr.trim() ? Number(originalPriceInr.trim()) : null;
    const validSell = parsedSell !== null && Number.isFinite(parsedSell) ? parsedSell : null;
    const validOrig = parsedOrig !== null && Number.isFinite(parsedOrig) ? parsedOrig : null;

    const basePricing = researchedPricing || initial?.pricing;
    const pricingModifiedManually =
      basePricing &&
      (retailerName.trim() !== basePricing.retailerName ||
        validSell !== basePricing.sellingPriceInr ||
        stockStatus !== basePricing.stockStatus);

    const lowerRetailer = retailerName.toLowerCase();
    const resolvedPrimarySource =
      !pricingModifiedManually && basePricing?.primarySource
        ? basePricing.primarySource
        : belvishUrl.trim() && lowerRetailer.includes('belvish')
          ? 'belvish'
          : perfumePalaceUrl.trim() && lowerRetailer.includes('perfume palace')
            ? 'perfume_palace'
            : myntraUrl.trim() && lowerRetailer.includes('myntra')
              ? 'myntra'
              : secondTheoryUrl.trim() && lowerRetailer.includes('second theory')
                ? 'second_theory'
                : fragdictionUrl.trim() && lowerRetailer.includes('fragdiction')
                  ? 'fragdiction'
                  : perfumeNetworkUrl.trim() && lowerRetailer.includes('perfume network')
                    ? 'perfume_network'
                    : validSell
                      ? 'manual'
                      : basePricing?.primarySource || 'unavailable';

    const cleanImageUrl = imageUrl.trim();
    const trimmedFragUrl = fragranticaUrl.trim();
    const isCanonicalFrag = CANONICAL_FRAGRANTICA_RE.test(trimmedFragUrl);

    const entry: FragranceEntry = {
      id: slugId,
      ownerId: initial?.ownerId || 'local',
      name: name.trim(),
      brand: brand.trim(),
      imageUrl: cleanImageUrl,
      concentration: concentration.trim() || 'Eau de Parfum',
      bottleSize: bottleSize.trim() || '100 ml',
      category: category.trim() || 'Unclassified',
      releaseInfo: releaseInfo.trim(),
      collectionStatus,
      isFavorite: initial?.isFavorite ?? false,
      notes: {
        top: parseList(topNotes),
        heart: parseList(heartNotes),
        base: parseList(baseNotes),
      },
      seasons: {
        summer,
        winter,
        spring,
        autumnMonsoon,
      },
      bestTimeOfDay: parseList(bestTime),
      occasions: parseList(occasions),
      weatherSuitability: {
        hotWeather: hotWeather.trim(),
        coldWeather: coldWeather.trim(),
        communityNote: communityNote.trim(),
        editorialNote: editorialNote.trim(),
      },
      pricing: {
        primarySource: resolvedPrimarySource,
        retailerName: retailerName.trim() || 'Unavailable',
        sellingPriceInr: validSell,
        originalPriceInr: validOrig,
        bottleSize: basePricing?.bottleSize || bottleSize.trim() || '100ml',
        stockStatus,
        productUrl:
          (!pricingModifiedManually && basePricing?.productUrl) ||
          belvishUrl.trim() ||
          perfumePalaceUrl.trim() ||
          myntraUrl.trim() ||
          perfumeNetworkUrl.trim() ||
          secondTheoryUrl.trim() ||
          fragdictionUrl.trim(),
        fallbackChecked: basePricing?.fallbackChecked ?? false,
        lastChecked: basePricing?.lastChecked || new Date().toISOString().slice(0, 10),
        retailerQuotes: basePricing?.retailerQuotes,
      },
      sources: {
        fragranticaUrl: trimmedFragUrl,
        fragranticaVerified: Boolean(
          isCanonicalFrag &&
            (trimmedFragUrl === (initial?.sources.fragranticaUrl || '').trim()
              ? initial?.sources.fragranticaVerified ?? true
              : researchedFragranticaVerified || isCanonicalFrag)
        ),
        belvishUrl: belvishUrl.trim(),
        perfumePalaceUrl: perfumePalaceUrl.trim(),
        myntraUrl: myntraUrl.trim(),
        perfumeNetworkUrl: perfumeNetworkUrl.trim(),
        secondTheoryUrl: secondTheoryUrl.trim(),
        fragdictionUrl: fragdictionUrl.trim(),
        noteSourceLabel: noteSourceLabel.trim() || 'Manual Entry',
      },
      review: initial?.review || createEmptyReview(),
      addedOrder: initial?.addedOrder ?? nextOrder,
    };

    onSave(entry, isNew, researchedHeroImageUrl || undefined);
  };

  const previewTop = parseList(topNotes);
  const previewHeart = parseList(heartNotes);
  const previewBase = parseList(baseNotes);
  const previewQuotes = researchedPricing?.retailerQuotes || [];
  const previewSeasons = [
    { label: 'Spring', val: spring },
    { label: 'Summer', val: summer },
    { label: 'Autumn / Monsoon', val: autumnMonsoon },
    { label: 'Winter', val: winter },
  ].filter((s) => s.val === 'ideal' || s.val === 'suitable');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Add New Fragrance' : `Edit ${initial?.name}`}
      className="fixed inset-0 z-50 bg-obsidian-900/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="animate-atelier-card bg-obsidian-800 border border-white/[0.12] rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-[0_24px_60px_-15px_rgba(0,0,0,0.8)]">
        <div className="sticky top-0 bg-obsidian-850/95 backdrop-blur-sm border-b border-glass-border px-6 py-4 flex items-center justify-between z-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-gold-500">
              {isNew ? 'Automated Source Discovery' : 'Update Dossier'}
            </p>
            <h2 className="font-serif text-2xl font-semibold text-ivory-100 mt-0.5">
              {isNew ? 'Add Fragrance' : `Edit ${initial?.name}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('subtle');
              onClose();
            }}
            aria-label="Close modal"
            className="tactile-press p-2 rounded-lg text-ash-400 hover:text-ivory-100 hover:bg-obsidian-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 text-sm text-ivory-100">
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-error-500/10 border border-error-500/35 text-xs text-error-500">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Lookup Stage */}
          {isNew && !hasResearched && !showFullFields && (
            <form onSubmit={handleResearchFragrance} className="space-y-5 animate-atelier-reveal">
              <div className="bg-obsidian-850 border border-glass-border rounded-xl p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-obsidian-700 border border-gold-500/30 text-gold-500 flex items-center justify-center shrink-0">
                    <Search className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-ivory-100">
                      Search by Fragrance Name
                    </h3>
                    <p className="text-xs text-ash-400 mt-0.5 leading-relaxed">
                      Enter the perfume name or shorthand (e.g. Azzaro TMW, SWY Intensely, Sauvage Elixir). Fragpedia resolves exact flankers, verified notes, bottle photography, and live Indian store pricing.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-3">
                  <div>
                    <label
                      htmlFor="quick-fragrance-name"
                      className="block text-xs font-medium text-ivory-100 mb-1.5"
                    >
                      Fragrance Name *
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-ash-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="quick-fragrance-name"
                        type="text"
                        autoFocus
                        required
                        disabled={isResearching}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="e.g. Azzaro TMW, Azzaro Sport, Rasasi Hawas Ice"
                        className="w-full pl-10 pr-4 py-2.5 bg-obsidian-800 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder:text-ash-400 focus-luxury disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="quick-collection-status"
                      className="block text-xs font-medium text-ivory-100 mb-1.5"
                    >
                      Collection Status
                    </label>
                    <select
                      id="quick-collection-status"
                      disabled={isResearching}
                      value={collectionStatus}
                      onChange={(e) => setCollectionStatus(e.target.value as CollectionStatus)}
                      className="w-full px-3.5 py-2.5 bg-obsidian-800 border border-glass-border rounded-lg text-sm text-ivory-100 focus-luxury disabled:opacity-60"
                    >
                      <option value="wishlist">Wishlist</option>
                      <option value="owned">Owned</option>
                      <option value="tested">Tested</option>
                      <option value="sampled">Sampled</option>
                    </select>
                  </div>
                </div>

                {candidates.length > 1 && !isResearching && (
                  <div className="space-y-3 pt-2 border-t border-glass-border">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-gold-500">
                          Select Exact Release / Flanker
                        </p>
                        <p className="text-xs text-ash-400 mt-0.5">
                          Multiple releases match &ldquo;{searchQuery.trim()}&rdquo;. Pick the exact bottle before Fragpedia fetches notes and store pricing.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => runResearchQuery(searchQuery, true)}
                        className="text-xs text-teal-500 hover:underline"
                      >
                        Search exact text instead
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {candidates.map((cand) => (
                        <button
                          key={cand.query}
                          type="button"
                          onClick={() => {
                            setSearchQuery(cand.query);
                            runResearchQuery(cand.query, true);
                          }}
                          className="tactile-press text-left bg-obsidian-800 hover:bg-obsidian-700 border border-glass-border hover:border-gold-500/50 rounded-xl p-3.5 transition-colors flex flex-row items-center gap-3.5"
                        >
                          {cand.imageUrl && (
                            <div className="w-16 h-20 rounded-lg border border-glass-border overflow-hidden shrink-0 bg-obsidian-850 relative">
                              <img
                                src={cand.imageUrl}
                                alt={`${cand.brand} ${cand.name}`}
                                className="w-full h-full object-cover object-center"
                                loading="lazy"
                              />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[10px] uppercase tracking-[0.15em] font-semibold text-gold-500">
                                {cand.brand}
                              </p>
                              {cand.releaseYear && (
                                <span className="font-mono text-[10px] text-ash-400 tabular-nums">
                                  {cand.releaseYear}
                                </span>
                              )}
                            </div>
                            <p className="font-serif text-base font-semibold text-ivory-100 mt-0.5 leading-snug truncate">
                              {cand.name}
                            </p>
                            <p className="text-[11px] text-ash-400 mt-1 truncate">
                              {[cand.concentration, cand.category].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-glass-border text-[11px] shrink-0">
                            <span
                              className={
                                cand.fragranticaVerified ? 'text-success-500' : 'text-ash-400'
                              }
                            >
                              {cand.fragranticaVerified ? 'Verified catalog record' : 'Live lookup'}
                            </span>
                            <span className="text-gold-500 font-medium">Select →</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isResearching && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-teal-500/10 border border-teal-500/30 text-xs text-teal-500">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>
                      Searching Fragrantica notes &amp; checking live prices on Belvish, Perfume Palace, Myntra &amp; web sellers...
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={isResearching}
                    onClick={() => {
                      triggerHaptic('subtle');
                      setShowFullFields(true);
                      setErrorMsg('');
                    }}
                    className="tactile-press text-xs text-ash-400 hover:text-ivory-100 underline underline-offset-4 disabled:opacity-50"
                  >
                    Enter details manually instead
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('subtle');
                        onClose();
                      }}
                      className="tactile-press px-4 py-2 bg-obsidian-800 border border-glass-border text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isResearching || !searchQuery.trim()}
                      className="tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-[#D5AA5C] disabled:opacity-50"
                    >
                      {isResearching ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Searching Sources...</span>
                        </>
                      ) : (
                        <>
                          <Search className="w-3.5 h-3.5" />
                          <span>Search Sources</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Researched Preview Card + Save / Customize Flow */}
          {(hasResearched || showFullFields) && (
            <form onSubmit={handleSubmit} className="space-y-6">
              {isNew && hasResearched && (
                <div className="animate-atelier-reveal space-y-4">
                  <div className="bg-obsidian-850 border border-glass-border rounded-xl p-5 space-y-5">
                    <div className="flex flex-col sm:flex-row gap-5">
                      <div className="studio-bottle-stage w-32 h-36 rounded-xl border border-glass-border overflow-hidden flex items-center justify-center shrink-0 mx-auto sm:mx-0">
                        {imageUrl ? (
                          <BottleImage
                            src={imageUrl}
                            alt={`${brand} ${name}`}
                            paddingClassName="p-2.5"
                          />
                        ) : (
                          <div className="text-center px-2">
                            <p className="text-[10px] uppercase tracking-[0.16em] text-gold-500 font-semibold">
                              {brand}
                            </p>
                            <p className="font-serif text-base font-semibold text-ivory-100 mt-0.5 line-clamp-2">
                              {name}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-gold-500">
                              {brand}
                            </p>
                            <h3 className="font-serif text-2xl font-semibold text-ivory-100 leading-tight">
                              {name}
                            </h3>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                              researchedFragranticaVerified
                                ? 'bg-obsidian-800 border-success-500/35 text-success-500'
                                : fragranticaUrl
                                  ? 'bg-obsidian-800 border-gold-500/35 text-gold-500'
                                  : 'bg-obsidian-800 border-glass-border text-ash-400'
                            }`}
                          >
                            {researchedFragranticaVerified ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                Verified on Fragrantica
                              </>
                            ) : fragranticaUrl ? (
                              'Unverified Link'
                            ) : (
                              'Fragrantica Link Unavailable'
                            )}
                          </span>
                        </div>

                        <p className="text-xs text-ash-400">
                          {[concentration, bottleSize, category].filter(Boolean).join(' · ')}
                        </p>
                        {releaseInfo && (
                          <p className="text-xs text-ash-400/80">{releaseInfo}</p>
                        )}

                        <div className="pt-1 flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-2">
                            <label
                              htmlFor="preview-collection-status"
                              className="text-[11px] uppercase tracking-wider text-ash-400"
                            >
                              Status:
                            </label>
                            <select
                              id="preview-collection-status"
                              value={collectionStatus}
                              onChange={(e) => {
                                triggerHaptic('select');
                                setCollectionStatus(e.target.value as CollectionStatus);
                              }}
                              className="px-2.5 py-1 bg-obsidian-800 border border-glass-border rounded-md text-xs font-medium text-ivory-100 focus-luxury"
                            >
                              <option value="wishlist">Wishlist</option>
                              <option value="owned">Owned</option>
                              <option value="tested">Tested</option>
                              <option value="sampled">Sampled</option>
                            </select>
                          </div>

                          {previewSeasons.length > 0 && (
                            <p className="text-xs text-teal-500 font-medium">
                              Best for: {previewSeasons.map((s) => s.label).join(', ')}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Notes Summary */}
                    <div className="pt-4 border-t border-glass-border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="bg-obsidian-800 border border-glass-border rounded-lg p-3">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-gold-500 font-semibold mb-1.5">
                          Top Notes ({previewTop.length})
                        </p>
                        <p className="text-ivory-100 leading-relaxed">
                          {previewTop.length > 0 ? previewTop.join(', ') : 'Unavailable'}
                        </p>
                      </div>
                      <div className="bg-obsidian-800 border border-glass-border rounded-lg p-3">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-teal-500 font-semibold mb-1.5">
                          Middle / Heart ({previewHeart.length})
                        </p>
                        <p className="text-ivory-100 leading-relaxed">
                          {previewHeart.length > 0 ? previewHeart.join(', ') : 'Unavailable'}
                        </p>
                      </div>
                      <div className="bg-obsidian-800 border border-glass-border rounded-lg p-3">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-gold-500 font-semibold mb-1.5">
                          Base Notes ({previewBase.length})
                        </p>
                        <p className="text-ivory-100 leading-relaxed">
                          {previewBase.length > 0 ? previewBase.join(', ') : 'Unavailable'}
                        </p>
                      </div>
                    </div>

                    {/* Indian Retail Price Matrix */}
                    <div className="pt-4 border-t border-glass-border space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-ash-400 font-medium">
                          Indian Retail Price Matrix
                        </p>
                        <p className="text-xs font-medium text-ivory-100 tabular-nums">
                          {researchedPricing && researchedPricing.sellingPriceInr !== null ? (
                            <>
                              Best · {researchedPricing.retailerName} ·{' '}
                              <span className="font-mono font-semibold text-success-500">
                                {formatInr(researchedPricing.sellingPriceInr)}
                              </span>
                            </>
                          ) : (
                            'Price unavailable across checked stores'
                          )}
                        </p>
                      </div>

                      {previewQuotes.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {previewQuotes.map((q) => (
                            <div
                              key={`${q.retailerId}-${q.retailerName}`}
                              className="bg-obsidian-800 border border-glass-border rounded-lg px-3 py-2 text-xs"
                            >
                              <p className="text-[11px] text-ash-400 truncate">
                                {q.retailerName.replace(' India', '')}
                              </p>
                              <p className="font-mono font-semibold text-ivory-100 mt-0.5 tabular-nums">
                                {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                              </p>
                              <p
                                className={`text-[10px] mt-0.5 font-medium ${
                                  q.stockStatus === 'in_stock'
                                    ? 'text-success-500'
                                    : q.stockStatus === 'sold_out'
                                      ? 'text-error-500'
                                      : 'text-ash-400'
                                }`}
                              >
                                {getStockLabel(q.stockStatus)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleResetLookup}
                      className="tactile-press inline-flex items-center gap-1.5 text-xs text-ash-400 hover:text-ivory-100"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Search Another Fragrance</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap');
                        setShowFullFields((prev) => !prev);
                      }}
                      className="tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-glass-border bg-obsidian-850 text-xs font-medium text-ivory-100 hover:bg-obsidian-700"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-gold-500" />
                      <span>{showFullFields ? 'Hide Detailed Fields' : 'Customize All Fields'}</span>
                      {showFullFields ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Full Editable Fields */}
              {showFullFields && (
                <div className="space-y-6 animate-atelier-reveal">
                  {isNew && !hasResearched && (
                    <div className="flex items-center justify-between pb-3 border-b border-glass-border">
                      <p className="text-xs text-ash-400">
                        Manual entry mode — or let Fragpedia search sources automatically.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('subtle');
                          setShowFullFields(false);
                        }}
                        className="tactile-press inline-flex items-center gap-1.5 text-xs font-medium text-gold-500 hover:underline"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Use Name-Only Search</span>
                      </button>
                    </div>
                  )}

                  {/* Basic Information */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        Fragrance Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Tuxedo"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        House / Brand *
                      </label>
                      <input
                        type="text"
                        required
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="e.g. Yves Saint Laurent"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        Concentration
                      </label>
                      <input
                        type="text"
                        value={concentration}
                        onChange={(e) => setConcentration(e.target.value)}
                        placeholder="Eau de Parfum (EDP)"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        Bottle Size
                      </label>
                      <input
                        type="text"
                        value={bottleSize}
                        onChange={(e) => setBottleSize(e.target.value)}
                        placeholder="100 ml"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        Fragrance Category / Family
                      </label>
                      <input
                        type="text"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder="e.g. Chypre Fruity, Amber Gourmand"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        Collection Status
                      </label>
                      <select
                        value={collectionStatus}
                        onChange={(e) => setCollectionStatus(e.target.value as CollectionStatus)}
                        className={INPUT_CLASS}
                      >
                        <option value="owned">Owned</option>
                        <option value="tested">Tested</option>
                        <option value="sampled">Sampled</option>
                        <option value="wishlist">Wishlist</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        Official Release Info
                      </label>
                      <input
                        type="text"
                        value={releaseInfo}
                        onChange={(e) => setReleaseInfo(e.target.value)}
                        placeholder="e.g. 2024 · Perfumer / Collection details"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-ivory-100 mb-1">
                        Bottle Image URL (optional)
                      </label>
                      <input
                        type="url"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="Leave blank to use clean typographic bottle frame"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="space-y-3 pt-4 border-t border-glass-border">
                    <h3 className="font-serif text-xl font-semibold text-ivory-100">
                      Fragrance Notes (comma-separated)
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gold-500 mb-1">
                          Top Notes
                        </label>
                        <input
                          type="text"
                          value={topNotes}
                          onChange={(e) => setTopNotes(e.target.value)}
                          placeholder="Bergamot, Cardamom, Lemon"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-teal-500 mb-1">
                          Middle / Heart Notes
                        </label>
                        <input
                          type="text"
                          value={heartNotes}
                          onChange={(e) => setHeartNotes(e.target.value)}
                          placeholder="Orange Blossom, Black Tea, Cinnamon"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gold-500 mb-1">
                          Base Notes
                        </label>
                        <input
                          type="text"
                          value={baseNotes}
                          onChange={(e) => setBaseNotes(e.target.value)}
                          placeholder="Vanilla, Ambroxan, Guaiac Wood"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Seasons & Occasions */}
                  <div className="space-y-3 pt-4 border-t border-glass-border">
                    <h3 className="font-serif text-xl font-semibold text-ivory-100">
                      Seasonal &amp; Occasion Profile
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(
                        [
                          { label: 'Spring', val: spring, set: setSpring },
                          { label: 'Summer', val: summer, set: setSummer },
                          { label: 'Autumn / Monsoon', val: autumnMonsoon, set: setAutumnMonsoon },
                          { label: 'Winter', val: winter, set: setWinter },
                        ] as const
                      ).map((s) => (
                        <div key={s.label}>
                          <label className="block text-xs font-medium text-ivory-100 mb-1">
                            {s.label}
                          </label>
                          <select
                            value={s.val}
                            onChange={(e) => s.set(e.target.value as SeasonRating)}
                            className={COMPACT_INPUT_CLASS}
                          >
                            <option value="ideal">Ideal</option>
                            <option value="suitable">Suitable</option>
                            <option value="avoid">Skip</option>
                            <option value="unrated">Unrated</option>
                          </select>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Best Time of Day (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={bestTime}
                          onChange={(e) => setBestTime(e.target.value)}
                          placeholder="Daytime, Evening"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Suitable Occasions (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={occasions}
                          onChange={(e) => setOccasions(e.target.value)}
                          placeholder="Dates, Office, Formal Events"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Hot-Weather Suitability
                        </label>
                        <input
                          type="text"
                          value={hotWeather}
                          onChange={(e) => setHotWeather(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Cold-Weather Suitability
                        </label>
                        <input
                          type="text"
                          value={coldWeather}
                          onChange={(e) => setColdWeather(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Community Consensus
                        </label>
                        <input
                          type="text"
                          value={communityNote}
                          onChange={(e) => setCommunityNote(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Editorial Recommendation
                        </label>
                        <input
                          type="text"
                          value={editorialNote}
                          onChange={(e) => setEditorialNote(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Pricing & Sources */}
                  <div className="space-y-3 pt-4 border-t border-glass-border">
                    <h3 className="font-serif text-xl font-semibold text-ivory-100">
                      Indian Pricing &amp; External Sources
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Retailer
                        </label>
                        <input
                          type="text"
                          value={retailerName}
                          onChange={(e) => setRetailerName(e.target.value)}
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Selling Price (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={sellingPriceInr}
                          onChange={(e) => setSellingPriceInr(e.target.value)}
                          placeholder="Leave blank if unavailable"
                          className={`${COMPACT_INPUT_CLASS} font-mono tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Original MRP (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={originalPriceInr}
                          onChange={(e) => setOriginalPriceInr(e.target.value)}
                          className={`${COMPACT_INPUT_CLASS} font-mono tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Availability
                        </label>
                        <select
                          value={stockStatus}
                          onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                          className={COMPACT_INPUT_CLASS}
                        >
                          <option value="in_stock">In Stock</option>
                          <option value="sold_out">Sold Out</option>
                          <option value="unavailable">Unavailable</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Fragrantica URL
                        </label>
                        <input
                          type="url"
                          value={fragranticaUrl}
                          onChange={(e) => setFragranticaUrl(e.target.value)}
                          placeholder="https://www.fragrantica.com/perfume/..."
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Note Attribution Label
                        </label>
                        <input
                          type="text"
                          value={noteSourceLabel}
                          onChange={(e) => setNoteSourceLabel(e.target.value)}
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Belvish Product URL
                        </label>
                        <input
                          type="url"
                          value={belvishUrl}
                          onChange={(e) => setBelvishUrl(e.target.value)}
                          placeholder="https://belvish.com/products/..."
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Perfume Palace Product URL
                        </label>
                        <input
                          type="url"
                          value={perfumePalaceUrl}
                          onChange={(e) => setPerfumePalaceUrl(e.target.value)}
                          placeholder="https://perfumepalace.in/products/..."
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Myntra Product URL
                        </label>
                        <input
                          type="url"
                          value={myntraUrl}
                          onChange={(e) => setMyntraUrl(e.target.value)}
                          placeholder="https://www.myntra.com/..."
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Perfume Network Product URL
                        </label>
                        <input
                          type="url"
                          value={perfumeNetworkUrl}
                          onChange={(e) => setPerfumeNetworkUrl(e.target.value)}
                          placeholder="https://www.perfumenetwork.in/products/..."
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Second Theory Product URL
                        </label>
                        <input
                          type="url"
                          value={secondTheoryUrl}
                          onChange={(e) => setSecondTheoryUrl(e.target.value)}
                          placeholder="https://second-theory.com/products/..."
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ivory-100 mb-1">
                          Fragdiction Product URL
                        </label>
                        <input
                          type="url"
                          value={fragdictionUrl}
                          onChange={(e) => setFragdictionUrl(e.target.value)}
                          placeholder="https://www.fragdiction.com/products/..."
                          className={COMPACT_INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-glass-border">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('subtle');
                    onClose();
                  }}
                  className="tactile-press px-4 py-2 bg-obsidian-850 border border-glass-border text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="tactile-press px-5 py-2.5 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-[#D5AA5C]"
                >
                  {isNew ? 'Add to Collection' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
