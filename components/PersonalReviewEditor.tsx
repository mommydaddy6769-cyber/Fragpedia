/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { PersonalReview, ProjectionLevel } from '../types';
import { createEmptyReview } from '../src/data/initialFragrances';
import { getJournalCompletion } from '../src/utils/fragranceHelpers';
import { triggerHaptic, triggerHapticWithGlow } from '../src/utils/haptics';

interface PersonalReviewEditorProps {
  fragranceId: string;
  fragranceName: string;
  brand: string;
  review: PersonalReview;
  onSaveReview: (fragranceId: string, updatedReview: PersonalReview) => void;
  embedded?: boolean;
}

type StageId = 1 | 2 | 3 | 4;

const STAGES: Array<{ id: StageId; title: string; subtitle: string }> = [
  { id: 1, title: 'First Impression', subtitle: 'Opening & mood' },
  { id: 2, title: 'Performance', subtitle: 'Dry-down & sillage' },
  { id: 3, title: 'Preferences', subtitle: 'Profile & climate' },
  { id: 4, title: 'Final Verdict', subtitle: 'Score & decision' },
];

const OPENING_PROMPTS = [
  'Bright citrus',
  'Warm spice',
  'Creamy vanilla',
  'Crisp aquatic',
  'Smoky woods',
  'Floral & airy',
];

const PROJECTION_CHOICES: Array<{ value: Exclude<ProjectionLevel, ''>; label: string; hint: string }> = [
  { value: 'Weak', label: 'Weak', hint: 'Close skin scent' },
  { value: 'Moderate', label: 'Moderate', hint: 'Arm’s length aura' },
  { value: 'Strong', label: 'Strong', hint: 'Clear scent trail' },
  { value: 'Very strong', label: 'Very strong', hint: 'Room-filling projection' },
];

const LONGEVITY_PRESETS = ['2–4 hours', '4–6 hours', '6–8 hours', '8–10 hours', '10–12+ hours'];
const WEATHER_CHIPS = ['Hot & Humid', 'Spring Breeze', 'Monsoon / Rain', 'Cool Winter Night', 'Indoor AC'];
const OCCASION_CHIPS = ['Daily Office', 'Evening Date', 'Formal Event', 'Casual Weekend', 'Night Out'];

const sweetnessLabel = (val: number | null) => {
  if (val === null) return 'Not set';
  if (val <= 2) return `${val}/10 · Bone Dry`;
  if (val <= 4) return `${val}/10 · Lightly Sweet`;
  if (val <= 6) return `${val}/10 · Balanced`;
  if (val <= 8) return `${val}/10 · Rich & Sweet`;
  return `${val}/10 · Decadent Gourmand`;
};

const freshnessLabel = (val: number | null) => {
  if (val === null) return 'Not set';
  if (val <= 2) return `${val}/10 · Deep & Dense`;
  if (val <= 4) return `${val}/10 · Warm & Cozy`;
  if (val <= 6) return `${val}/10 · Versatile`;
  if (val <= 8) return `${val}/10 · Crisp & Airy`;
  return `${val}/10 · Ultra-Fresh`;
};

export const PersonalReviewEditor: React.FC<PersonalReviewEditorProps> = ({
  fragranceId,
  fragranceName,
  brand,
  review,
  onSaveReview,
  embedded = false,
}) => {
  const [draft, setDraft] = useState<PersonalReview>(review);
  const [stage, setStage] = useState<StageId>(1);
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [confirmClear, setConfirmClear] = useState(false);

  const debounceTimer = useRef<number | null>(null);
  const savedSnapshotRef = useRef<string>(JSON.stringify(review));
  const latestDraftRef = useRef<PersonalReview>(draft);
  latestDraftRef.current = draft;
  const saveBtnRef = useRef<HTMLButtonElement>(null);

  const isDirty = JSON.stringify(draft) !== savedSnapshotRef.current;

  // Reset editor cleanly when switching fragrances
  useEffect(() => {
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    setDraft(review);
    savedSnapshotRef.current = JSON.stringify(review);
    setSaveState('idle');
    setConfirmClear(false);
    setStage(1);
  }, [fragranceId]);

  // Sync incoming external updates only when user does not have unsaved local edits
  useEffect(() => {
    const incomingJson = JSON.stringify(review);
    if (incomingJson === savedSnapshotRef.current) return;
    if (JSON.stringify(latestDraftRef.current) === savedSnapshotRef.current) {
      setDraft(review);
      savedSnapshotRef.current = incomingJson;
      setSaveState('idle');
    }
  }, [review]);

  // Debounced auto-save strictly driven by dirty snapshot comparison
  useEffect(() => {
    const currentJson = JSON.stringify(draft);
    if (currentJson === savedSnapshotRef.current) {
      return;
    }

    setSaveState('dirty');
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
    }

    debounceTimer.current = window.setTimeout(() => {
      setSaveState('saving');
      savedSnapshotRef.current = currentJson;
      onSaveReview(fragranceId, draft);
      setSaveState('saved');
      // Show saved state briefly then return to idle if still clean
      window.setTimeout(() => {
        if (JSON.stringify(latestDraftRef.current) === savedSnapshotRef.current) {
          setSaveState('idle');
        }
      }, 1500);
    }, 500); // Reduced from 1100ms for faster auto-save

    return () => {
      if (debounceTimer.current) {
        window.clearTimeout(debounceTimer.current);
        debounceTimer.current = null;
      }
    };
  }, [draft, fragranceId]);

  const handleManualSave = () => {
    triggerHaptic('celebrate');
    if (saveBtnRef.current) triggerHapticWithGlow(saveBtnRef.current, 'celebrate', '#64A995');
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    const datedDraft: PersonalReview = {
      ...draft,
      reviewDate: draft.reviewDate || new Date().toISOString().slice(0, 10),
    };
    savedSnapshotRef.current = JSON.stringify(datedDraft);
    setDraft(datedDraft);
    onSaveReview(fragranceId, datedDraft);
    setSaveState('saved');
  };

  const handleConfirmClear = () => {
    triggerHaptic('select');
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    const blank = createEmptyReview();
    savedSnapshotRef.current = JSON.stringify(blank);
    setDraft(blank);
    onSaveReview(fragranceId, blank);
    setConfirmClear(false);
    setSaveState('saved');
    setStage(1);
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

  const appendImpressionTag = (tag: string) => {
    triggerHaptic('subtle');
    setDraft((prev) => {
      const current = prev.firstSprayImpression.trim();
      if (!current) return { ...prev, firstSprayImpression: tag };
      if (current.toLowerCase().includes(tag.toLowerCase())) return prev;
      return { ...prev, firstSprayImpression: `${current}, ${tag.toLowerCase()}` };
    });
  };

  const completion = getJournalCompletion(draft);
  const stageDoneFlags: Record<StageId, boolean> = {
    1: completion.stage1Done,
    2: completion.stage2Done,
    3: completion.stage3Done,
    4: completion.stage4Done,
  };

  return (
    <section
      aria-label={`Personal Fragrance Journal for ${fragranceName}`}
      className={
        embedded
          ? 'space-y-6'
          : 'bg-obsidian-800 border border-glass-border rounded-xl p-5 sm:p-8 space-y-7'
      }
    >
      {/* Journal Header + Honest Save State */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-glass-border pb-5">
        <div>
          <p className="text-xs font-medium text-gold-500 tabular-nums">
            Personal Fragrance Journal · {completion.completedCount}/4 Stages Logged
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ivory-100 mt-0.5">
            My Experience with {fragranceName}
          </h2>
          <p className="text-xs text-ash-400 mt-1">
            {brand} · Guided wear log saved privately to your archive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {saveState === 'dirty' && (
            <span className="text-xs text-gold-500 font-medium">Unsaved changes</span>
          )}
          {saveState === 'saving' && (
            <span className="text-xs text-teal-500 font-medium">Saving...</span>
          )}
          {saveState === 'saved' && !isDirty && (
            <span className="inline-flex items-center gap-1 text-xs text-success-500 font-medium">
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
              className="tactile-press inline-flex items-center gap-1.5 px-3 py-2 bg-obsidian-850 border border-glass-border text-ash-400 text-xs font-medium rounded-lg hover:text-error-500 hover:border-error-500/40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          ) : (
            <div
              role="alertdialog"
              aria-label="Confirm reset journal entry"
              className="animate-atelier-reveal inline-flex items-center gap-2.5 bg-obsidian-700 border border-error-500/50 rounded-lg px-3 py-1.5"
            >
              <span className="text-xs text-ivory-100">Clear this entry?</span>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="tactile-press text-xs font-semibold text-error-500 hover:underline"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('subtle');
                  setConfirmClear(false);
                }}
                className="tactile-press text-xs text-ash-400 hover:text-ivory-100"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            ref={saveBtnRef}
            type="button"
            onClick={handleManualSave}
            className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-gold-400 magnetic-hover"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Journal Entry</span>
          </button>
        </div>
      </div>

      {/* 4-Stage Guided Stepper */}
      <nav aria-label="Journal writing stages" className="grid grid-cols-2 lg:grid-cols-4 border-b border-glass-border gap-2 sm:gap-4">
        {STAGES.map((s) => {
          const isCurrent = stage === s.id;
          const isDone = stageDoneFlags[s.id];
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                triggerHaptic(isCurrent ? 'subtle' : 'select');
                setStage(s.id);
              }}
              aria-current={isCurrent ? 'step' : undefined}
              className={`tactile-press magnetic-hover relative pb-3.5 pt-1 text-left transition-colors ${
                isCurrent ? 'text-ivory-100' : 'text-ash-400 hover:text-ivory-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] font-semibold tracking-wider ${
                    isCurrent ? 'text-gold-500' : isDone ? 'text-success-500' : 'text-ash-400'
                  }`}
                >
                  0{s.id}
                </span>
                {isDone && (
                  <Check className="w-3.5 h-3.5 text-success-500 shrink-0" aria-label="Stage completed" />
                )}
              </div>
              <p className="text-sm font-semibold text-ivory-100 mt-1">{s.title}</p>
              <p className="text-[11px] text-ash-400 mt-0.5 truncate">{s.subtitle}</p>
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 h-[2px] bg-gold-500 transition-transform duration-150 origin-left ${
                  isCurrent ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Stage 1: First Impression */}
      {stage === 1 && (
        <div className="animate-atelier-reveal space-y-6">
          <div className="space-y-2.5">
            <label htmlFor={`first-spray-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
              First spray &amp; opening experience
            </label>
            <p className="text-xs text-ash-400">
              Capture what hits in the first 5–10 minutes on skin or tester strip.
            </p>
            <div className="flex flex-wrap gap-2 pt-0.5">
              {OPENING_PROMPTS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => appendImpressionTag(tag)}
                  className="tactile-press px-2.5 py-1 rounded-md bg-obsidian-700 border border-glass-border text-[11px] text-ash-400 hover:text-gold-500 hover:border-gold-500/40"
                >
                  + {tag}
                </button>
              ))}
            </div>
            <textarea
              id={`first-spray-${fragranceId}`}
              rows={3}
              value={draft.firstSprayImpression}
              onChange={(e) => updateField('firstSprayImpression', e.target.value)}
              placeholder="e.g. Crisp bergamot and spicy cardamom burst out cleanly before warming up..."
              className="w-full p-4 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 leading-relaxed focus-luxury"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor={`overall-feeling-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
              Mood, personality &amp; overall feeling
            </label>
            <p className="text-xs text-ash-400">
              What atmosphere, confidence, or personal impression does wearing it create?
            </p>
            <textarea
              id={`overall-feeling-${fragranceId}`}
              rows={3}
              value={draft.overallFeeling}
              onChange={(e) => updateField('overallFeeling', e.target.value)}
              placeholder="e.g. Effortlessly composed, clean, approachable yet polished..."
              className="w-full p-4 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 leading-relaxed focus-luxury"
            />
          </div>
        </div>
      )}

      {/* Stage 2: Performance */}
      {stage === 2 && (
        <div className="animate-atelier-reveal space-y-6">
          <div className="space-y-2">
            <label htmlFor={`dry-down-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
              Dry-down evolution (30–60+ minutes)
            </label>
            <p className="text-xs text-ash-400">
              How did the heart and base settle on your skin over time?
            </p>
            <textarea
              id={`dry-down-${fragranceId}`}
              rows={3}
              value={draft.dryDownExperience}
              onChange={(e) => updateField('dryDownExperience', e.target.value)}
              placeholder="e.g. Bright citrus softens into smoked tea and smooth ambroxan after 45 minutes..."
              className="w-full p-4 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 leading-relaxed focus-luxury"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-obsidian-850 border border-glass-border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ivory-100">Projection &amp; Sillage</span>
                <span className="text-xs font-medium text-gold-500">
                  {draft.projection || 'Unset'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PROJECTION_CHOICES.map((opt) => {
                  const active = draft.projection === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        updateField('projection', active ? '' : opt.value);
                      }}
                      className={`tactile-press p-2.5 rounded-lg border text-left transition-colors ${
                        active
                          ? 'bg-gold-500 text-obsidian-900 border-gold-500'
                          : 'bg-obsidian-800 text-ivory-100 border-glass-border hover:border-white/25'
                      }`}
                    >
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className={`text-[10px] mt-0.5 ${active ? 'text-obsidian-900/80' : 'text-ash-400'}`}>
                        {opt.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-obsidian-850 border border-glass-border rounded-xl p-4 space-y-3">
              <label htmlFor={`longevity-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
                Observed Longevity
              </label>
              <div className="flex flex-wrap gap-1.5">
                {LONGEVITY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      triggerHaptic('subtle');
                      updateField('longevity', preset);
                    }}
                    className={`tactile-press px-2.5 py-1 rounded-md border text-[11px] font-mono ${
                      draft.longevity === preset
                        ? 'bg-teal-500 text-obsidian-900 border-teal-500 font-semibold'
                        : 'bg-obsidian-800 text-ash-400 border-glass-border hover:text-ivory-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id={`longevity-${fragranceId}`}
                type="text"
                value={draft.longevity}
                onChange={(e) => updateField('longevity', e.target.value)}
                placeholder="Or enter exact observation (e.g. 7h on skin, 14h on shirt)"
                className="w-full px-3.5 py-2.5 bg-obsidian-800 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 focus-luxury"
              />
            </div>
          </div>
        </div>
      )}

      {/* Stage 3: Personal Preferences */}
      {stage === 3 && (
        <div className="animate-atelier-reveal space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sweetness Slider */}
            <div className="bg-obsidian-850 border border-glass-border rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`sweetness-range-${fragranceId}`} className="text-sm font-medium text-ivory-100">
                  Sweetness Balance
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-gold-500 tabular-nums">
                    {sweetnessLabel(draft.sweetnessLevel)}
                  </span>
                  {draft.sweetnessLevel !== null && (
                    <button
                      type="button"
                      onClick={() => updateField('sweetnessLevel', null)}
                      className="text-[11px] text-ash-400 hover:text-ivory-100"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <input
                id={`sweetness-range-${fragranceId}`}
                type="range"
                min={1}
                max={10}
                step={1}
                value={draft.sweetnessLevel ?? 5}
                onChange={(e) => {
                  triggerHaptic('subtle');
                  updateField('sweetnessLevel', Number(e.target.value));
                }}
                className="w-full atelier-slider"
              />
              <div className="flex justify-between text-[11px] text-ash-400">
                <span>1 · Dry / Bone Crisp</span>
                <span>5 · Balanced</span>
                <span>10 · Syrupy Sweet</span>
              </div>
            </div>

            {/* Freshness Slider */}
            <div className="bg-obsidian-850 border border-glass-border rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`freshness-range-${fragranceId}`} className="text-sm font-medium text-ivory-100">
                  Freshness &amp; Airiness
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-teal-500 tabular-nums">
                    {freshnessLabel(draft.freshnessLevel)}
                  </span>
                  {draft.freshnessLevel !== null && (
                    <button
                      type="button"
                      onClick={() => updateField('freshnessLevel', null)}
                      className="text-[11px] text-ash-400 hover:text-ivory-100"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <input
                id={`freshness-range-${fragranceId}`}
                type="range"
                min={1}
                max={10}
                step={1}
                value={draft.freshnessLevel ?? 5}
                onChange={(e) => {
                  triggerHaptic('subtle');
                  updateField('freshnessLevel', Number(e.target.value));
                }}
                className="w-full atelier-slider slider-teal"
              />
              <div className="flex justify-between text-[11px] text-ash-400">
                <span>1 · Dense / Resinous</span>
                <span>5 · Versatile</span>
                <span>10 · Ultra-Crisp</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <label htmlFor={`best-weather-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
                Preferred weather for me
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEATHER_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      triggerHaptic('subtle');
                      updateField('bestWeatherForMe', chip);
                    }}
                    className={`tactile-press px-2.5 py-1 rounded-md border text-[11px] ${
                      draft.bestWeatherForMe === chip
                        ? 'bg-teal-500 text-obsidian-900 border-teal-500 font-semibold'
                        : 'bg-obsidian-850 text-ash-400 border-glass-border hover:text-ivory-100'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                id={`best-weather-${fragranceId}`}
                type="text"
                value={draft.bestWeatherForMe}
                onChange={(e) => updateField('bestWeatherForMe', e.target.value)}
                placeholder="e.g. Cool monsoon evening, 18°C winter night..."
                className="w-full px-4 py-2.5 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 focus-luxury"
              />
            </div>

            <div className="space-y-2.5">
              <label htmlFor={`best-occasion-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
                Preferred occasion for me
              </label>
              <div className="flex flex-wrap gap-1.5">
                {OCCASION_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      triggerHaptic('subtle');
                      updateField('bestOccasionForMe', chip);
                    }}
                    className={`tactile-press px-2.5 py-1 rounded-md border text-[11px] ${
                      draft.bestOccasionForMe === chip
                        ? 'bg-gold-500 text-obsidian-900 border-gold-500 font-semibold'
                        : 'bg-obsidian-850 text-ash-400 border-glass-border hover:text-ivory-100'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                id={`best-occasion-${fragranceId}`}
                type="text"
                value={draft.bestOccasionForMe}
                onChange={(e) => updateField('bestOccasionForMe', e.target.value)}
                placeholder="e.g. Smart casual dinner, office AC..."
                className="w-full px-4 py-2.5 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 focus-luxury"
              />
            </div>
          </div>
        </div>
      )}

      {/* Stage 4: Final Verdict */}
      {stage === 4 && (
        <div className="animate-atelier-reveal space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label htmlFor={`liked-${fragranceId}`} className="block text-xs font-semibold uppercase tracking-wider text-success-500">
                What I Liked
              </label>
              <textarea
                id={`liked-${fragranceId}`}
                rows={3}
                value={draft.finalThoughts.liked}
                onChange={(e) => updateFinalThought('liked', e.target.value)}
                placeholder="Standout accords, bottle presentation, value, or compliment factor..."
                className="w-full p-3.5 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 focus:outline-none focus:border-success-500"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor={`disliked-${fragranceId}`} className="block text-xs font-semibold uppercase tracking-wider text-error-500">
                What I Disliked
              </label>
              <textarea
                id={`disliked-${fragranceId}`}
                rows={3}
                value={draft.finalThoughts.disliked}
                onChange={(e) => updateFinalThought('disliked', e.target.value)}
                placeholder="Harsh opening, excessive sweetness, short longevity, or caveats..."
                className="w-full p-3.5 bg-obsidian-850 border border-glass-border rounded-lg text-sm text-ivory-100 placeholder-ash-400/65 focus:outline-none focus:border-error-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-obsidian-850 border border-glass-border rounded-xl p-4 space-y-2.5">
              <span className="block text-xs font-medium text-ivory-100">Would I purchase a full bottle?</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['Yes', 'Decant First', 'Undecided', 'No'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      triggerHaptic('select');
                      updateFinalThought('wouldPurchase', draft.finalThoughts.wouldPurchase === opt ? '' : opt);
                    }}
                    className={`tactile-press py-2 px-2 rounded-lg border text-xs font-medium ${
                      draft.finalThoughts.wouldPurchase === opt
                        ? 'bg-gold-500 text-obsidian-900 border-gold-500 font-semibold'
                        : 'bg-obsidian-800 text-ash-400 border-glass-border hover:text-ivory-100'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-obsidian-850 border border-glass-border rounded-xl p-4 space-y-2.5">
              <span className="block text-xs font-medium text-ivory-100">Would I recommend it?</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['Yes', 'Situational', 'Undecided', 'No'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      triggerHaptic('select');
                      updateFinalThought('wouldRecommend', draft.finalThoughts.wouldRecommend === opt ? '' : opt);
                    }}
                    className={`tactile-press py-2 px-2 rounded-lg border text-xs font-medium ${
                      draft.finalThoughts.wouldRecommend === opt
                        ? 'bg-teal-500 text-obsidian-900 border-teal-500 font-semibold'
                        : 'bg-obsidian-800 text-ash-400 border-glass-border hover:text-ivory-100'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Personal Rating Control + Review Date + Batch Notes */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-2">
            <div className="md:col-span-5 bg-obsidian-850 border border-glass-border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor={`rating-slider-${fragranceId}`} className="text-sm font-medium text-ivory-100">
                  Personal Score (0–10)
                </label>
                <span className="font-mono text-lg font-semibold text-gold-500 tabular-nums">
                  {draft.personalRating !== null ? `${draft.personalRating.toFixed(1)} / 10` : 'Unrated'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease rating by 0.5"
                  onClick={() => {
                    triggerHaptic('subtle');
                    const base = draft.personalRating ?? 7.5;
                    updateField('personalRating', Math.max(0, Math.round((base - 0.5) * 2) / 2));
                  }}
                  className="tactile-press w-8 h-8 rounded-lg bg-obsidian-800 border border-glass-border flex items-center justify-center text-ivory-100 hover:border-gold-500"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  id={`rating-slider-${fragranceId}`}
                  type="range"
                  min={0}
                  max={10}
                  step={0.5}
                  value={draft.personalRating ?? 7.5}
                  onChange={(e) => updateField('personalRating', Number(e.target.value))}
                  className="flex-1 atelier-slider"
                />
                <button
                  type="button"
                  aria-label="Increase rating by 0.5"
                  onClick={() => {
                    triggerHaptic('subtle');
                    const base = draft.personalRating ?? 7.0;
                    updateField('personalRating', Math.min(10, Math.round((base + 0.5) * 2) / 2));
                  }}
                  className="tactile-press w-8 h-8 rounded-lg bg-obsidian-800 border border-glass-border flex items-center justify-center text-ivory-100 hover:border-gold-500"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {draft.personalRating !== null && (
                <button
                  type="button"
                  onClick={() => updateField('personalRating', null)}
                  className="text-[11px] text-ash-400 hover:text-ivory-100"
                >
                  Clear rating
                </button>
              )}
            </div>

            <div className="md:col-span-3 space-y-2">
              <label htmlFor={`review-date-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
                Review Date
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={`review-date-${fragranceId}`}
                  type="date"
                  value={draft.reviewDate}
                  onChange={(e) => updateField('reviewDate', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-obsidian-850 border border-glass-border rounded-lg font-mono text-xs text-ivory-100 focus-luxury"
                />
              </div>
              <button
                type="button"
                onClick={() => updateField('reviewDate', new Date().toISOString().slice(0, 10))}
                className="inline-flex items-center gap-1 text-[11px] text-teal-500 hover:underline"
              >
                <Calendar className="w-3 h-3" />
                <span>Set today</span>
              </button>
            </div>

            <div className="md:col-span-4 space-y-2">
              <label htmlFor={`personal-notes-${fragranceId}`} className="block text-sm font-medium text-ivory-100">
                Batch / Layering Notes
              </label>
              <textarea
                id={`personal-notes-${fragranceId}`}
                rows={2}
                value={draft.personalNotes}
                onChange={(e) => updateField('personalNotes', e.target.value)}
                placeholder="Batch code, maceration progress, layering pairings..."
                className="w-full p-3 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 placeholder-ash-400/65 focus-luxury"
              />
            </div>
          </div>
        </div>
      )}

      {/* Stage Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-glass-border">
        <button
          type="button"
          disabled={stage === 1}
          onClick={() => {
            triggerHaptic('subtle');
            setStage((prev) => (prev > 1 ? ((prev - 1) as StageId) : 1));
          }}
          className="tactile-press magnetic-hover inline-flex items-center gap-1.5 px-4 py-2 bg-obsidian-850 border border-glass-border text-xs font-medium text-ivory-100 rounded-lg hover:border-white/25 disabled:opacity-40 disabled:pointer-events-none"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Previous Stage</span>
        </button>

        <div className="flex items-center gap-2.5">
          {stage < 4 ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setStage((prev) => (prev < 4 ? ((prev + 1) as StageId) : 4));
              }}
              className="tactile-press magnetic-hover inline-flex items-center gap-1.5 px-5 py-2 bg-obsidian-700 border border-gold-500/50 text-xs font-semibold text-gold-500 rounded-lg hover:bg-gold-500 hover:text-obsidian-900"
            >
              <span>Next: {STAGES[stage].title}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              ref={saveBtnRef}
              type="button"
              onClick={handleManualSave}
              className="tactile-press magnetic-hover inline-flex items-center gap-1.5 px-5 py-2 bg-success-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-[#77BAA6]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Complete &amp; Save Verdict</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
