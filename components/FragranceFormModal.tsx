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
    initial?.pricing.retailerName || 'Perfume Network India'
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
  const [perfumeNetworkUrl, setPerfumeNetworkUrl] = useState(
    initial?.sources.perfumeNetworkUrl || ''
  );
  const [whiffCultureUrl, setWhiffCultureUrl] = useState(initial?.sources.whiffCultureUrl || '');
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
    setImageUrl(data.imageUrl || '');
    setResearchedHeroImageUrl(data.heroImageUrl || '');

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
    setPerfumeNetworkUrl(data.sources?.perfumeNetworkUrl || '');
    setWhiffCultureUrl(data.sources?.whiffCultureUrl || '');
    setSecondTheoryUrl(data.sources?.secondTheoryUrl || '');
    setFragdictionUrl(data.sources?.fragdictionUrl || '');
    setNoteSourceLabel(
      data.sources?.noteSourceLabel ||
        (isPartial ? 'Notes Pending · Live Indian Store Pricing' : 'Fragrantica · Live Search')
    );
  };

  const runResearchQuery = async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) {
      setErrorMsg('Please enter the fragrance name to search sources.');
      return;
    }

    setErrorMsg('');
    setIsResearching(true);
    triggerHaptic('tap');

    try {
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
    await runResearchQuery(searchQuery);
  };

  useEffect(() => {
    if (isNew && autoResearch && initialSearchQuery?.trim() && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      runResearchQuery(initialSearchQuery);
    }
  }, [isNew, autoResearch, initialSearchQuery]);

  const handleResetLookup = () => {
    triggerHaptic('subtle');
    setHasResearched(false);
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
    setPerfumeNetworkUrl('');
    setWhiffCultureUrl('');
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

    const resolvedPrimarySource =
      !pricingModifiedManually && basePricing?.primarySource
        ? basePricing.primarySource
        : secondTheoryUrl.trim() && retailerName.toLowerCase().includes('second theory')
          ? 'second_theory'
          : fragdictionUrl.trim() && retailerName.toLowerCase().includes('fragdiction')
            ? 'fragdiction'
            : perfumeNetworkUrl.trim() && retailerName.toLowerCase().includes('perfume network')
              ? 'perfume_network'
              : whiffCultureUrl.trim() && retailerName.toLowerCase().includes('whiff culture')
                ? 'whiff_culture'
                : validSell
                  ? 'manual'
                  : basePricing?.primarySource || 'unavailable';

    const entry: FragranceEntry = {
      id: slugId,
      ownerId: initial?.ownerId || 'local',
      name: name.trim(),
      brand: brand.trim(),
      imageUrl: imageUrl.trim(),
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
          secondTheoryUrl.trim() ||
          fragdictionUrl.trim() ||
          perfumeNetworkUrl.trim() ||
          whiffCultureUrl.trim(),
        fallbackChecked: basePricing?.fallbackChecked ?? false,
        lastChecked: basePricing?.lastChecked || new Date().toISOString().slice(0, 10),
        retailerQuotes: basePricing?.retailerQuotes,
      },
      sources: {
        fragranticaUrl: fragranticaUrl.trim(),
        fragranticaVerified: Boolean(
          fragranticaUrl.includes('fragrantica.com/perfume/') ||
            (researchedFragranticaVerified && fragranticaUrl.trim().length > 0)
        ),
        perfumeNetworkUrl: perfumeNetworkUrl.trim(),
        whiffCultureUrl: whiffCultureUrl.trim(),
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
      className="fixed inset-0 z-50 bg-[#0C0B0A]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="animate-atelier-card bg-[#FAF7F2] border border-[#D4C3AD] rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-[#FAF7F2]/95 backdrop-blur-xs border-b border-[#E4D8C7] px-6 py-4 flex items-center justify-between z-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#B45309]">
              {isNew ? 'Automated Source Discovery' : 'Update Dossier'}
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#141210]">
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
            className="tactile-press p-2 rounded-lg text-[#5A5046] hover:text-[#141210] hover:bg-[#F3ECE1]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 text-sm">
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FDF2F5] border border-[#E7BDC8] text-xs text-[#9F1239]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Lookup Stage (shown for new entries until researched or switched to manual) */}
          {isNew && !hasResearched && !showFullFields && (
            <form onSubmit={handleResearchFragrance} className="space-y-5 animate-atelier-reveal">
              <div className="bg-[#F3ECE1] border border-[#E4D8C7] rounded-xl p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#0C0B0A] text-[#E5A93C] flex items-center justify-center shrink-0">
                    <Search className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-[#141210]">
                      Search by Fragrance Name
                    </h3>
                    <p className="text-xs text-[#5A5046] mt-0.5 leading-relaxed">
                      Enter only the perfume name. Fragpedia will automatically gather verified notes,
                      seasonal profile, bottle photo, and live Indian prices from Second Theory,
                      Fragdiction, Perfume Network, and Whiff Culture.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-3">
                  <div>
                    <label
                      htmlFor="quick-fragrance-name"
                      className="block text-xs font-medium text-[#141210] mb-1.5"
                    >
                      Fragrance Name *
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#8D8174] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="quick-fragrance-name"
                        type="text"
                        autoFocus
                        required
                        disabled={isResearching}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="e.g. Sauvage Elixir, Rasasi Hawas, Creed Aventus"
                        className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg text-sm text-[#141210] placeholder:text-[#8D8174] focus:outline-none focus:border-[#B45309] disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="quick-collection-status"
                      className="block text-xs font-medium text-[#141210] mb-1.5"
                    >
                      Collection Status
                    </label>
                    <select
                      id="quick-collection-status"
                      disabled={isResearching}
                      value={collectionStatus}
                      onChange={(e) => setCollectionStatus(e.target.value as CollectionStatus)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg text-sm text-[#141210] focus:outline-none focus:border-[#B45309] disabled:opacity-60"
                    >
                      <option value="wishlist">Wishlist</option>
                      <option value="owned">Owned</option>
                      <option value="tested">Tested</option>
                      <option value="sampled">Sampled</option>
                    </select>
                  </div>
                </div>

                {isResearching && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-[#EEF8F6] border border-[#B8DCD5] text-xs text-[#0F766E]">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>
                      Searching Fragrantica notes &amp; checking live Indian retail stock across 4 stores...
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
                    className="tactile-press text-xs text-[#5A5046] hover:text-[#141210] underline underline-offset-4 disabled:opacity-50"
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
                      className="tactile-press px-4 py-2 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isResearching || !searchQuery.trim()}
                      className="tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1E1A17] disabled:opacity-50 shadow-xs"
                    >
                      {isResearching ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A93C]" />
                          <span>Searching Sources...</span>
                        </>
                      ) : (
                        <>
                          <Search className="w-3.5 h-3.5 text-[#E5A93C]" />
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
                  <div className="bg-[#F3ECE1] border border-[#D4C3AD] rounded-xl p-5 space-y-5">
                    <div className="flex flex-col sm:flex-row gap-5">
                      {/* Bottle preview */}
                      <div className="studio-bottle-stage w-32 h-32 rounded-xl border border-[#E4D8C7] flex items-center justify-center p-2.5 shrink-0 mx-auto sm:mx-0">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={`${brand} ${name}`}
                            className="w-full h-full object-contain mix-blend-multiply"
                          />
                        ) : (
                          <div className="text-center px-2">
                            <p className="text-[10px] uppercase tracking-[0.16em] text-[#B45309] font-medium">
                              {brand}
                            </p>
                            <p className="font-serif text-sm font-semibold text-[#141210] mt-0.5 line-clamp-2">
                              {name}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Identity & Verification */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#B45309]">
                              {brand}
                            </p>
                            <h3 className="font-serif text-2xl font-semibold text-[#141210] leading-tight">
                              {name}
                            </h3>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                              researchedFragranticaVerified
                                ? 'bg-[#EEF8F6] border-[#B8DCD5] text-[#0F766E]'
                                : 'bg-[#FAF7F2] border-[#D4C3AD] text-[#5A5046]'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {researchedFragranticaVerified
                              ? 'Verified on Fragrantica'
                              : 'Fragrantica Reference'}
                          </span>
                        </div>

                        <p className="text-xs text-[#5A5046]">
                          {[concentration, bottleSize, category].filter(Boolean).join(' · ')}
                        </p>
                        {releaseInfo && (
                          <p className="text-xs text-[#6B5F52]">{releaseInfo}</p>
                        )}

                        <div className="pt-1 flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-2">
                            <label
                              htmlFor="preview-collection-status"
                              className="text-[11px] uppercase tracking-wider text-[#6B5F52]"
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
                              className="px-2.5 py-1 bg-[#FAF7F2] border border-[#D4C3AD] rounded-md text-xs font-medium text-[#141210] focus:outline-none focus:border-[#B45309]"
                            >
                              <option value="wishlist">Wishlist</option>
                              <option value="owned">Owned</option>
                              <option value="tested">Tested</option>
                              <option value="sampled">Sampled</option>
                            </select>
                          </div>

                          {previewSeasons.length > 0 && (
                            <p className="text-xs text-[#0F766E] font-medium">
                              Best for: {previewSeasons.map((s) => s.label).join(', ')}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Notes Summary (color-coded tiers) */}
                    <div className="pt-4 border-t border-[#E4D8C7] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="bg-[#FAF7F2] border border-[#E4D8C7] rounded-lg p-3">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-[#B45309] font-semibold mb-1.5">
                          Top Notes ({previewTop.length})
                        </p>
                        <p className="text-[#141210] leading-relaxed">
                          {previewTop.length > 0 ? previewTop.join(', ') : 'Unavailable'}
                        </p>
                      </div>
                      <div className="bg-[#FAF7F2] border border-[#E4D8C7] rounded-lg p-3">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-[#9F1239] font-semibold mb-1.5">
                          Middle / Heart ({previewHeart.length})
                        </p>
                        <p className="text-[#141210] leading-relaxed">
                          {previewHeart.length > 0 ? previewHeart.join(', ') : 'Unavailable'}
                        </p>
                      </div>
                      <div className="bg-[#FAF7F2] border border-[#E4D8C7] rounded-lg p-3">
                        <p className="text-[10px] uppercase tracking-[0.14em] text-[#854D0E] font-semibold mb-1.5">
                          Base Notes ({previewBase.length})
                        </p>
                        <p className="text-[#141210] leading-relaxed">
                          {previewBase.length > 0 ? previewBase.join(', ') : 'Unavailable'}
                        </p>
                      </div>
                    </div>

                    {/* Indian Retail Price Matrix */}
                    <div className="pt-4 border-t border-[#E4D8C7] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[#6B5F52] font-medium">
                          Indian Retail Price Comparison
                        </p>
                        <p className="text-xs font-medium text-[#141210] tabular-nums">
                          {researchedPricing && researchedPricing.sellingPriceInr !== null ? (
                            <>
                              Best · {researchedPricing.retailerName} ·{' '}
                              <span className="font-mono font-semibold text-[#0F766E]">
                                {formatInr(researchedPricing.sellingPriceInr)}
                              </span>
                            </>
                          ) : (
                            'Price unavailable across checked stores'
                          )}
                        </p>
                      </div>

                      {previewQuotes.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {previewQuotes.map((q) => (
                            <div
                              key={q.retailerId}
                              className="bg-[#FAF7F2] border border-[#E4D8C7] rounded-lg px-3 py-2 text-xs"
                            >
                              <p className="text-[11px] text-[#5A5046] truncate">
                                {q.retailerName.replace(' India', '')}
                              </p>
                              <p className="font-mono font-semibold text-[#141210] mt-0.5 tabular-nums">
                                {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                              </p>
                              <p
                                className={`text-[10px] mt-0.5 font-medium ${
                                  q.stockStatus === 'in_stock'
                                    ? 'text-[#0F766E]'
                                    : q.stockStatus === 'sold_out'
                                      ? 'text-[#9F1239]'
                                      : 'text-[#8D8174]'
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
                      className="tactile-press inline-flex items-center gap-1.5 text-xs text-[#5A5046] hover:text-[#141210]"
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
                      className="tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4C3AD] bg-[#F3ECE1] text-xs font-medium text-[#141210] hover:bg-[#EAE0D0]"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#B45309]" />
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

              {/* Full Editable Fields (shown when editing, manually entered, or expanded via Customize) */}
              {showFullFields && (
                <div className="space-y-6 animate-atelier-reveal">
                  {isNew && !hasResearched && (
                    <div className="flex items-center justify-between pb-3 border-b border-[#E4D8C7]">
                      <p className="text-xs text-[#5A5046]">
                        Manual entry mode — or let Fragpedia search sources for you.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('subtle');
                          setShowFullFields(false);
                        }}
                        className="tactile-press inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] hover:underline"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Use Name-Only Search</span>
                      </button>
                    </div>
                  )}

                  {/* Basic Information */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Fragrance Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Tuxedo"
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Brand *
                      </label>
                      <input
                        type="text"
                        required
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="e.g. Yves Saint Laurent"
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Concentration
                      </label>
                      <input
                        type="text"
                        value={concentration}
                        onChange={(e) => setConcentration(e.target.value)}
                        placeholder="Eau de Parfum (EDP)"
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Bottle Size
                      </label>
                      <input
                        type="text"
                        value={bottleSize}
                        onChange={(e) => setBottleSize(e.target.value)}
                        placeholder="100 ml"
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Fragrance Category / Family
                      </label>
                      <input
                        type="text"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder="e.g. Chypre Fruity, Amber Gourmand"
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Collection Status
                      </label>
                      <select
                        value={collectionStatus}
                        onChange={(e) => setCollectionStatus(e.target.value as CollectionStatus)}
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      >
                        <option value="owned">Owned</option>
                        <option value="tested">Tested</option>
                        <option value="sampled">Sampled</option>
                        <option value="wishlist">Wishlist</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Official Release Info
                      </label>
                      <input
                        type="text"
                        value={releaseInfo}
                        onChange={(e) => setReleaseInfo(e.target.value)}
                        placeholder="e.g. 2024 · Perfumer / Collection details"
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#141210] mb-1">
                        Bottle Image URL (optional)
                      </label>
                      <input
                        type="url"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="Leave blank to use clean typographic bottle frame"
                        className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                      />
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="space-y-3 pt-4 border-t border-[#E4D8C7]">
                    <h3 className="font-serif text-xl font-semibold text-[#141210]">
                      Fragrance Notes (comma-separated)
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#B45309] mb-1">
                          Top Notes
                        </label>
                        <input
                          type="text"
                          value={topNotes}
                          onChange={(e) => setTopNotes(e.target.value)}
                          placeholder="Bergamot, Cardamom, Lemon"
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#B45309]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#9F1239] mb-1">
                          Middle / Heart Notes
                        </label>
                        <input
                          type="text"
                          value={heartNotes}
                          onChange={(e) => setHeartNotes(e.target.value)}
                          placeholder="Orange Blossom, Black Tea, Cinnamon"
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#9F1239]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#854D0E] mb-1">
                          Base Notes
                        </label>
                        <input
                          type="text"
                          value={baseNotes}
                          onChange={(e) => setBaseNotes(e.target.value)}
                          placeholder="Vanilla, Ambroxan, Guaiac Wood"
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210] focus:outline-none focus:border-[#854D0E]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Seasons & Occasions */}
                  <div className="space-y-3 pt-4 border-t border-[#E4D8C7]">
                    <h3 className="font-serif text-xl font-semibold text-[#141210]">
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
                          <label className="block text-xs font-medium text-[#141210] mb-1">
                            {s.label}
                          </label>
                          <select
                            value={s.val}
                            onChange={(e) => s.set(e.target.value as SeasonRating)}
                            className="w-full px-3 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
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
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Best Time of Day (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={bestTime}
                          onChange={(e) => setBestTime(e.target.value)}
                          placeholder="Daytime, Evening"
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Suitable Occasions (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={occasions}
                          onChange={(e) => setOccasions(e.target.value)}
                          placeholder="Dates, Office, Formal Events"
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Hot-Weather Suitability
                        </label>
                        <input
                          type="text"
                          value={hotWeather}
                          onChange={(e) => setHotWeather(e.target.value)}
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Cold-Weather Suitability
                        </label>
                        <input
                          type="text"
                          value={coldWeather}
                          onChange={(e) => setColdWeather(e.target.value)}
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Community Consensus
                        </label>
                        <input
                          type="text"
                          value={communityNote}
                          onChange={(e) => setCommunityNote(e.target.value)}
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Editorial Recommendation
                        </label>
                        <input
                          type="text"
                          value={editorialNote}
                          onChange={(e) => setEditorialNote(e.target.value)}
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-[#141210]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Pricing & Sources */}
                  <div className="space-y-3 pt-4 border-t border-[#E4D8C7]">
                    <h3 className="font-serif text-xl font-semibold text-[#141210]">
                      Indian Pricing &amp; External Sources
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Retailer
                        </label>
                        <input
                          type="text"
                          value={retailerName}
                          onChange={(e) => setRetailerName(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Selling Price (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={sellingPriceInr}
                          onChange={(e) => setSellingPriceInr(e.target.value)}
                          placeholder="Leave blank if unavailable"
                          className="w-full px-3 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg font-mono text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Original MRP (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={originalPriceInr}
                          onChange={(e) => setOriginalPriceInr(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg font-mono text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Availability
                        </label>
                        <select
                          value={stockStatus}
                          onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                          className="w-full px-3 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        >
                          <option value="in_stock">In Stock</option>
                          <option value="sold_out">Sold Out</option>
                          <option value="unavailable">Unavailable</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Fragrantica URL
                        </label>
                        <input
                          type="url"
                          value={fragranticaUrl}
                          onChange={(e) => setFragranticaUrl(e.target.value)}
                          placeholder="https://www.fragrantica.com/perfume/..."
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Note Attribution Label
                        </label>
                        <input
                          type="text"
                          value={noteSourceLabel}
                          onChange={(e) => setNoteSourceLabel(e.target.value)}
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Perfume Network Product URL
                        </label>
                        <input
                          type="url"
                          value={perfumeNetworkUrl}
                          onChange={(e) => setPerfumeNetworkUrl(e.target.value)}
                          placeholder="https://www.perfumenetwork.in/products/..."
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Whiff Culture Product URL
                        </label>
                        <input
                          type="url"
                          value={whiffCultureUrl}
                          onChange={(e) => setWhiffCultureUrl(e.target.value)}
                          placeholder="https://www.whiffculture.com/products/..."
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Second Theory Product URL
                        </label>
                        <input
                          type="url"
                          value={secondTheoryUrl}
                          onChange={(e) => setSecondTheoryUrl(e.target.value)}
                          placeholder="https://second-theory.com/products/..."
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#141210] mb-1">
                          Fragdiction Product URL
                        </label>
                        <input
                          type="url"
                          value={fragdictionUrl}
                          onChange={(e) => setFragdictionUrl(e.target.value)}
                          placeholder="https://www.fragdiction.com/products/..."
                          className="w-full px-3.5 py-2 bg-[#F3ECE1] border border-[#D4C3AD] rounded-lg text-xs text-[#141210]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E4D8C7]">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('subtle');
                    onClose();
                  }}
                  className="tactile-press px-4 py-2 bg-[#F3ECE1] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="tactile-press px-5 py-2.5 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1E1A17] shadow-xs"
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
