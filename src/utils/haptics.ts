/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const HAPTICS_STORAGE_KEY = 'scent_journal_haptics_v1';

export type FeedbackKind = 'tap' | 'select' | 'success' | 'subtle';

const VIBRATION_PATTERNS: Record<FeedbackKind, number | number[]> = {
  subtle: 6,
  tap: 9,
  select: 13,
  success: [10, 35, 14],
};

export function getHapticsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(HAPTICS_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(HAPTICS_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function triggerHaptic(kind: FeedbackKind = 'tap'): void {
  if (typeof window === 'undefined') return;
  try {
    if (!getHapticsEnabled()) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(VIBRATION_PATTERNS[kind]);
    }
  } catch {
    // Vibration API unsupported or blocked by browser policy
  }
}
