/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ArrowLeft,
  Citrus,
  Clock,
  CloudRain,
  Coffee,
  Droplets,
  Edit3,
  ExternalLink,
  Flame,
  Flower2,
  Heart,
  Leaf,
  RefreshCw,
  Scale,
  Snowflake,
  Sparkles,
  Sun,
  Sprout,
  Thermometer,
  Trash2,
  Trees,
} from 'lucide-react';
import { ActiveTab, CollectionStatus, FragranceEntry, PersonalReview, SeasonRating } from '../types';
import {
  classifyNoteCategory,
  formatInr,
  getNoteImageUrl,
  getSeasonLabelText,
  getStockLabel,
  isDiagramNoteImage,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { PersonalReviewEditor } from './PersonalReviewEditor';

interface FragranceDetailViewProps {
  fragrance: FragranceEntry;
  onBack: () => void;
  onSaveReview: (fragranceId: string, review: PersonalReview) => void;
  onChangeStatus: (id: string, status: CollectionStatus) => void;
  onToggleFavorite: (id: string) => void;
  onEditFragrance: (fragrance: FragranceEntry) => void;
  onDeleteFragrance: (id: string) => void;
  onRefreshPrice: (fragrance: FragranceEntry) => Promise<void>;
  isRefreshingPrice: boolean;
  isSelectedForCompare: boolean;
  onToggleCompare: (id: string) => void;
  onOpenSources: () => void;
}

const NoteIcon: React.FC<{ note: string; className?: string }> = ({ note, className }) => {
  const cat = classifyNoteCategory(note);
  const cls = className || 'w-4 h-4 text-[#255E61] shrink-0';
  switch (cat) {
    case 'citrus':
      return <Citrus className={cls} />;
    case 'spice':
      return <Flame className={cls} />;
    case 'floral':
      return <Flower2 className={cls} />;
    case 'tea':
      return <Leaf className={cls} />;
    case 'gourmand':
      return <Coffee className={cls} />;
    case 'wood':
      return <Trees className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
};

const NotePhotoTile: React.FC<{ note: string }> = ({ note }) => {
  const [photoError, setPhotoError] = useState(false);
  const photoUrl = getNoteImageUrl(note);
  const isDiagram = isDiagramNoteImage(note);

  return (
    <div className="group flex flex-col items-center gap-2.5 w-[88px] sm:w-[100px]">
      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-white overflow-hidden shadow-xs ring-1 ring-white/15 flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5">
        {photoUrl && !photoError ? (
          <img
            src={photoUrl}
            alt={note}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setPhotoError(true)}
            className={
              isDiagram
                ? 'w-full h-full object-contain p-2 bg-white'
                : 'w-full h-full object-cover'
            }
          />
        ) : (
          <div className="w-full h-full bg-[#F4EFE6] flex items-center justify-center">
            <NoteIcon note={note} className="w-6 h-6 text-[#255E61]" />
          </div>
        )}
      </div>
      <span className="text-xs sm:text-[13px] font-medium text-[#FAF8F3] text-center leading-snug">
        {note}
      </span>
    </div>
  );
};

interface NotePyramidTierProps {
  title: string;
  notes: string[];
  emptyText: string;
}

const NotePyramidTier: React.FC<NotePyramidTierProps> = ({ title, notes, emptyText }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-4">
      <div className="flex-1 h-px bg-[#203250]" />
      <p className="text-[11px] font-semibold tracking-[0.2em] text-[#D2BA86] uppercase shrink-0">
        {title}
      </p>
      <div className="flex-1 h-px bg-[#203250]" />
    </div>

    {notes.length > 0 ? (
      <div className="flex flex-wrap items-start justify-center gap-4 sm:gap-6 pt-1">
        {notes.map((note, idx) => (
          <NotePhotoTile key={`${title}-${note}-${idx}`} note={note} />
        ))}
      </div>
    ) : (
      <p className="text-xs text-[#94A0B2] text-center py-2">{emptyText}</p>
    )}
  </div>
);

const seasonBadgeTone = (rating: SeasonRating) => {
  switch (rating) {
    case 'ideal':
      return 'bg-[#101B2E] text-[#FAF8F3] border-[#101B2E]';
    case 'suitable':
      return 'bg-[#EDF2EE] text-[#255E61] border-[#CBD8CE]';
    case 'avoid':
      return 'bg-[#F4EFE6] text-[#7B8494] border-[#E2D9C8]';
    default:
      return 'bg-[#FAF8F3] text-[#7B8494] border-[#E2D9C8]';
  }
};

export const FragranceDetailView: React.FC<FragranceDetailViewProps> = ({
  fragrance,
  onBack,
  onSaveReview,
  onChangeStatus,
  onToggleFavorite,
  onEditFragrance,
  onDeleteFragrance,
  onRefreshPrice,
  isRefreshingPrice,
  isSelectedForCompare,
  onToggleCompare,
  onOpenSources,
}) => {
  const [imgError, setImgError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const seasonItems: Array<{
    key: keyof FragranceEntry['seasons'];
    label: string;
    icon: React.ReactNode;
  }> = [
    { key: 'spring', label: 'Spring', icon: <Sprout className="w-4 h-4" /> },
    { key: 'summer', label: 'Summer', icon: <Sun className="w-4 h-4" /> },
    { key: 'autumnMonsoon', label: 'Autumn / Monsoon', icon: <CloudRain className="w-4 h-4" /> },
    { key: 'winter', label: 'Winter', icon: <Snowflake className="w-4 h-4" /> },
  ];

  return (
    <div className="animate-atelier-reveal max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2D9C8] pb-4">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onBack();
          }}
          className="tactile-press inline-flex items-center gap-2 text-sm font-medium text-[#3F4A5C] hover:text-[#101B2E]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Archive</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('select');
              onToggleCompare(fragrance.id);
            }}
            className={`tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium ${
              isSelectedForCompare
                ? 'bg-[#255E61] text-[#FAF8F3] border-[#255E61]'
                : 'bg-[#FAF8F3] text-[#101B2E] border-[#D8CEBC] hover:bg-[#F4EFE6]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{isSelectedForCompare ? 'Selected for Compare' : 'Add to Compare'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('select');
              onToggleFavorite(fragrance.id);
            }}
            className={`tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium ${
              fragrance.isFavorite
                ? 'bg-[#101B2E] text-[#E6D8B8] border-[#101B2E]'
                : 'bg-[#FAF8F3] text-[#101B2E] border-[#D8CEBC] hover:bg-[#F4EFE6]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 transition-transform duration-200 ${fragrance.isFavorite ? 'fill-[#E6D8B8] scale-110' : ''}`} />
            <span>{fragrance.isFavorite ? 'Favorited' : 'Favorite'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onEditFragrance(fragrance);
            }}
            className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#F4EFE6]"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Info</span>
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('subtle');
                setConfirmDelete(true);
              }}
              className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#7A3030] text-xs font-medium rounded-lg hover:bg-[#F4EFE6]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 bg-[#F4EFE6] border border-[#D8CEBC] rounded-lg px-3 py-1.5">
              <span className="text-xs text-[#101B2E]">Remove from journal?</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  onDeleteFragrance(fragrance.id);
                }}
                className="text-xs font-semibold text-[#8A2B2B] hover:underline"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-xs text-[#596475] hover:underline"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Factual Dossier Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Bottle Visual & Retail Price Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="aspect-square w-full studio-bottle-stage border border-[#E2D9C8] rounded-xl overflow-hidden flex items-center justify-center shadow-[0_10px_28px_-14px_rgba(16,27,46,0.16)]">
            {fragrance.imageUrl && !imgError ? (
              <img
                src={fragrance.imageUrl}
                alt={`${fragrance.brand} ${fragrance.name}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-contain p-3 mix-blend-multiply drop-shadow-[0_18px_28px_rgba(16,27,46,0.16)] transition-transform duration-500 ease-out hover:scale-[1.03]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                <Droplets className="w-10 h-10 text-[#255E61] mb-3" />
                <p className="font-serif text-2xl text-[#101B2E]">{fragrance.name}</p>
                <p className="text-sm text-[#596475] mt-1">{fragrance.brand}</p>
              </div>
            )}
          </div>

          {/* Indian Retail Pricing Card */}
          <div className="bg-[#101B2E] text-[#FAF8F3] rounded-xl p-6 space-y-4 shadow-[0_14px_34px_-16px_rgba(16,27,46,0.35)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#D2BA86] font-medium">
                  {fragrance.pricing.stockStatus === 'in_stock' ? 'Best Available Indian Price' : 'Indian Retail Price'}
                </p>
                <h3 className="font-serif text-xl font-medium text-[#FAF8F3] mt-0.5">
                  {fragrance.pricing.retailerName || 'Price unavailable'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onRefreshPrice(fragrance);
                }}
                disabled={isRefreshingPrice}
                className="tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#182742] border border-[#2C3F61] text-xs text-[#E6D8B8] rounded-lg hover:border-[#C5A76A] disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrice ? 'animate-spin' : ''}`} />
                <span>{isRefreshingPrice ? 'Checking...' : 'Check Live'}</span>
              </button>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="font-mono text-3xl font-medium text-[#FAF8F3] tabular-nums">
                {formatInr(fragrance.pricing.sellingPriceInr)}
              </span>
              {fragrance.pricing.originalPriceInr &&
                fragrance.pricing.sellingPriceInr &&
                fragrance.pricing.originalPriceInr > fragrance.pricing.sellingPriceInr && (
                  <span className="font-mono text-sm text-[#94A0B2] line-through tabular-nums">
                    {formatInr(fragrance.pricing.originalPriceInr)}
                  </span>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#D6DCE5] pt-2 border-t border-[#203250]">
              <span>Full Bottle: {fragrance.pricing.bottleSize || fragrance.bottleSize}</span>
              <span aria-hidden="true">·</span>
              <span className={fragrance.pricing.stockStatus === 'sold_out' ? 'text-[#F2A9A9] font-medium' : ''}>
                Status: {getStockLabel(fragrance.pricing.stockStatus)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Checked: {fragrance.pricing.lastChecked || '—'}</span>
            </div>

            {/* All 4 Retailers Comparison */}
            {fragrance.pricing.retailerQuotes && fragrance.pricing.retailerQuotes.length > 0 && (
              <div className="pt-3 border-t border-[#203250] space-y-2">
                <p className="text-[11px] uppercase tracking-wider text-[#94A0B2] font-medium">
                  Store-by-Store Prices
                </p>
                <div className="space-y-1.5">
                  {[...fragrance.pricing.retailerQuotes]
                    .sort((a, b) => {
                      const rank = (q: typeof a) =>
                        q.stockStatus === 'in_stock' ? 0 : q.stockStatus === 'sold_out' ? 1 : 2;
                      const diff = rank(a) - rank(b);
                      if (diff !== 0) return diff;
                      return (a.sellingPriceInr ?? 999999) - (b.sellingPriceInr ?? 999999);
                    })
                    .map((quote) => {
                      const isBest =
                        quote.stockStatus === 'in_stock' &&
                        quote.retailerId === fragrance.pricing.primarySource &&
                        quote.sellingPriceInr === fragrance.pricing.sellingPriceInr;
                      return (
                        <div
                          key={quote.retailerId}
                          className={`flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg border ${
                            isBest
                              ? 'bg-[#182742] border-[#C5A76A]/60'
                              : 'bg-[#142138] border-[#203250]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[#FAF8F3] font-medium truncate">
                              {quote.retailerName}
                            </span>
                            {isBest && (
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#D2BA86] shrink-0">
                                Best Price
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-mono text-[#FAF8F3] tabular-nums">
                              {quote.sellingPriceInr !== null ? formatInr(quote.sellingPriceInr) : '—'}
                            </span>
                            <span
                              className={`text-[11px] font-medium ${
                                quote.stockStatus === 'sold_out'
                                  ? 'text-[#F2A9A9]'
                                  : quote.stockStatus === 'in_stock'
                                    ? 'text-[#8CD3B5]'
                                    : 'text-[#8E9BAE]'
                              }`}
                            >
                              {getStockLabel(quote.stockStatus)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenSources();
                }}
                className="tactile-press text-xs font-medium text-[#D2BA86] hover:underline inline-flex items-center gap-1"
              >
                <span>Open store product links in Sources &amp; Links</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Specification, Notes Pyramid & Seasonal Matrix */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-4 border-b border-[#E2D9C8] pb-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center flex-wrap gap-2 text-xs text-[#596475]">
                <span className="font-semibold text-[#255E61]">{fragrance.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{fragrance.concentration}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{fragrance.bottleSize}</span>
                <span aria-hidden="true">·</span>
                <span>{fragrance.category}</span>
              </div>

              <select
                aria-label="Collection Status"
                value={fragrance.collectionStatus}
                onChange={(e) => {
                  triggerHaptic('subtle');
                  onChangeStatus(fragrance.id, e.target.value as CollectionStatus);
                }}
                className="bg-[#F4EFE6] border border-[#D8CEBC] rounded-lg px-3 py-1.5 text-xs font-medium text-[#101B2E] focus:outline-none focus:border-[#255E61]"
              >
                <option value="owned">Status: Owned</option>
                <option value="tested">Status: Tested</option>
                <option value="sampled">Status: Sampled</option>
                <option value="wishlist">Status: Wishlist</option>
              </select>
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#101B2E] leading-tight">
              {fragrance.name}
            </h1>

            <p className="text-sm text-[#4F5A6B]">
              {fragrance.releaseInfo || 'Official release year unavailable'}
            </p>
          </div>

          {/* Olfactory Pyramid */}
          <div className="bg-[#101B2E] text-[#FAF8F3] border border-[#1E2E4A] rounded-xl p-6 sm:p-7 space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#203250] pb-4">
              <h2 className="font-serif text-2xl font-semibold text-[#FAF8F3]">Olfactory Note Pyramid</h2>
              <span className="text-xs text-[#B5C0D0]">{fragrance.sources.noteSourceLabel}</span>
            </div>

            <div className="space-y-8">
              <NotePyramidTier
                title="Top Notes"
                notes={fragrance.notes.top}
                emptyText="Top notes unavailable"
              />
              <NotePyramidTier
                title="Middle Notes"
                notes={fragrance.notes.heart}
                emptyText="Heart notes unavailable"
              />
              <NotePyramidTier
                title="Base Notes"
                notes={fragrance.notes.base}
                emptyText="Base notes unavailable"
              />
            </div>

            <div className="pt-4 border-t border-[#203250] flex flex-wrap items-center justify-between gap-4 text-xs">
              <span className="text-[#B5C0D0]">
                {fragrance.sources.fragranticaVerified
                  ? 'Verified against Fragrantica database'
                  : 'Fragrantica entry unverified — cross-checked with official house & Parfumo'}
              </span>
              {fragrance.sources.fragranticaUrl && (
                <a
                  href={fragrance.sources.fragranticaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('tap')}
                  className="tactile-press inline-flex items-center gap-1 font-medium text-[#D2BA86] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>{fragrance.sources.fragranticaVerified ? 'View on Fragrantica' : 'Search on Fragrantica'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Season & Occasion Suitability */}
          <div className="bg-[#FAF8F3] border border-[#E2D9C8] rounded-xl p-6 space-y-6 shadow-[0_8px_26px_-14px_rgba(16,27,46,0.1)]">
            <h2 className="font-serif text-2xl font-semibold text-[#101B2E]">
              Seasonality, Climate &amp; Occasions
            </h2>

            {/* 4-Season Indicators */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {seasonItems.map((s) => {
                const rating = fragrance.seasons[s.key];
                return (
                  <div
                    key={s.key}
                    className={`rounded-lg border p-3.5 flex flex-col gap-2 ${seasonBadgeTone(rating)}`}
                  >
                    <div className="flex items-center justify-between">
                      {s.icon}
                      <span className="text-[11px] font-semibold uppercase tracking-wide">
                        {getSeasonLabelText(rating)}
                      </span>
                    </div>
                    <span className="text-xs font-medium">{s.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Time of Day & Occasions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-[#F4EFE6] rounded-lg p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#255E61]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Best Time to Wear</span>
                </div>
                <p className="text-sm text-[#101B2E]">
                  {fragrance.bestTimeOfDay.length > 0 ? fragrance.bestTimeOfDay.join(' · ') : 'Unavailable'}
                </p>
              </div>

              <div className="bg-[#F4EFE6] rounded-lg p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#255E61]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Suitable Occasions</span>
                </div>
                <p className="text-sm text-[#101B2E]">
                  {fragrance.occasions.length > 0 ? fragrance.occasions.join(' · ') : 'Unavailable'}
                </p>
              </div>
            </div>

            {/* Hot vs Cold Weather */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-[#E2D9C8] rounded-lg p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#101B2E]">
                  <Thermometer className="w-3.5 h-3.5 text-[#C5A76A]" />
                  <span>Hot-Weather Suitability</span>
                </div>
                <p className="text-xs text-[#4F5A6B] leading-relaxed">
                  {fragrance.weatherSuitability.hotWeather || 'No hot-weather notes recorded.'}
                </p>
              </div>

              <div className="border border-[#E2D9C8] rounded-lg p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#101B2E]">
                  <Snowflake className="w-3.5 h-3.5 text-[#255E61]" />
                  <span>Cold-Weather Suitability</span>
                </div>
                <p className="text-xs text-[#4F5A6B] leading-relaxed">
                  {fragrance.weatherSuitability.coldWeather || 'No cold-weather notes recorded.'}
                </p>
              </div>
            </div>

            {/* Community Opinion vs Editorial Recommendation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2D9C8]">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#4C685D]">Community Feedback</p>
                <p className="text-xs text-[#4F5A6B] leading-relaxed">
                  {fragrance.weatherSuitability.communityNote || 'Unavailable'}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#101B2E]">Editorial Recommendation</p>
                <p className="text-xs text-[#4F5A6B] leading-relaxed">
                  {fragrance.weatherSuitability.editorialNote || 'Unavailable'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Personal Fragrance Journal Section */}
      <PersonalReviewEditor
        fragranceId={fragrance.id}
        fragranceName={fragrance.name}
        brand={fragrance.brand}
        review={fragrance.review}
        onSaveReview={onSaveReview}
      />
    </div>
  );
};
