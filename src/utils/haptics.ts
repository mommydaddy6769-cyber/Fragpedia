/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const HAPTICS_STORAGE_KEY = 'scent_journal_haptics_v1';

export type FeedbackKind =
  | 'tap'
  | 'select'
  | 'success'
  | 'subtle'
  | 'warning'
  | 'error'
  | 'celebrate'
  | 'whoosh'
  | 'doubleTap'
  | 'longPress';

const VIBRATION_PATTERNS: Record<FeedbackKind, number | number[]> = {
  subtle: 6,
  tap: 9,
  select: 13,
  success: [10, 35, 14],
  warning: [15, 30, 15, 30, 20],
  error: [50, 30, 50, 30, 80],
  celebrate: [20, 30, 20, 30, 20, 30, 60],
  whoosh: [5, 10, 15, 20, 30, 40],
  doubleTap: [8, 25, 8],
  longPress: [50, 100, 50],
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

/** Trigger haptic with visual feedback on an element */
export function triggerHapticWithGlow(
  element: HTMLElement | null,
  kind: FeedbackKind = 'tap',
  glowColor: string = 'var(--color-gold-500)'
): void {
  triggerHaptic(kind);
  if (!element) return;
  element.style.transition = 'box-shadow 0.15s ease, transform 0.1s ease';
  element.style.boxShadow = `0 0 24px ${glowColor}80, 0 0 48px ${glowColor}40`;
  element.style.transform = 'scale(0.98)';
  requestAnimationFrame(() => {
    element.style.transform = 'scale(1)';
  });
  setTimeout(() => {
    element.style.boxShadow = '';
    element.style.transform = '';
  }, 200);
}
