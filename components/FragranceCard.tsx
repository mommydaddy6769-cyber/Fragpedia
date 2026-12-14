/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Check, Droplets, Heart, Scale, Star } from 'lucide-react';
import { CollectionStatus, FragranceEntry } from '../types';
import {
  formatInr,
  getBestSeasonsList,
  getCollectionStatusLabel,
  getOlfactoryTheme,
  getSoldOutRetailers,
  getStatusAccentText,
  getStockLabel,
  isFragranceReviewed,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';

interface FragranceCardProps {
  fragrance: FragranceEntry;
  onSelect: (fragrance: FragranceEntry) => void;
  onToggleFavorite: (id: string) => void;
  onChangeStatus: (id: string, status: CollectionStatus) => void;
  isSelectedForCompare: boolean;
  onToggleCompare: (id: string) => void;
  index?: number;
}

export const FragranceCard: React.FC<FragranceCardProps> = ({
  fragrance,
  onSelect,
  onToggleFavorite,
  onChangeStatus,
  isSelectedForCompare,
  onToggleCompare,
}) => {
  const [imgError, setImgError] = useState(false);
  const reviewed = isFragranceReviewed(fragrance.review);
  const bestSeasons = getBestSeasonsList(fragrance);
  const soldOutRetailers = getSoldOutRetailers(fragrance);
  const theme = getOlfactoryTheme(fragrance);
  const statusAccent = getStatusAccentText(fragrance.collectionStatus);

  return (
    <article
      className="group atelier-card-surface border border-[#E4D8C7] rounded-xl overflow-hidden flex flex-col transition-all duration-150 ease-out hover:-translate-y-0.5 hover:border-[#B5A088]"
    >
      {/* Bottle Studio Showcase */}
      <div
        onClick={() => {
          triggerHaptic('tap');
          onSelect(fragrance);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerHaptic('tap');
            onSelect(fragrance);
          }
        }}
        className="relative aspect-square w-full studio-bottle-stage overflow-hidden cursor-pointer border-b border-[#E4D8C7] flex items-center justify-center"
      >
        {fragrance.imageUrl && !imgError ? (
          <img
            src={fragrance.imageUrl}
            alt={`${fragrance.brand} ${fragrance.name} bottle`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain p-3 mix-blend-multiply drop-shadow-[0_14px_22px_rgba(20,18,16,0.14)] transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F3ECE1] to-[#E4D8C7]">
            <Droplets className="w-8 h-8 mb-2 opacity-80" style={{ color: theme.barHex }} />
            <span className="font-serif text-lg text-[#141210]">{fragrance.name}</span>
            <span className="text-xs text-[#6B5F52] mt-1">{fragrance.brand}</span>
          </div>
        )}

        <div className="absolute top-3 right-3 flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('select');
              onToggleCompare(fragrance.id);
            }}
            aria-label={isSelectedForCompare ? 'Remove from comparison' : 'Select for comparison'}
            title={isSelectedForCompare ? 'Selected for comparison' : 'Compare fragrance'}
            className={`tactile-press h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 ${
              isSelectedForCompare
                ? 'bg-[#0C0B0A] text-[#E5A93C] border-[#0C0B0A]'
                : 'bg-[#FAF7F2] text-[#141210] border-[#D4C3AD] hover:border-[#141210]'
            }`}
          >
            {isSelectedForCompare ? <Check className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
            <span>{isSelectedForCompare ? 'Compared' : 'Compare'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('select');
              onToggleFavorite(fragrance.id);
            }}
            aria-label={fragrance.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
            className={`tactile-press w-9 h-9 rounded-lg border flex items-center justify-center ${
              fragrance.isFavorite
                ? 'bg-[#9F1239] text-[#FAF7F2] border-[#9F1239]'
                : 'bg-[#FAF7F2] text-[#6B5F52] border-[#D4C3AD] hover:text-[#9F1239]'
            }`}
          >
            <Heart className={`w-4 h-4 ${fragrance.isFavorite ? 'fill-[#FAF7F2]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Card Content */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {/* Unboxed Color-Coded Metadata Line */}
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] text-[#6B5F52]">
            <span className={`font-semibold uppercase tracking-[0.06em] ${theme.accentText}`}>
              {fragrance.brand}
            </span>
            <span aria-hidden="true">·</span>
            <span>{theme.label}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{fragrance.bottleSize}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onSelect(fragrance);
            }}
            className="text-left w-full focus-visible:outline-2 focus-visible:outline-[#B45309] rounded"
          >
            <h3 className="font-serif text-2xl font-semibold text-[#141210] leading-snug group-hover:text-[#B45309] transition-colors">
              {fragrance.name}
            </h3>
          </button>

          <p className="text-xs text-[#5A5046] leading-relaxed line-clamp-2">
            {fragrance.notes.top.slice(0, 3).join(', ')}
            {fragrance.notes.heart.length > 0 ? ` · ${fragrance.notes.heart.slice(0, 2).join(', ')}` : ''}
            {fragrance.notes.base.length > 0 ? ` · ${fragrance.notes.base.slice(0, 2).join(', ')}` : ''}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E4D8C7] space-y-3">
          {/* Season & Status row */}
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[#5A5046] truncate">
              Best: <strong className="font-medium text-[#141210]">{bestSeasons.join(', ') || 'Unrated'}</strong>
            </span>

            <select
              aria-label={`Collection status for ${fragrance.name}`}
              value={fragrance.collectionStatus}
              onChange={(e) => {
                triggerHaptic('subtle');
                onChangeStatus(fragrance.id, e.target.value as CollectionStatus);
              }}
              className={`bg-[#FAF7F2] border border-[#D4C3AD] rounded-md px-2 py-1 text-xs font-semibold focus:outline-none focus:border-[#B45309] ${statusAccent}`}
            >
              <option value="owned">Owned</option>
              <option value="tested">Tested</option>
              <option value="sampled">Sampled</option>
              <option value="wishlist">Wishlist</option>
            </select>
          </div>

          {/* Indian Price & Personal Rating */}
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#6B5F52]">
                <span className={fragrance.pricing.stockStatus === 'in_stock' ? 'text-[#0F766E] font-medium' : ''}>
                  {fragrance.pricing.stockStatus === 'in_stock' ? 'Best · ' : ''}
                  {fragrance.pricing.retailerName || 'Indian Retail'}
                </span>
                {' · '}
                <span
                  className={
                    fragrance.pricing.stockStatus === 'in_stock'
                      ? 'text-[#0F766E] font-medium'
                      : fragrance.pricing.stockStatus === 'sold_out'
                        ? 'text-[#9F1239] font-medium'
                        : ''
                  }
                >
                  {getStockLabel(fragrance.pricing.stockStatus)}
                </span>
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-mono text-base font-medium text-[#141210] tabular-nums">
                  {formatInr(fragrance.pricing.sellingPriceInr)}
                </span>
                {fragrance.pricing.originalPriceInr &&
                  fragrance.pricing.sellingPriceInr &&
                  fragrance.pricing.originalPriceInr > fragrance.pricing.sellingPriceInr && (
                    <span className="font-mono text-xs text-[#8D8174] line-through tabular-nums">
                      {formatInr(fragrance.pricing.originalPriceInr)}
                    </span>
                  )}
              </div>
              {soldOutRetailers.length > 0 && (
                <p className="text-[11px] text-[#9F1239] mt-0.5">
                  Sold out: {soldOutRetailers.join(', ')}
                </p>
              )}
            </div>

            <div className="text-right">
              <p className="text-[11px] text-[#6B5F52]">My Rating</p>
              <p className="font-mono text-sm font-medium text-[#141210] tabular-nums inline-flex items-center gap-1">
                {fragrance.review.personalRating !== null ? (
                  <>
                    <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                    <span>{fragrance.review.personalRating.toFixed(1)} / 10</span>
                  </>
                ) : (
                  <span className="text-[#8D8174] font-sans text-xs">
                    {reviewed ? 'Drafted' : `${getCollectionStatusLabel(fragrance.collectionStatus)} · Unrated`}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onSelect(fragrance);
            }}
            className="tactile-press w-full py-2.5 px-4 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#0C0B0A] hover:text-[#FAF7F2] hover:border-[#0C0B0A]"
          >
            Open Notes &amp; Personal Journal
          </button>
        </div>
      </div>
    </article>
  );
};
