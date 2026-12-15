/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Check, Droplets, Heart, Scale, Star } from 'lucide-react';
import { CollectionStatus, FragranceEntry } from '../types';
import {
  formatInr,
  getCollectionStatusLabel,
  getOlfactoryTheme,
  getPriceTrustMeta,
  getStatusAccentText,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';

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

  useEffect(() => {
    setImgError(false);
  }, [fragrance.imageUrl, fragrance.id]);

  const theme = getOlfactoryTheme(fragrance);
  const statusAccent = getStatusAccentText(fragrance.collectionStatus);
  const priceTrust = getPriceTrustMeta(fragrance.pricing);

  return (
    <article
      className={`group atelier-card-surface border rounded-xl overflow-hidden flex flex-col transition-all duration-150 ease-out hover:-translate-y-0.5 ${
        isSelectedForCompare ? 'border-[#C89A48]/70 ring-1 ring-[#C89A48]/30' : 'border-white/[0.09]'
      }`}
    >
      {/* Standardized 4:5 Bottle Stage */}
      <div className="relative aspect-[4/5] w-full studio-bottle-stage overflow-hidden border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onSelect(fragrance);
          }}
          aria-label={`Open ${fragrance.brand} ${fragrance.name}`}
          className="w-full h-full flex items-center justify-center focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C89A48]"
        >
          {fragrance.imageUrl && !imgError ? (
            <BottleImage
              src={fragrance.imageUrl}
              alt={`${fragrance.brand} ${fragrance.name} bottle`}
              paddingClassName="p-5"
              onError={() => setImgError(true)}
              className="transition-transform duration-200 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#10141C]">
              <Droplets className="w-7 h-7 mb-2.5 text-[#C89A48]/80" />
              <span className="font-serif text-lg font-medium text-[#F1EEE8] leading-snug">
                {fragrance.name}
              </span>
              <span className="text-xs text-[#9296A1] mt-1">{fragrance.brand}</span>
            </div>
          )}
        </button>

        {/* Ownership Indicator (top-left) */}
        <div className="absolute top-3 left-3">
          <select
            aria-label={`Ownership status for ${fragrance.name}`}
            value={fragrance.collectionStatus}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              e.stopPropagation();
              triggerHaptic('subtle');
              onChangeStatus(fragrance.id, e.target.value as CollectionStatus);
            }}
            className={`px-2.5 py-1 rounded-md bg-[#0B0D12]/80 backdrop-blur-sm border border-white/10 text-[11px] font-medium focus:outline-none focus:border-[#C89A48] cursor-pointer ${statusAccent}`}
          >
            <option value="owned">Owned</option>
            <option value="wishlist">Wishlist</option>
            <option value="tested">Tested</option>
            <option value="sampled">Sampled</option>
          </select>
        </div>

        {/* Compact Compare & Favorite Controls (top-right) */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('select');
              onToggleCompare(fragrance.id);
            }}
            aria-label={isSelectedForCompare ? 'Remove from comparison' : 'Select for comparison'}
            aria-pressed={isSelectedForCompare}
            title={isSelectedForCompare ? 'Selected for comparison' : 'Compare fragrance'}
            className={`tactile-press w-8 h-8 rounded-lg border flex items-center justify-center backdrop-blur-sm ${
              isSelectedForCompare
                ? 'bg-[#C89A48] text-[#0B0D12] border-[#C89A48]'
                : 'bg-[#0B0D12]/75 text-[#F1EEE8]/85 border-white/10 hover:text-[#C89A48] hover:border-[#C89A48]/60'
            }`}
          >
            {isSelectedForCompare ? <Check className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('select');
              onToggleFavorite(fragrance.id);
            }}
            aria-label={fragrance.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            aria-pressed={fragrance.isFavorite}
            title={fragrance.isFavorite ? 'Favorited' : 'Favorite'}
            className={`tactile-press w-8 h-8 rounded-lg border flex items-center justify-center backdrop-blur-sm ${
              fragrance.isFavorite
                ? 'bg-[#D96B70] text-[#0B0D12] border-[#D96B70]'
                : 'bg-[#0B0D12]/75 text-[#F1EEE8]/85 border-white/10 hover:text-[#D96B70] hover:border-[#D96B70]/60'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${fragrance.isFavorite ? 'fill-[#0B0D12]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Scannable Card Body */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('tap');
          onSelect(fragrance);
        }}
        className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C89A48]"
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#C89A48] truncate">{fragrance.brand}</span>
            <span className="text-[11px] text-[#9296A1] tabular-nums shrink-0">
              {fragrance.bottleSize}
            </span>
          </div>

          <h3 className="font-serif text-[1.26rem] font-semibold text-[#F1EEE8] leading-snug line-clamp-2 group-hover:text-[#C89A48] transition-colors">
            {fragrance.name}
          </h3>

          <p className="text-xs text-[#9296A1] truncate">
            {fragrance.category || theme.label}
          </p>
        </div>

        {/* Price & Personal Rating Footer */}
        <div className="pt-3 border-t border-white/[0.08] flex items-end justify-between gap-3 w-full">
          <div className="min-w-0">
            <p className="font-mono text-sm font-medium text-[#F1EEE8] tabular-nums truncate">
              {fragrance.pricing.sellingPriceInr !== null && fragrance.pricing.sellingPriceInr > 0
                ? formatInr(fragrance.pricing.sellingPriceInr)
                : 'Price unavailable'}
            </p>
            <p className={`text-[11px] truncate mt-0.5 ${priceTrust.toneClass}`}>
              {fragrance.pricing.sellingPriceInr !== null && fragrance.pricing.sellingPriceInr > 0
                ? `${fragrance.pricing.retailerName} · ${
                    priceTrust.kind === 'live_verified'
                      ? 'Verified'
                      : priceTrust.kind === 'sold_out'
                        ? 'Sold Out'
                        : fragrance.pricing.stockStatus === 'unavailable'
                          ? 'Unconfirmed'
                          : 'Checked'
                  }`
                : getCollectionStatusLabel(fragrance.collectionStatus)}
            </p>
          </div>

          <div className="text-right shrink-0">
            {fragrance.review.personalRating !== null ? (
              <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#C89A48] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#C89A48] text-[#C89A48]" />
                <span>{fragrance.review.personalRating.toFixed(1)}</span>
              </span>
            ) : (
              <span className="text-[11px] text-[#9296A1]">Unrated</span>
            )}
          </div>
        </div>
      </button>
    </article>
  );
};
