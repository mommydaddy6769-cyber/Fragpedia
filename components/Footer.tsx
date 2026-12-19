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

  const navItems = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'collection', label: 'Collection' },
    { id: 'compare', label: 'Compare' },
    { id: 'journal', label: 'Journal' },
    { id: 'sources', label: 'Sources' },
    { id: 'wardrobe', label: 'Wardrobe' },
    { id: 'alerts', label: 'Price Alerts' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'community', label: 'Community' },
    { id: 'dupes', label: 'Dupe Finder' },
    { id: 'descriptions', label: 'Scent AI' },
  ] as const;

  return (
    <footer className="no-print border-t border-white/[0.06] bg-obsidian-900/80 text-ivory-100 mt-20" style={{ backdropFilter: 'blur(20px)' }}>
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2">
            <svg
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="w-4 h-4 text-ivory-100 shrink-0"
            >
              <rect x="10.5" y="3.5" width="7" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M7.5 12.2c0-1.6 1.3-2.9 2.9-2.9h7.2c1.6 0 2.9 1.3 2.9 2.9v9.5c0 1.6-1.3 2.8-2.9 2.8h-7.2c-1.6 0-2.9-1.2-2.9-2.8v-9.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M14 13.4c1.3 1.7 2.2 2.8 2.2 4a2.2 2.2 0 1 1-4.4 0c0-1.2.9-2.3 2.2-4Z"
                fill="currentColor" className="text-gold-500"
              />
            </svg>
            <p className="font-display text-lg font-medium tracking-tight text-ivory-100">Fragpedia</p>
          </div>
          <p className="text-[11px] text-ash-400 tabular-nums">
            Explore. Experience. Remember. · {totalCount} cataloged · {reviewedCount} journal entries logged
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-medium text-ash-400">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className="tactile-press hover:text-gold-500 whitespace-nowrap shrink-0 px-2 py-1 rounded-md hover:bg-obsidian-800/50 transition-colors"
            >
              {item.label}
            </button>
          ))}

          <span aria-hidden="true" className="hidden sm:inline text-white/10">·</span>

          <button
            type="button"
            onClick={handleToggleHaptics}
            aria-pressed={hapticsOn}
            title="Toggle subtle touch feedback alongside press transitions"
            className="tactile-press px-2.5 py-1 rounded-md border border-white/[0.06] bg-obsidian-800/50 text-[11px] font-medium text-ash-400 hover:text-gold-500 hover:border-gold-500/30 whitespace-nowrap shrink-0"
          >
            {hapticsOn ? 'Haptics: On' : 'Visual Only'}
          </button>
        </div>
      </div>
    </footer>
  );
};
