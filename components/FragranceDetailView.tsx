/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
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
  Sprout,
  Star,
  Sun,
  Thermometer,
  Trash2,
  Trees,
} from 'lucide-react';
import { CollectionStatus, FragranceEntry, PersonalReview, SeasonRating } from '../types';
import {
  classifyNoteCategory,
  formatInr,
  getNoteImageUrl,
  getOlfactoryTheme,
  getPriceTrustMeta,
  getSeasonLabelText,
  getStockLabel,
  isDiagramNoteImage,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';
import { PersonalReviewEditor } from './PersonalReviewEditor';

interface FragranceDetailViewProps {
  fragrance: FragranceEntry;
  backLabel?: string;
  onBack: () => void;
  onSaveReview: (fragranceId: string, review: PersonalReview) => void;
  onChangeStatus: (id: string, status: CollectionStatus) => void;
  onToggleFavorite: (id: string) => void;
  onEditFragrance: (fragrance: FragranceEntry) => void;
  onDeleteFragrance: (id: string) => void;
  onRefreshPrice: (fragrance: FragranceEntry) => Promise<void>;
  isRefreshingPrice: boolean;
  onVerifyNotes?: (fragrance: FragranceEntry) => Promise<void>;
  isVerifyingNotes?: boolean;
  isSelectedForCompare: boolean;
  onToggleCompare: (id: string) => void;
  onOpenSources: () => void;
}

type DetailTab = 'overview' | 'notes' | 'prices' | 'experience';

const NoteIcon: React.FC<{ note: string; className?: string }> = ({ note, className }) => {
  const cat = classifyNoteCategory(note);
  const cls = className || 'w-4 h-4 text-[#C89A48] shrink-0';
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
      return <Droplets className={cls} />;
  }
};

const NotePhotoTile: React.FC<{ note: string }> = ({ note }) => {
  const [photoError, setPhotoError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const photoUrl = getNoteImageUrl(note);
  const isDiagram = isDiagramNoteImage(note);

  useEffect(() => {
    setPhotoError(false);
    setIsLoaded(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [photoUrl, note]);

  const showFallback = !photoUrl || photoError;

  return (
    <div className="group flex flex-col items-center gap-2 w-[86px] sm:w-[96px]">
      <div
        className={`relative w-20 h-20 sm:w-22 sm:h-22 rounded-xl overflow-hidden border border-white/10 flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 ${
          !showFallback && isLoaded ? 'bg-[#F5F2EC]' : 'bg-[#1B202B]'
        }`}
      >
        {!showFallback && !isLoaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#1B202B] animate-pulse"
          />
        )}
        {!showFallback ? (
          <img
            ref={imgRef}
            key={photoUrl}
            src={photoUrl}
            alt={note}
            referrerPolicy="no-referrer"
            onLoad={() => setIsLoaded(true)}
            onError={() => {
              setPhotoError(true);
              setIsLoaded(true);
            }}
            className={`${
              isDiagram
                ? 'w-full h-full object-contain p-2 mix-blend-multiply'
                : 'w-full h-full object-cover'
            } transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          />
        ) : (
          <div className="w-full h-full bg-[#1B202B] flex items-center justify-center">
            <NoteIcon note={note} className="w-6 h-6 text-[#C89A48]" />
          </div>
        )}
      </div>
      <span className="text-xs font-medium text-[#F1EEE8] text-center leading-snug">
        {note}
      </span>
    </div>
  );
};

interface NotePyramidTierProps {
  title: string;
  notes: string[];
  emptyText: string;
  tierColorClass: string;
}

const NotePyramidTier: React.FC<NotePyramidTierProps> = ({
  title,
  notes,
  emptyText,
  tierColorClass,
}) => (
  <div className="space-y-4">
    <div className="flex items-center gap-4">
      <div className="flex-1 h-px bg-white/[0.09]" />
      <p className={`text-[11px] font-semibold tracking-[0.2em] uppercase shrink-0 ${tierColorClass}`}>
        {title}
      </p>
      <div className="flex-1 h-px bg-white/[0.09]" />
    </div>

    {notes.length > 0 ? (
      <div className="flex flex-wrap items-start justify-center gap-4 sm:gap-6 pt-1">
        {notes.map((note, idx) => (
          <NotePhotoTile key={`${title}-${note}-${idx}`} note={note} />
        ))}
      </div>
    ) : (
      <p className="text-xs text-[#9296A1] text-center py-2">{emptyText}</p>
    )}
  </div>
);

const seasonTone = (rating: SeasonRating) => {
  if (rating === 'ideal') {
    return 'bg-[#64A995]/15 text-[#64A995] border-[#64A995]/40';
  }
  if (rating === 'suitable') {
    return 'bg-[#83B9AE]/10 text-[#83B9AE] border-[#83B9AE]/25';
  }
  if (rating === 'avoid') {
    return 'bg-[#D96B70]/10 text-[#D96B70] border-[#D96B70]/25';
  }
  return 'bg-[#10141C] text-[#9296A1] border-white/[0.08]';
};

export const FragranceDetailView: React.FC<FragranceDetailViewProps> = ({
  fragrance,
  backLabel = 'Back to Archive',
  onBack,
  onSaveReview,
  onChangeStatus,
  onToggleFavorite,
  onEditFragrance,
  onDeleteFragrance,
  onRefreshPrice,
  isRefreshingPrice,
  onVerifyNotes,
  isVerifyingNotes = false,
  isSelectedForCompare,
  onToggleCompare,
  onOpenSources,
}) => {
  const [activeSection, setActiveSection] = useState<DetailTab>('overview');
  const [imgError, setImgError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setImgError(false);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [fragrance.id]);

  useEffect(() => {
    setImgError(false);
  }, [fragrance.imageUrl]);

  const theme = getOlfactoryTheme(fragrance);
  const priceTrust = getPriceTrustMeta(fragrance.pricing);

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

  const sortedQuotes = [...(fragrance.pricing.retailerQuotes || [])].sort((a, b) => {
    const rank = (q: typeof a) =>
      q.stockStatus === 'in_stock' ? 0 : q.stockStatus === 'sold_out' ? 1 : 2;
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return (a.sellingPriceInr ?? 999999) - (b.sellingPriceInr ?? 999999);
  });

  const renderNotePyramidSection = (showProfileLink = false) => (
    <section
      aria-label="Olfactory Note Pyramid"
      className="bg-[#151922] border border-white/[0.09] rounded-xl p-6 sm:p-8 space-y-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <p className="text-xs font-medium text-[#C89A48]">Sourced Reference Pyramid</p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F1EEE8] mt-0.5">
            Olfactory Note Pyramid
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[#9296A1]">{fragrance.sources.noteSourceLabel}</span>
          {onVerifyNotes && (
            <button
              type="button"
              disabled={isVerifyingNotes}
              onClick={() => {
                triggerHaptic('tap');
                onVerifyNotes(fragrance);
              }}
              className="tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B202B] border border-white/[0.09] text-[#F1EEE8] hover:border-[#C89A48]/50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 text-[#C89A48] ${isVerifyingNotes ? 'animate-spin' : ''}`} />
              <span>{isVerifyingNotes ? 'Verifying...' : 'Verify on Fragrantica'}</span>
            </button>
          )}
          {fragrance.sources.fragranticaUrl ? (
            <a
              href={fragrance.sources.fragranticaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerHaptic('tap')}
              className={`inline-flex items-center gap-1 font-medium hover:underline ${
                fragrance.sources.fragranticaVerified ? 'text-[#64A995]' : 'text-[#C89A48]'
              }`}
            >
              {fragrance.sources.fragranticaVerified && <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>
                {fragrance.sources.fragranticaVerified
                  ? 'View on Fragrantica'
                  : 'Unverified Fragrantica Link'}
              </span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onEditFragrance(fragrance)}
              className="text-xs text-[#9296A1] hover:text-[#F1EEE8] underline underline-offset-4"
            >
              Fragrantica Unavailable · Add URL
            </button>
          )}
        </div>
      </div>

      <div className="space-y-8">
        <NotePyramidTier
          title="Top Notes"
          notes={fragrance.notes.top}
          emptyText="Top notes unavailable"
          tierColorClass="text-[#C89A48]"
        />
        <NotePyramidTier
          title="Middle / Heart Notes"
          notes={fragrance.notes.heart}
          emptyText="Heart notes unavailable"
          tierColorClass="text-[#83B9AE]"
        />
        <NotePyramidTier
          title="Base Notes"
          notes={fragrance.notes.base}
          emptyText="Base notes unavailable"
          tierColorClass="text-[#F1EEE8]"
        />
      </div>

      {showProfileLink && (
        <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[#9296A1]">
            Explore seasonal suitability, occasions, and your personal performance log.
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setActiveSection('notes');
              document.documentElement.scrollTop = 0;
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }}
            className="text-[#83B9AE] font-medium hover:underline whitespace-nowrap"
          >
            View Performance &amp; Seasons →
          </button>
        </div>
      )}
    </section>
  );

  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Breadcrumb & Management Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.09] pb-4">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onBack();
          }}
          className="tactile-press inline-flex items-center gap-2 text-sm font-medium text-[#9296A1] hover:text-[#F1EEE8]"
        >
          <ArrowLeft className="w-4 h-4 text-[#C89A48]" />
          <span>{backLabel}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('select');
              onToggleCompare(fragrance.id);
            }}
            className={`tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium ${
              isSelectedForCompare
                ? 'bg-[#C89A48] text-[#0B0D12] border-[#C89A48] font-semibold'
                : 'bg-[#151922] text-[#F1EEE8] border-white/[0.09] hover:border-[#C89A48]/50'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{isSelectedForCompare ? 'In Compare' : 'Compare'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('select');
              onToggleFavorite(fragrance.id);
            }}
            className={`tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium ${
              fragrance.isFavorite
                ? 'bg-[#D96B70] text-[#0B0D12] border-[#D96B70] font-semibold'
                : 'bg-[#151922] text-[#F1EEE8] border-white/[0.09] hover:border-[#D96B70]/50'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${fragrance.isFavorite ? 'fill-[#0B0D12]' : ''}`} />
            <span>{fragrance.isFavorite ? 'Favorited' : 'Favorite'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onEditFragrance(fragrance);
            }}
            className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#151922] border border-white/[0.09] text-[#F1EEE8] text-xs font-medium rounded-lg hover:border-[#C89A48]/50"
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
              className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#151922] border border-white/[0.09] text-[#D96B70] text-xs font-medium rounded-lg hover:border-[#D96B70]/50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          ) : (
            <div
              role="alertdialog"
              aria-label="Confirm fragrance deletion"
              className="inline-flex items-center gap-2.5 bg-[#1B202B] border border-[#D96B70]/50 rounded-lg px-3 py-1.5"
            >
              <span className="text-xs text-[#F1EEE8]">Delete bottle?</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  onDeleteFragrance(fragrance.id);
                }}
                className="text-xs font-semibold text-[#D96B70] hover:underline"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-xs text-[#9296A1] hover:text-[#F1EEE8]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editorial Underline Section Tabs */}
      <div
        role="tablist"
        aria-label="Fragrance dossier sections"
        className="flex items-center gap-6 overflow-x-auto border-b border-white/[0.09]"
      >
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'notes', label: 'Notes & Performance' },
            { id: 'prices', label: 'Prices' },
            { id: 'experience', label: 'My Experience' },
          ] as const
        ).map((tab) => {
          const isCurrent = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isCurrent}
              onClick={() => {
                triggerHaptic('subtle');
                setActiveSection(tab.id);
              }}
              className={`tactile-press relative pb-3 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                isCurrent ? 'text-[#F1EEE8]' : 'text-[#9296A1] hover:text-[#F1EEE8]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 h-[2px] bg-[#C89A48] transition-transform duration-150 origin-center ${
                  isCurrent ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* SECTION 1: OVERVIEW (Bottle, Identity, Summary + Full Note Pyramid Always Visible) */}
      {activeSection === 'overview' && (
        <div className="animate-atelier-reveal space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Standardized Bottle Showcase */}
            <div className="lg:col-span-5">
              <div className="aspect-[4/5] w-full studio-bottle-stage border border-white/[0.09] rounded-xl overflow-hidden flex items-center justify-center">
                {fragrance.imageUrl && !imgError ? (
                  <BottleImage
                    src={fragrance.imageUrl}
                    alt={`${fragrance.brand} ${fragrance.name}`}
                    paddingClassName="p-6"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#10141C]">
                    <Droplets className="w-10 h-10 text-[#C89A48] mb-3" />
                    <p className="font-serif text-2xl font-semibold text-[#F1EEE8]">{fragrance.name}</p>
                    <p className="text-sm text-[#9296A1] mt-1">{fragrance.brand}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Editorial Identity & Key Summaries */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-4 border-b border-white/[0.09] pb-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center flex-wrap gap-2 text-xs text-[#9296A1]">
                    <span className="font-semibold tracking-[0.08em] text-[#C89A48]">
                      {fragrance.brand}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{fragrance.category || theme.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{fragrance.concentration}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{fragrance.bottleSize}</span>
                  </div>

                  <select
                    aria-label="Collection Status"
                    value={fragrance.collectionStatus}
                    onChange={(e) => {
                      triggerHaptic('subtle');
                      onChangeStatus(fragrance.id, e.target.value as CollectionStatus);
                    }}
                    className="bg-[#151922] border border-white/[0.12] rounded-lg px-3 py-1.5 text-xs font-medium text-[#F1EEE8] focus:outline-none focus:border-[#C89A48]"
                  >
                    <option value="owned">Status: Owned</option>
                    <option value="wishlist">Status: Wishlist</option>
                    <option value="tested">Status: Tested</option>
                    <option value="sampled">Status: Sampled</option>
                  </select>
                </div>

                <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#F1EEE8] leading-tight">
                  {fragrance.name}
                </h1>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9296A1]">
                  <p>{fragrance.releaseInfo || 'Official release year unavailable'}</p>
                  {fragrance.sources.fragranticaUrl && fragrance.sources.fragranticaVerified ? (
                    <a
                      href={fragrance.sources.fragranticaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerHaptic('tap')}
                      className="inline-flex items-center gap-1 text-[#64A995] hover:underline font-medium"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Fragrantica Verified</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : fragrance.sources.fragranticaUrl ? (
                    <a
                      href={fragrance.sources.fragranticaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerHaptic('tap')}
                      className="inline-flex items-center gap-1 text-[#C89A48] hover:underline font-medium"
                    >
                      <span>Unverified Link</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEditFragrance(fragrance)}
                      className="text-xs text-[#9296A1] hover:text-[#F1EEE8] underline underline-offset-4"
                    >
                      Add Fragrantica URL
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Two-Column Summary Band */}
              <div className="bg-[#151922] border border-white/[0.09] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] grid grid-cols-1 sm:grid-cols-2">
                {/* Best Price Snapshot */}
                <div className="p-5 flex flex-col justify-between gap-4">
                  <div>
                    <p className={`text-xs font-semibold ${priceTrust.toneClass}`}>
                      {priceTrust.label}
                    </p>
                    <p className="font-mono text-2xl font-semibold text-[#F1EEE8] tabular-nums mt-1">
                      {formatInr(fragrance.pricing.sellingPriceInr)}
                    </p>
                    <p className="text-xs text-[#9296A1] mt-1">
                      {fragrance.pricing.retailerName || 'No retailer quote'} · {fragrance.pricing.bottleSize || fragrance.bottleSize}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      setActiveSection('prices');
                    }}
                    className="text-left text-xs font-medium text-[#83B9AE] hover:underline"
                  >
                    View all Indian retailer prices →
                  </button>
                </div>

                {/* Personal Score Snapshot */}
                <div className="p-5 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#C89A48]">
                      My Personal Evaluation
                    </p>
                    <p className="font-mono text-2xl font-semibold text-[#F1EEE8] tabular-nums mt-1 inline-flex items-center gap-2">
                      {fragrance.review.personalRating !== null ? (
                        <>
                          <Star className="w-5 h-5 fill-[#C89A48] text-[#C89A48]" />
                          <span>{fragrance.review.personalRating.toFixed(1)} / 10</span>
                        </>
                      ) : (
                        <span className="font-sans text-base font-medium text-[#9296A1]">Not yet rated</span>
                      )}
                    </p>
                    <p className="text-xs text-[#9296A1] mt-1 line-clamp-2">
                      {fragrance.review.firstSprayImpression ||
                        fragrance.review.overallFeeling ||
                        'Log your first spray impression and wear verdict.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      setActiveSection('experience');
                    }}
                    className="text-left text-xs font-medium text-[#C89A48] hover:underline"
                  >
                    Open 4-stage personal journal →
                  </button>
                </div>
              </div>

              {/* Concise Editorial & Seasonal Snapshot */}
              {(fragrance.occasions.length > 0 || fragrance.bestTimeOfDay.length > 0) && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#9296A1] pt-1">
                  {fragrance.bestTimeOfDay.length > 0 && (
                    <span>
                      <strong className="font-medium text-[#F1EEE8]">Wear Time:</strong>{' '}
                      {fragrance.bestTimeOfDay.join(' · ')}
                    </span>
                  )}
                  {fragrance.occasions.length > 0 && (
                    <span>
                      <strong className="font-medium text-[#F1EEE8]">Occasions:</strong>{' '}
                      {fragrance.occasions.join(' · ')}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Full Visual Olfactory Note Pyramid (Always Visible Without Toggling) */}
          {renderNotePyramidSection(true)}
        </div>
      )}

      {/* SECTION 2: NOTES & PERFORMANCE */}
      {activeSection === 'notes' && (
        <div className="animate-atelier-reveal space-y-8">
          {renderNotePyramidSection(false)}

          {/* Editorial Suitability vs Personal Performance Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Editorial & Community Guidance */}
            <section className="lg:col-span-7 bg-[#151922] border border-white/[0.09] rounded-xl p-6 space-y-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#83B9AE]">
                  Editorial &amp; Community Profile
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#F1EEE8] mt-0.5">
                  Seasonality, Climate &amp; Occasions
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {seasonItems.map((s) => {
                  const rating = fragrance.seasons[s.key];
                  return (
                    <div
                      key={s.key}
                      className={`rounded-lg border p-3.5 flex flex-col gap-2 ${seasonTone(rating)}`}
                    >
                      <div className="flex items-center justify-between">
                        {s.icon}
                        <span className="text-[10px] font-semibold uppercase tracking-wider">
                          {getSeasonLabelText(rating)}
                        </span>
                      </div>
                      <span className="text-xs font-medium">{s.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-white/[0.08]">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C89A48]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Recommended Time</span>
                  </div>
                  <p className="text-sm text-[#F1EEE8]">
                    {fragrance.bestTimeOfDay.length > 0 ? fragrance.bestTimeOfDay.join(' · ') : 'Unavailable'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#83B9AE]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Suitable Occasions</span>
                  </div>
                  <p className="text-sm text-[#F1EEE8]">
                    {fragrance.occasions.length > 0 ? fragrance.occasions.join(' · ') : 'Unavailable'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C89A48]">
                    <Thermometer className="w-3.5 h-3.5" />
                    <span>Hot Weather Note</span>
                  </div>
                  <p className="text-xs text-[#9296A1] leading-relaxed">
                    {fragrance.weatherSuitability.hotWeather || 'No hot-weather note recorded.'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#83B9AE]">
                    <Snowflake className="w-3.5 h-3.5" />
                    <span>Cold Weather Note</span>
                  </div>
                  <p className="text-xs text-[#9296A1] leading-relaxed">
                    {fragrance.weatherSuitability.coldWeather || 'No cold-weather note recorded.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-white/[0.08]">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#83B9AE]">Sourced Community Consensus</p>
                  <p className="text-xs text-[#9296A1] leading-relaxed">
                    {fragrance.weatherSuitability.communityNote || 'Unavailable'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#C89A48]">Editorial Assessment</p>
                  <p className="text-xs text-[#9296A1] leading-relaxed">
                    {fragrance.weatherSuitability.editorialNote || 'Unavailable'}
                  </p>
                </div>
              </div>
            </section>

            {/* Personal Logged Performance (strictly user-observed, never invented) */}
            <section className="lg:col-span-5 bg-[#151922] border border-white/[0.09] rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                <div>
                  <p className="text-xs font-medium text-[#C89A48]">Your Observed Metrics</p>
                  <h2 className="font-serif text-2xl font-semibold text-[#F1EEE8] mt-0.5">
                    Personal Performance Log
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    setActiveSection('experience');
                  }}
                  className="text-xs font-medium text-[#C89A48] hover:underline shrink-0"
                >
                  Edit in Journal
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                  <span className="text-xs text-[#9296A1]">Observed Longevity</span>
                  <span className="font-mono text-xs font-medium text-[#F1EEE8]">
                    {fragrance.review.longevity || 'Not recorded'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                  <span className="text-xs text-[#9296A1]">Projection &amp; Sillage</span>
                  <span className="font-mono text-xs font-medium text-[#F1EEE8]">
                    {fragrance.review.projection || 'Not recorded'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                  <span className="text-xs text-[#9296A1]">Sweetness (Your Rating)</span>
                  <span className="font-mono text-xs font-medium text-[#C89A48] tabular-nums">
                    {fragrance.review.sweetnessLevel !== null ? `${fragrance.review.sweetnessLevel} / 10` : 'Unset'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                  <span className="text-xs text-[#9296A1]">Freshness (Your Rating)</span>
                  <span className="font-mono text-xs font-medium text-[#83B9AE] tabular-nums">
                    {fragrance.review.freshnessLevel !== null ? `${fragrance.review.freshnessLevel} / 10` : 'Unset'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-xs text-[#9296A1]">Best Personal Occasion</span>
                  <span className="text-xs font-medium text-[#F1EEE8]">
                    {fragrance.review.bestOccasionForMe || 'Not recorded'}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SECTION 3: PRICES */}
      {activeSection === 'prices' && (
        <div className="animate-atelier-reveal space-y-6">
          <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
              <div>
                <p className={`text-[11px] uppercase tracking-[0.16em] font-semibold ${priceTrust.toneClass}`}>
                  {priceTrust.label}
                </p>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="font-mono text-3xl sm:text-4xl font-semibold text-[#F1EEE8] tabular-nums">
                    {formatInr(fragrance.pricing.sellingPriceInr)}
                  </span>
                  {fragrance.pricing.originalPriceInr &&
                    fragrance.pricing.sellingPriceInr &&
                    fragrance.pricing.originalPriceInr > fragrance.pricing.sellingPriceInr && (
                      <span className="font-mono text-sm text-[#9296A1] line-through tabular-nums">
                        {formatInr(fragrance.pricing.originalPriceInr)}
                      </span>
                    )}
                </div>
                <p className="text-xs text-[#9296A1] mt-1">
                  {fragrance.pricing.retailerName || 'No active seller'} · {fragrance.pricing.bottleSize || fragrance.bottleSize} · {priceTrust.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onRefreshPrice(fragrance);
                  }}
                  disabled={isRefreshingPrice}
                  className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#1B202B] border border-white/[0.09] text-xs font-medium text-[#C89A48] rounded-lg hover:border-[#C89A48]/50 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrice ? 'animate-spin' : ''}`} />
                  <span>{isRefreshingPrice ? 'Checking Indian Stores...' : 'Re-check Live Prices'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onOpenSources();
                  }}
                  className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#10141C] border border-white/[0.09] text-xs font-medium text-[#F1EEE8] rounded-lg hover:border-white/25"
                >
                  <span>All Sources</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#83B9AE]" />
                </button>
              </div>
            </div>

            {sortedQuotes.length > 0 ? (
              <div className="divide-y divide-white/[0.08]">
                {sortedQuotes.map((quote) => {
                  const isBest =
                    quote.stockStatus === 'in_stock' &&
                    quote.retailerId === fragrance.pricing.primarySource &&
                    quote.sellingPriceInr === fragrance.pricing.sellingPriceInr;
                  return (
                    <div
                      key={`${quote.retailerId}-${quote.retailerName}`}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-sm font-medium text-[#F1EEE8] truncate">
                          {quote.retailerName}
                        </span>
                        {isBest && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64A995]">
                            Best Price
                          </span>
                        )}
                        <span className="text-xs text-[#9296A1] tabular-nums">
                          {quote.bottleSize}
                        </span>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <span
                          className={`text-xs font-medium ${
                            quote.stockStatus === 'sold_out'
                              ? 'text-[#D96B70]'
                              : quote.stockStatus === 'in_stock'
                                ? 'text-[#64A995]'
                                : 'text-[#9296A1]'
                          }`}
                        >
                          {getStockLabel(quote.stockStatus)}
                        </span>

                        <span className="font-mono text-sm font-semibold text-[#F1EEE8] tabular-nums w-24 text-right">
                          {quote.sellingPriceInr !== null ? formatInr(quote.sellingPriceInr) : '—'}
                        </span>

                        <span className="font-mono text-[11px] text-[#9296A1] tabular-nums hidden md:inline">
                          {quote.lastChecked}
                        </span>

                        {quote.productUrl ? (
                          <a
                            href={quote.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => triggerHaptic('tap')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#C89A48] hover:underline whitespace-nowrap"
                          >
                            <span>Visit</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-[#9296A1]/60 w-10 text-right">—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[#9296A1] py-4">
                No individual Indian retailer quotes stored yet. Click <strong className="text-[#F1EEE8]">Re-check Live Prices</strong> above to query Belvish, Perfume Palace, Parcos, Scentoria, and other sellers.
              </p>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: MY EXPERIENCE */}
      {activeSection === 'experience' && (
        <div className="animate-atelier-reveal">
          <PersonalReviewEditor
            fragranceId={fragrance.id}
            fragranceName={fragrance.name}
            brand={fragrance.brand}
            review={fragrance.review}
            onSaveReview={onSaveReview}
          />
        </div>
      )}
    </div>
  );
};
