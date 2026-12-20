/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Star } from 'lucide-react';
import { FragranceEntry, PersonalReview } from '../types';
import { getJournalCompletion, isFragranceReviewed } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';
import { PersonalReviewEditor } from './PersonalReviewEditor';

interface JournalViewProps {
  fragrances: FragranceEntry[];
  onSaveReview: (fragranceId: string, review: PersonalReview) => void;
  onSelectFragrance: (f: FragranceEntry) => void;
  onAddFragrance?: () => void;
}

export const JournalView: React.FC<JournalViewProps> = ({
  fragrances,
  onSaveReview,
  onSelectFragrance,
  onAddFragrance,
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.09] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-gold-500">
            Personal Fragrance Diary
          </p>
          <h1 className="font-serif text-4xl font-semibold text-ivory-100 mt-1">
            My Fragrance Journal
          </h1>
          <p className="text-sm text-ash-400 mt-1">
            Record first spray impressions, dry-down evolution, sweetness &amp; freshness profiles, and personal verdicts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex flex-wrap items-center p-1 bg-obsidian-850 border border-white/[0.09] rounded-lg">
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
                    ? 'bg-gold-500 text-obsidian-950 font-semibold'
                    : 'text-ash-400 hover:text-ivory-100'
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
          const completion = getJournalCompletion(f.review);

          return (
            <div
              key={f.id}
              className="bg-obsidian-850 border border-white/[0.09] rounded-xl overflow-hidden transition-colors"
            >
              <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-16 h-20 rounded-lg overflow-hidden studio-bottle-stage border border-white/[0.09] shrink-0 flex items-center justify-center">
                    {f.imageUrl ? (
                      <BottleImage
                        src={f.imageUrl}
                        alt={f.name}
                        paddingClassName="p-1.5"
                      />
                    ) : (
                      <BookOpen className="w-5 h-5 text-gold-500/70" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ash-400">
                      <span className="font-semibold uppercase tracking-[0.1em] text-gold-500">
                        {f.brand}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {reviewed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-success-500" />
                            <span className="text-success-500 font-medium">
                              {completion.completedCount}/4 Stages
                            </span>
                          </>
                        ) : (
                          <>
                            <BookOpen className="w-3.5 h-3.5 text-ash-400" />
                            <span>Awaiting Review</span>
                          </>
                        )}
                      </span>
                      {f.review.reviewDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] tabular-nums">{f.review.reviewDate}</span>
                        </>
                      )}
                    </div>

                    <h2 className="font-serif text-2xl font-semibold text-ivory-100 truncate">
                      {f.name}
                    </h2>

                    {/* Stage Progress Strip */}
                    <div className="flex items-center gap-1.5 pt-0.5 max-w-[180px]" aria-label={`Journal completion ${completion.percent}%`}>
                      {[
                        completion.stage1Done,
                        completion.stage2Done,
                        completion.stage3Done,
                        completion.stage4Done,
                      ].map((done, i) => (
                        <span
                          key={i}
                          className={`h-1 flex-1 rounded-full ${
                            done ? 'bg-success-500' : 'bg-obsidian-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="mr-1">
                    {f.review.personalRating !== null ? (
                      <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-gold-500 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-gold-500 text-gold-500" />
                        <span>{f.review.personalRating.toFixed(1)} / 10</span>
                      </span>
                    ) : (
                      <span className="text-xs text-ash-400">Unrated</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onSelectFragrance(f);
                    }}
                    className="tactile-press px-3.5 py-2 bg-obsidian-900 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50 whitespace-nowrap"
                  >
                    Open Dossier
                  </button>

                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      triggerHaptic('tap');
                      setExpandedId(isOpen ? '' : f.id);
                    }}
                    className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B] whitespace-nowrap"
                  >
                    <span>{isOpen ? 'Collapse' : reviewed ? 'Edit Review' : 'Write Review'}</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="animate-atelier-reveal px-5 pb-6 sm:px-7 border-t border-white/[0.08] pt-6 bg-obsidian-900/45">
                  <PersonalReviewEditor
                    embedded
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
          <div className="bg-obsidian-850 border border-white/[0.09] rounded-xl p-10 text-center space-y-3 text-sm text-ash-400">
            {fragrances.length === 0 ? (
              <>
                <p className="font-serif text-xl text-ivory-100">Your journal is empty</p>
                <p>Add your first bottle to start recording wear impressions, longevity, and personal ratings.</p>
                {onAddFragrance && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onAddFragrance();
                    }}
                    className="tactile-press inline-flex items-center px-4 py-2 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B]"
                  >
                    Add Your First Fragrance
                  </button>
                )}
              </>
            ) : (
              <p>No journal entries match the selected filter.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
