/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Check, Droplets, Heart, Scale, Sparkles } from 'lucide-react';
import { CollectionStatus, FragranceEntry } from '../types';
import {
  formatInr,
  getBestSeasonsList,
  getCollectionStatusLabel,
  getSoldOutRetailers,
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
  index = 0,
}) => {
  const [imgError, setImgError] = useState(false);
  const reviewed = isFragranceReviewed(fragrance.review);
  const bestSeasons = getBestSeasonsList(fragrance);
  const soldOutRetailers = getSoldOutRetailers(fragrance);

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}
      className="group animate-atelier-card atelier-card-surface border border-[#E2D9C8] rounded-xl overflow-hidden flex flex-col transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#D2BA86]/80"
    >
      {/* Bottle Studio Showcase (Square 1:1 uncropped against warm studio backdrop) */}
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
        className="relative aspect-square w-full studio-bottle-stage overflow-hidden cursor-pointer border-b border-[#E2D9C8] flex items-center justify-center"
      >
        {fragrance.imageUrl && !imgError ? (
          <img
            src={fragrance.imageUrl}
            alt={`${fragrance.brand} ${fragrance.name} bottle`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain p-2.5 mix-blend-multiply drop-shadow-[0_14px_22px_rgba(16,27,46,0.14)] transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#EDE6DA] to-[#DFD5C3]">
            <Droplets className="w-8 h-8 text-[#255E61] mb-2 opacity-75" />
            <span className="font-serif text-lg text-[#101B2E]">{fragrance.name}</span>
            <span className="text-xs text-[#596475] mt-1">{fragrance.brand}</span>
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
            className={`tactile-press h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-md shadow-xs ${
              isSelectedForCompare
                ? 'bg-[#101B2E] text-[#FAF8F3] border-[#101B2E]'
                : 'bg-[#FAF8F3]/90 text-[#101B2E] border-[#D8CEBC] hover:bg-[#FAF8F3]'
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
            className={`tactile-press w-9 h-9 rounded-lg border flex items-center justify-center backdrop-blur-md shadow-xs ${
              fragrance.isFavorite
                ? 'bg-[#101B2E] text-[#E6D8B8] border-[#101B2E]'
                : 'bg-[#FAF8F3]/90 text-[#4F5A6B] border-[#D8CEBC] hover:text-[#101B2E]'
            }`}
          >
            <Heart className={`w-4 h-4 transition-transform duration-200 ${fragrance.isFavorite ? 'fill-[#E6D8B8] scale-110' : ''}`} />
          </button>
        </div>
      </div>

      {/* Card Content */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          {/* Quiet unboxed metadata line */}
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] tracking-[0.06em] text-[#596475]">
            <span className="font-semibold uppercase text-[#235A56]">{fragrance.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{fragrance.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{fragrance.bottleSize}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onSelect(fragrance);
            }}
            className="text-left w-full focus-visible:outline-2 focus-visible:outline-[#235A56] rounded"
          >
            <h3 className="font-serif text-2xl font-semibold text-[#0E1726] leading-snug group-hover:text-[#235A56] transition-colors">
              {fragrance.name}
            </h3>
          </button>

          <p className="text-xs text-[#4F5A6B] leading-relaxed line-clamp-2">
            {fragrance.notes.top.slice(0, 3).join(', ')}
            {fragrance.notes.heart.length > 0 ? ` · ${fragrance.notes.heart.slice(0, 2).join(', ')}` : ''}
            {fragrance.notes.base.length > 0 ? ` · ${fragrance.notes.base.slice(0, 2).join(', ')}` : ''}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E2D9C8] space-y-3">
          {/* Season & Status row */}
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[#4F5A6B] truncate">
              Best: <strong className="font-medium text-[#101B2E]">{bestSeasons.join(', ') || 'Unrated'}</strong>
            </span>

            <select
              aria-label={`Collection status for ${fragrance.name}`}
              value={fragrance.collectionStatus}
              onChange={(e) => {
                triggerHaptic('subtle');
                onChangeStatus(fragrance.id, e.target.value as CollectionStatus);
              }}
              className="bg-[#FAF8F3] border border-[#D8CEBC] rounded-md px-2 py-1 text-xs font-medium text-[#101B2E] focus:outline-none focus:border-[#255E61]"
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
              <p className="text-[11px] text-[#596475]">
                {fragrance.pricing.stockStatus === 'in_stock' ? 'Best · ' : ''}
                {fragrance.pricing.retailerName || 'Indian Retail'} · {getStockLabel(fragrance.pricing.stockStatus)}
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-mono text-base font-medium text-[#101B2E] tabular-nums">
                  {formatInr(fragrance.pricing.sellingPriceInr)}
                </span>
                {fragrance.pricing.originalPriceInr &&
                  fragrance.pricing.sellingPriceInr &&
                  fragrance.pricing.originalPriceInr > fragrance.pricing.sellingPriceInr && (
                    <span className="font-mono text-xs text-[#7B8494] line-through tabular-nums">
                      {formatInr(fragrance.pricing.originalPriceInr)}
                    </span>
                  )}
              </div>
              {soldOutRetailers.length > 0 && (
                <p className="text-[11px] text-[#8A2B2B] mt-0.5">
                  Sold out: {soldOutRetailers.join(', ')}
                </p>
              )}
            </div>

            <div className="text-right">
              <p className="text-[11px] text-[#596475]">My Rating</p>
              <p className="font-mono text-sm font-medium text-[#101B2E] tabular-nums inline-flex items-center gap-1">
                {fragrance.review.personalRating !== null ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#C5A76A]" />
                    <span>{fragrance.review.personalRating.toFixed(1)} / 10</span>
                  </>
                ) : (
                  <span className="text-[#7B8494] font-sans text-xs">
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
            className="tactile-press w-full py-2.5 px-4 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#101B2E] hover:text-[#FAF8F3] hover:border-[#101B2E]"
          >
            Open Notes &amp; Personal Journal
          </button>
        </div>
      </div>
    </article>
  );
};
