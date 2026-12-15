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
    <header className="no-print sticky top-0 z-40 bg-[#10141C]/95 backdrop-blur-md border-b border-white/[0.09] text-[#F1EEE8]">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="tactile-press inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C89A48]"
        >
          <svg
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="w-5 h-5 sm:w-6 sm:h-6 text-[#F1EEE8] shrink-0"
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
              fill="#C89A48"
            />
          </svg>
          <span className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#F1EEE8]">
            Fragpedia
          </span>
        </button>

        {/* Zone 2: Primary Navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-4 lg:gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive && !isViewingDetail ? 'page' : undefined}
                onClick={() => handleSelect(item.id)}
                className={`tactile-press relative py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C89A48] ${
                  isActive ? 'text-[#F1EEE8]' : 'text-[#9296A1] hover:text-[#F1EEE8]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'compare' && compareCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-[#C89A48] tabular-nums">
                    ({compareCount})
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#C89A48] transition-transform duration-150 origin-center ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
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
            className="tactile-press inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 lg:px-4 py-2 bg-[#C89A48] text-[#0B0D12] text-xs font-semibold rounded-lg hover:bg-[#D6AA5B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89A48]"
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
            className="tactile-press md:hidden p-2 text-[#F1EEE8] rounded-lg border border-white/[0.09] bg-[#151922] hover:bg-[#1B202B]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="animate-atelier-reveal md:hidden border-t border-white/[0.09] bg-[#151922] px-4 py-3 flex flex-col gap-1"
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
                    ? 'bg-[#C89A48] text-[#0B0D12] font-semibold'
                    : 'text-[#F1EEE8]/85 hover:bg-[#1B202B]'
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
