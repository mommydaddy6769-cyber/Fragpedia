/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ActiveTab } from '../types';
import { getHapticsEnabled, setHapticsEnabled, triggerHaptic } from '../src/utils/haptics';

interface FooterProps {
  onSelectTab: (tab: ActiveTab) => void;
  totalCount: number;
  reviewedCount: number;
}

export const Footer: React.FC<FooterProps> = ({ onSelectTab, totalCount, reviewedCount }) => {
  const [hapticsOn, setHapticsOn] = useState<boolean>(getHapticsEnabled);

  const handleNav = (tab: ActiveTab) => {
    triggerHaptic('tap');
    onSelectTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsEnabled(next);
    setHapticsOn(next);
    if (next) {
      triggerHaptic('select');
    }
  };

  return (
    <footer className="no-print border-t border-white/[0.09] bg-[#10141C] text-[#F1EEE8] mt-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2">
            <svg
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="w-4 h-4 text-[#F1EEE8] shrink-0"
            >
              <rect x="10.5" y="3.5" width="7" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M7.5 12.2c0-1.6 1.3-2.9 2.9-2.9h7.2c1.6 0 2.9 1.3 2.9 2.9v9.5c0 1.6-1.3 2.8-2.9 2.8h-7.2c-1.6 0-2.9-1.2-2.9-2.8v-9.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M14 13.4c1.3 1.7 2.2 2.8 2.2 4a2.2 2.2 0 1 1-4.4 0c0-1.2.9-2.3 2.2-4Z"
                fill="currentColor" class="text-gold-500"
              />
            </svg>
            <p className="font-serif text-xl font-semibold text-[#F1EEE8]">Fragpedia</p>
          </div>
          <p className="text-xs text-ash-400 tabular-nums">
            Explore. Experience. Remember. · {totalCount} cataloged · {reviewedCount} journal entries logged
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 sm:gap-6 text-xs font-medium text-ash-400">
          {(
            [
              { id: 'dashboard', label: 'Dashboard' },
              { id: 'collection', label: 'Collection' },
              { id: 'compare', label: 'Compare' },
              { id: 'journal', label: 'Journal' },
              { id: 'sources', label: 'Sources' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className="tactile-press hover:text-gold-500 whitespace-nowrap shrink-0"
            >
              {item.label}
            </button>
          ))}

          <span aria-hidden="true" className="hidden sm:inline text-white/15">·</span>

          <button
            type="button"
            onClick={handleToggleHaptics}
            aria-pressed={hapticsOn}
            title="Toggle subtle touch feedback alongside press transitions"
            className="tactile-press px-2.5 py-1 rounded-md border border-white/[0.09] bg-[#151922] text-[11px] font-medium text-ash-400 hover:text-gold-500 hover:border-gold-500/40 whitespace-nowrap shrink-0"
          >
            {hapticsOn ? 'Haptics: On' : 'Visual Only'}
          </button>
        </div>
      </div>
    </footer>
  );
};
