/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { FragranceEntry, PersonalReview } from '../types';
import { isFragranceReviewed } from '../src/utils/fragranceHelpers';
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
    <div className="animate-atelier-reveal max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2D9C8] pb-6">
        <div>
          <p className="text-xs font-medium text-[#4C685D]">Personal Fragrance Diary</p>
          <h1 className="font-serif text-4xl font-semibold text-[#101B2E] mt-1">
            My Fragrance Journal
          </h1>
          <p className="text-sm text-[#4F5A6B] mt-1">
            Document first impressions, dry-down shifts, sweetness, projection, and personal verdicts in a calm, distraction-free ledger.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center p-1 bg-[#EAE2D3] rounded-lg">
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
                    ? 'bg-[#FAF8F3] text-[#101B2E] shadow-xs'
                    : 'text-[#4F5A6B] hover:text-[#101B2E]'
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

          return (
            <div
              key={f.id}
              className="atelier-card-surface border border-[#D8CEBC] rounded-xl overflow-hidden transition-shadow duration-300"
            >
              <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-lg overflow-hidden studio-bottle-stage border border-[#D8CEBC] shrink-0 flex items-center justify-center">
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
                    <div className="flex items-center gap-2 text-xs text-[#596475]">
                      <span className="font-medium text-[#255E61]">{f.brand}</span>
                      <span aria-hidden="true">·</span>
                      <span>{f.concentration}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {reviewed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#4C685D]" />
                            <span className="text-[#4C685D] font-medium">Entry Logged</span>
                          </>
                        ) : (
                          <>
                            <BookOpen className="w-3.5 h-3.5 text-[#7B8494]" />
                            <span>Awaiting Review</span>
                          </>
                        )}
                      </span>
                    </div>

                    <h2 className="font-serif text-2xl font-semibold text-[#101B2E] mt-0.5">
                      {f.name}
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm font-medium text-[#101B2E] tabular-nums mr-2">
                    {f.review.personalRating !== null ? `${f.review.personalRating.toFixed(1)} / 10` : 'Unrated'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onSelectFragrance(f);
                    }}
                    className="tactile-press px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#EDE6DA] whitespace-nowrap"
                  >
                    Full Dossier
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      setExpandedId(isOpen ? '' : f.id);
                    }}
                    className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742] whitespace-nowrap"
                  >
                    <span>{isOpen ? 'Collapse Entry' : reviewed ? 'Edit Review' : 'Write Review'}</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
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
          <div className="bg-[#F4EFE6] border border-[#E2D9C8] rounded-xl p-10 text-center text-sm text-[#596475]">
            No journal entries match the selected filter.
          </div>
        )}
      </div>
    </div>
  );
};
