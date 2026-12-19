/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Menu, Plus, X } from 'lucide-react';
import { ActiveTab } from '../types';
import { triggerHaptic } from '../src/utils/haptics';

interface NavbarProps {
  activeTab: ActiveTab;
  compareCount?: number;
  isViewingDetail?: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  onAddFragrance: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'collection', label: 'Collection' },
  { id: 'compare', label: 'Compare' },
  { id: 'journal', label: 'Journal' },
  { id: 'sources', label: 'Sources' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  compareCount = 0,
  isViewingDetail = false,
  onSelectTab,
  onAddFragrance,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (tab: ActiveTab) => {
    triggerHaptic('tap');
    onSelectTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="no-print sticky top-0 z-40 glass-surface border-b border-white/[0.06] text-ivory-100" style={{ backdropFilter: 'blur(20px)' }}>
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="tactile-press inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 focus-luxury"
        >
          <svg
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="w-5 h-5 sm:w-6 sm:h-6 text-ivory-100 shrink-0"
          >
            <rect x="10.5" y="3.5" width="7" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.5" />
            <path d="M12 7v2.2h4V7" stroke="currentColor" strokeWidth="1.4" />
            <path
              d="M7.5 12.2c0-1.6 1.3-2.9 2.9-2.9h7.2c1.6 0 2.9 1.3 2.9 2.9v9.5c0 1.6-1.3 2.8-2.9 2.8h-7.2c-1.6 0-2.9-1.2-2.9-2.8v-9.5Z"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M14 13.4c1.3 1.7 2.2 2.8 2.2 4a2.2 2.2 0 1 1-4.4 0c0-1.2.9-2.3 2.2-4Z"
              fill="currentColor" className="text-gold-500"
            />
          </svg>
          <span className="font-display text-xl sm:text-2xl font-medium tracking-tight text-ivory-100">
            Fragpedia
          </span>
        </button>

        {/* Zone 2: Primary Navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 lg:gap-2">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive && !isViewingDetail ? 'page' : undefined}
                onClick={() => handleSelect(item.id)}
                className={`tactile-press relative px-2 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-luxury rounded-lg transition-colors ${
                  isActive ? 'text-ivory-100 bg-gold-500/10' : 'text-ash-400 hover:text-ivory-100 hover:bg-obsidian-850'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'compare' && compareCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-gold-500 tabular-nums">
                    ({compareCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onAddFragrance();
            }}
            className="btn-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Fragrance</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('subtle');
              setMobileMenuOpen((prev) => !prev);
            }}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="tactile-press md:hidden p-2 text-ivory-100 rounded-lg border border-white/[0.06] bg-obsidian-800/50 hover:bg-obsidian-700/50"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="animate-atelier-reveal md:hidden border-t border-white/[0.06] bg-obsidian-800/50 px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`tactile-press flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                  isActive
                    ? 'bg-gold-500 text-obsidian-950 font-semibold'
                    : 'text-ivory-100/85 hover:bg-obsidian-700/50'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'compare' && compareCount > 0 && (
                  <span className="font-mono text-xs tabular-nums">({compareCount})</span>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
