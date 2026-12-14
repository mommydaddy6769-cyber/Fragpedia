/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { FragranceEntry, PersonalReview } from '../types';
import { getOlfactoryTheme, isFragranceReviewed } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { PersonalReviewEditor } from './PersonalReviewEditor';

interface JournalViewProps {
  fragrances: FragranceEntry[];
  onSaveReview: (fragranceId: string, review: PersonalReview) => void;
  onSelectFragrance: (f: FragranceEntry) => void;
}

export const JournalView: React.FC<JournalViewProps> = ({
  fragrances,
  onSaveReview,
  onSelectFragrance,
}) => {
  const [filter, setFilter] = useState<'all' | 'reviewed' | 'unreviewed'>('all');
  const [expandedId, setExpandedId] = useState<string>(fragrances[0]?.id || '');

  const visibleFragrances = fragrances.filter((f) => {
    const reviewed = isFragranceReviewed(f.review);
    if (filter === 'reviewed') return reviewed;
    if (filter === 'unreviewed') return !reviewed;
    return true;
  });

  const reviewedCount = fragrances.filter((f) => isFragranceReviewed(f.review)).length;

  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4D8C7] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#9F1239]">Personal Fragrance Diary</p>
          <h1 className="font-serif text-4xl font-semibold text-[#141210] mt-1">
            My Fragrance Journal
          </h1>
          <p className="text-sm text-[#5A5046] mt-1">
            Document first impressions, dry-down shifts, sweetness, projection, and personal verdicts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center p-1 bg-[#EAE0D0] rounded-lg">
            {(
              [
                { id: 'all', label: `All (${fragrances.length})` },
                { id: 'reviewed', label: `Reviewed (${reviewedCount})` },
                { id: 'unreviewed', label: `Unreviewed (${fragrances.length - reviewedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  setFilter(tab.id);
                }}
                className={`tactile-press px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-[#FDFBF8] text-[#141210] shadow-xs'
                    : 'text-[#5A5046] hover:text-[#141210]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {visibleFragrances.map((f) => {
          const isOpen = expandedId === f.id;
          const reviewed = isFragranceReviewed(f.review);
          const theme = getOlfactoryTheme(f);

          return (
            <div
              key={f.id}
              className="atelier-card-surface border border-[#D4C3AD] rounded-xl overflow-hidden transition-shadow duration-150"
            >
              <div className="h-[3px] w-full" style={{ backgroundColor: theme.barHex }} />
              <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-lg overflow-hidden studio-bottle-stage border border-[#E4D8C7] shrink-0 flex items-center justify-center">
                    {f.imageUrl && (
                      <img
                        src={f.imageUrl}
                        alt={f.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain p-1 mix-blend-multiply"
                      />
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5F52]">
                      <span className={`font-semibold ${theme.accentText}`}>{f.brand}</span>
                      <span aria-hidden="true">·</span>
                      <span>{f.concentration}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {reviewed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E]" />
                            <span className="text-[#0F766E] font-medium">Entry Logged</span>
                          </>
                        ) : (
                          <>
                            <BookOpen className="w-3.5 h-3.5 text-[#8D8174]" />
                            <span>Awaiting Review</span>
                          </>
                        )}
                      </span>
                    </div>

                    <h2 className="font-serif text-2xl font-semibold text-[#141210] mt-0.5">
                      {f.name}
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm font-semibold text-[#B45309] tabular-nums mr-2">
                    {f.review.personalRating !== null ? `${f.review.personalRating.toFixed(1)} / 10` : 'Unrated'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onSelectFragrance(f);
                    }}
                    className="tactile-press px-3.5 py-2 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#F3ECE1] whitespace-nowrap"
                  >
                    Full Dossier
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      setExpandedId(isOpen ? '' : f.id);
                    }}
                    className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1E1A17] whitespace-nowrap"
                  >
                    <span>{isOpen ? 'Collapse Entry' : reviewed ? 'Edit Review' : 'Write Review'}</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-[#E5A93C]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#E5A93C]" />}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="animate-atelier-reveal px-5 pb-6 sm:px-6">
                  <PersonalReviewEditor
                    fragranceId={f.id}
                    fragranceName={f.name}
                    brand={f.brand}
                    review={f.review}
                    onSaveReview={onSaveReview}
                  />
                </div>
              )}
            </div>
          );
        })}

        {visibleFragrances.length === 0 && (
          <div className="bg-[#F3ECE1] border border-[#E4D8C7] rounded-xl p-10 text-center text-sm text-[#5A5046]">
            No journal entries match the selected filter.
          </div>
        )}
      </div>
    </div>
  );
};
