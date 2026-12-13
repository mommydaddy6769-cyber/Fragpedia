/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, Save } from 'lucide-react';
import { PersonalReview, ProjectionLevel } from '../types';
import { createEmptyReview } from '../src/data/initialFragrances';
import { triggerHaptic } from '../src/utils/haptics';

interface PersonalReviewEditorProps {
  fragranceId: string;
  fragranceName: string;
  brand: string;
  review: PersonalReview;
  onSaveReview: (fragranceId: string, updatedReview: PersonalReview) => void;
}

const PROJECTION_OPTIONS: ProjectionLevel[] = ['Weak', 'Moderate', 'Strong', 'Very strong'];

export const PersonalReviewEditor: React.FC<PersonalReviewEditorProps> = ({
  fragranceId,
  fragranceName,
  brand,
  review,
  onSaveReview,
}) => {
  const [draft, setDraft] = useState<PersonalReview>(review);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [confirmClear, setConfirmClear] = useState(false);
  const debounceTimer = useRef<number | null>(null);
  const isFirstMount = useRef(true);

  useEffect(() => {
    setDraft(review);
    isFirstMount.current = true;
    setSaveState('idle');
    setConfirmClear(false);
  }, [fragranceId]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setSaveState('saving');
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
    }
    debounceTimer.current = window.setTimeout(() => {
      onSaveReview(fragranceId, draft);
      setSaveState('saved');
    }, 900);

    return () => {
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
    };
  }, [draft, fragranceId]);

  const handleManualSave = () => {
    triggerHaptic('success');
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
    }
    onSaveReview(fragranceId, draft);
    setSaveState('saved');
  };

  const handleClear = () => {
    triggerHaptic('select');
    const blank = createEmptyReview();
    setDraft(blank);
    onSaveReview(fragranceId, blank);
    setConfirmClear(false);
    setSaveState('saved');
  };

  const updateField = <K extends keyof PersonalReview>(key: K, value: PersonalReview[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateFinalThought = <K extends keyof PersonalReview['finalThoughts']>(
    key: K,
    value: PersonalReview['finalThoughts'][K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      finalThoughts: {
        ...prev.finalThoughts,
        [key]: value,
      },
    }));
  };

  return (
    <section
      aria-label={`Personal Fragrance Journal for ${fragranceName}`}
      className="bg-[#EDF2EE] border border-[#CBD8CE] rounded-xl p-6 sm:p-8 space-y-8 shadow-[0_8px_28px_-14px_rgba(16,27,46,0.1)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#CBD8CE] pb-5">
        <div>
          <p className="text-xs font-medium text-[#4C685D]">Personal Fragrance Journal</p>
          <h2 className="font-serif text-3xl font-semibold text-[#101B2E] mt-1">
            My Experience with {fragranceName}
          </h2>
          <p className="text-xs text-[#435249] mt-1">
            {brand} · Private tasting notes saved automatically to your journal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {saveState === 'saving' && (
            <span className="text-xs text-[#4C685D] font-medium">Saving changes...</span>
          )}
          {saveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-xs text-[#255E61] font-medium">
              <Check className="w-3.5 h-3.5" />
              <span>Saved</span>
            </span>
          )}

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('subtle');
                setConfirmClear(true);
              }}
              className="tactile-press inline-flex items-center gap-1.5 px-3 py-2 bg-[#FAF8F3] border border-[#CBD8CE] text-[#435249] text-xs font-medium rounded-lg hover:text-[#101B2E]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Entry</span>
            </button>
          ) : (
            <div className="animate-atelier-reveal inline-flex items-center gap-2 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg px-2.5 py-1.5">
              <span className="text-xs text-[#101B2E]">Clear fields?</span>
              <button
                type="button"
                onClick={handleClear}
                className="tactile-press text-xs font-semibold text-[#8A2B2B] hover:underline"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  setConfirmClear(false);
                }}
                className="tactile-press text-xs text-[#596475] hover:underline"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleManualSave}
            className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742] shadow-xs"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Journal Entry</span>
          </button>
        </div>
      </div>

      {/* Narrative Impressions (1, 2, 3) */}
      <div className="grid grid-cols-1 gap-6">
        <div className="space-y-2">
          <label htmlFor={`first-spray-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            1. First spray impression
          </label>
          <p className="text-xs text-[#435249]">
            What did you smell immediately? Was it fresh, sweet, spicy, woody, citrusy, or resinous?
          </p>
          <textarea
            id={`first-spray-${fragranceId}`}
            rows={3}
            value={draft.firstSprayImpression}
            onChange={(e) => updateField('firstSprayImpression', e.target.value)}
            placeholder="Describe the opening blast on skin or blotter..."
            className="w-full p-4 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] leading-relaxed focus:outline-none focus:border-[#255E61]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor={`dry-down-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            2. Dry-down experience (30–60 minutes)
          </label>
          <p className="text-xs text-[#435249]">
            How did it evolve after settling on your skin? Did the character shift noticeably?
          </p>
          <textarea
            id={`dry-down-${fragranceId}`}
            rows={3}
            value={draft.dryDownExperience}
            onChange={(e) => updateField('dryDownExperience', e.target.value)}
            placeholder="Note the heart and base transition after 30–60 minutes..."
            className="w-full p-4 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] leading-relaxed focus:outline-none focus:border-[#255E61]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor={`overall-feeling-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            3. Overall feeling &amp; personality
          </label>
          <p className="text-xs text-[#435249]">
            How did this fragrance make you feel? What mood, aesthetic, or atmosphere does it carry?
          </p>
          <textarea
            id={`overall-feeling-${fragranceId}`}
            rows={3}
            value={draft.overallFeeling}
            onChange={(e) => updateField('overallFeeling', e.target.value)}
            placeholder="Capture the emotional tone, confidence, or memory it evokes..."
            className="w-full p-4 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] leading-relaxed focus:outline-none focus:border-[#255E61]"
          />
        </div>
      </div>

      {/* Quantitative & Performance Scales (4, 5, 6, 7) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#CBD8CE]">
        {/* 4. Sweetness */}
        <div className="bg-[#FAF8F3] border border-[#D4DFD6] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-[#101B2E]">4. Sweetness level (1–10)</label>
            <span className="font-mono text-sm font-medium text-[#255E61] tabular-nums">
              {draft.sweetnessLevel !== null ? `${draft.sweetnessLevel} / 10` : 'Unset'}
            </span>
          </div>
          <div className="grid grid-cols-10 gap-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  updateField('sweetnessLevel', draft.sweetnessLevel === num ? null : num);
                }}
                className={`tactile-press py-2 text-xs font-mono rounded ${
                  draft.sweetnessLevel === num
                    ? 'bg-[#101B2E] text-[#FAF8F3]'
                    : 'bg-[#EDF2EE] text-[#3F4A5C] hover:bg-[#DDE7DF]'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Freshness */}
        <div className="bg-[#FAF8F3] border border-[#D4DFD6] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-[#101B2E]">5. Freshness level (1–10)</label>
            <span className="font-mono text-sm font-medium text-[#255E61] tabular-nums">
              {draft.freshnessLevel !== null ? `${draft.freshnessLevel} / 10` : 'Unset'}
            </span>
          </div>
          <div className="grid grid-cols-10 gap-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  updateField('freshnessLevel', draft.freshnessLevel === num ? null : num);
                }}
                className={`tactile-press py-2 text-xs font-mono rounded ${
                  draft.freshnessLevel === num
                    ? 'bg-[#255E61] text-[#FAF8F3]'
                    : 'bg-[#EDF2EE] text-[#3F4A5C] hover:bg-[#DDE7DF]'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        {/* 6. Projection */}
        <div className="bg-[#FAF8F3] border border-[#D4DFD6] rounded-lg p-4 space-y-3">
          <label className="block text-sm font-medium text-[#101B2E]">6. Projection</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PROJECTION_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  updateField('projection', draft.projection === option ? '' : option);
                }}
                className={`tactile-press py-2 px-2 text-xs font-medium rounded-md border whitespace-nowrap ${
                  draft.projection === option
                    ? 'bg-[#101B2E] text-[#FAF8F3] border-[#101B2E]'
                    : 'bg-[#EDF2EE] text-[#3F4A5C] border-transparent hover:border-[#CBD8CE]'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {/* 7. Longevity */}
        <div className="bg-[#FAF8F3] border border-[#D4DFD6] rounded-lg p-4 space-y-2">
          <label htmlFor={`longevity-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            7. Longevity (observed duration)
          </label>
          <input
            id={`longevity-${fragranceId}`}
            type="text"
            value={draft.longevity}
            onChange={(e) => updateField('longevity', e.target.value)}
            placeholder="e.g. 7 hours on skin, 12+ hours on shirt"
            className="w-full px-3.5 py-2.5 bg-[#EDF2EE]/50 border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
          />
        </div>
      </div>

      {/* Context Fields (8, 9) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label htmlFor={`best-occasion-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            8. Best occasion according to me
          </label>
          <input
            id={`best-occasion-${fragranceId}`}
            type="text"
            value={draft.bestOccasionForMe}
            onChange={(e) => updateField('bestOccasionForMe', e.target.value)}
            placeholder="e.g. Evening dinner, office AC, weekend coffee..."
            className="w-full px-4 py-3 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor={`best-weather-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            9. Weather in which I personally enjoyed it most
          </label>
          <input
            id={`best-weather-${fragranceId}`}
            type="text"
            value={draft.bestWeatherForMe}
            onChange={(e) => updateField('bestWeatherForMe', e.target.value)}
            placeholder="e.g. Cool monsoon breeze, 18°C winter night, humid afternoon..."
            className="w-full px-4 py-3 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
          />
        </div>
      </div>

      {/* 10. Final Thoughts */}
      <div className="space-y-4 pt-4 border-t border-[#CBD8CE]">
        <h3 className="font-serif text-2xl font-semibold text-[#101B2E]">10. Final thoughts</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor={`liked-${fragranceId}`} className="block text-xs font-medium text-[#101B2E]">
              What I liked
            </label>
            <textarea
              id={`liked-${fragranceId}`}
              rows={3}
              value={draft.finalThoughts.liked}
              onChange={(e) => updateFinalThought('liked', e.target.value)}
              placeholder="Standout accords, bottle quality, value, or compliment factor..."
              className="w-full p-3.5 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor={`disliked-${fragranceId}`} className="block text-xs font-medium text-[#101B2E]">
              What I disliked
            </label>
            <textarea
              id={`disliked-${fragranceId}`}
              rows={3}
              value={draft.finalThoughts.disliked}
              onChange={(e) => updateFinalThought('disliked', e.target.value)}
              placeholder="Any sharp synthetic edge, excessive sweetness, or weak projection..."
              className="w-full p-3.5 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor={`purchase-${fragranceId}`} className="block text-xs font-medium text-[#101B2E]">
              Would I purchase it?
            </label>
            <select
              id={`purchase-${fragranceId}`}
              value={draft.finalThoughts.wouldPurchase}
              onChange={(e) => updateFinalThought('wouldPurchase', e.target.value as any)}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] focus:outline-none focus:border-[#255E61]"
            >
              <option value="">Select decision...</option>
              <option value="Yes">Yes — full bottle worthy</option>
              <option value="Decant First">Decant First</option>
              <option value="Undecided">Undecided</option>
              <option value="No">No — pass</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor={`recommend-${fragranceId}`} className="block text-xs font-medium text-[#101B2E]">
              Would I recommend it?
            </label>
            <select
              id={`recommend-${fragranceId}`}
              value={draft.finalThoughts.wouldRecommend}
              onChange={(e) => updateFinalThought('wouldRecommend', e.target.value as any)}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] focus:outline-none focus:border-[#255E61]"
            >
              <option value="">Select recommendation...</option>
              <option value="Yes">Yes — broadly recommend</option>
              <option value="Situational">Situational — only for specific taste/weather</option>
              <option value="Undecided">Undecided</option>
              <option value="No">No</option>
            </select>
          </div>
        </div>
      </div>

      {/* 11. Rating, 12. Review Date & Additional Personal Notes */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-4 border-t border-[#CBD8CE]">
        <div className="md:col-span-4 space-y-2">
          <label htmlFor={`rating-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            11. My personal rating (0–10)
          </label>
          <div className="flex items-center gap-3">
            <input
              id={`rating-${fragranceId}`}
              type="number"
              min={0}
              max={10}
              step={0.5}
              value={draft.personalRating === null ? '' : draft.personalRating}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  updateField('personalRating', null);
                } else {
                  const num = Math.max(0, Math.min(10, Number(raw)));
                  updateField('personalRating', Number.isFinite(num) ? num : null);
                }
              }}
              placeholder="e.g. 8.5"
              className="w-full px-4 py-2.5 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg font-mono text-base text-[#101B2E] tabular-nums focus:outline-none focus:border-[#255E61]"
            />
            <span className="font-mono text-sm text-[#435249] shrink-0">/ 10</span>
          </div>
        </div>

        <div className="md:col-span-4 space-y-2">
          <label htmlFor={`review-date-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            12. Date of review
          </label>
          <input
            id={`review-date-${fragranceId}`}
            type="date"
            value={draft.reviewDate}
            onChange={(e) => updateField('reviewDate', e.target.value)}
            className="w-full px-4 py-2.5 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg font-mono text-sm text-[#101B2E] focus:outline-none focus:border-[#255E61]"
          />
        </div>

        <div className="md:col-span-4 space-y-2">
          <label htmlFor={`personal-notes-${fragranceId}`} className="block text-sm font-medium text-[#101B2E]">
            Additional personal notes
          </label>
          <input
            id={`personal-notes-${fragranceId}`}
            type="text"
            value={draft.personalNotes}
            onChange={(e) => updateField('personalNotes', e.target.value)}
            placeholder="Batch code, maceration changes, layering ideas..."
            className="w-full px-4 py-2.5 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg text-sm text-[#101B2E] placeholder-[#7B8494] focus:outline-none focus:border-[#255E61]"
          />
        </div>
      </div>
    </section>
  );
};
