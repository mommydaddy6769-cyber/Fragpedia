/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Menu, Plus, X } from 'lucide-react';
import { ActiveTab } from '../types';
import { triggerHaptic } from '../src/utils/haptics';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onAddFragrance: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'collection', label: 'Collection' },
  { id: 'compare', label: 'Compare' },
  { id: 'journal', label: 'Journal' },
  { id: 'sources', label: 'Sources & Links' },
];

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onSelectTab, onAddFragrance }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 40);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSelect = (tab: ActiveTab) => {
    triggerHaptic('tap');
    onSelectTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className={`no-print sticky top-0 z-40 transition-colors duration-300 border-b ${
        isScrolled
          ? 'bg-[#F9F6F0]/90 backdrop-blur-lg border-[#E5DDD0] shadow-[0_8px_28px_-16px_rgba(14,23,38,0.16)]'
          : 'bg-[#F9F6F0]/96 backdrop-blur-md border-[#E5DDD0]'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Top-left Fragpedia Logo (disappears smoothly when scrolling down) */}
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          aria-hidden={isScrolled}
          tabIndex={isScrolled ? -1 : 0}
          className={`tactile-press inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#235A56] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isScrolled
              ? 'opacity-0 -translate-y-3 scale-95 pointer-events-none select-none'
              : 'opacity-100 translate-y-0 scale-100'
          }`}
        >
          <svg
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="w-6 h-6 text-[#0E1726] shrink-0"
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
              fill="#C4A259"
            />
          </svg>
          <span className="font-serif text-2xl font-semibold tracking-tight text-[#0E1726]">
            Fragpedia
          </span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`tactile-press relative py-1 text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#235A56] ${
                  isActive ? 'text-[#0E1726]' : 'text-[#525E70] hover:text-[#0E1726]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C4A259] transition-all duration-200 origin-center ${
                    isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onAddFragrance();
            }}
            className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-[#0E1726] text-[#F9F6F0] text-xs font-medium rounded-lg hover:bg-[#17243A] shadow-xs whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#235A56]"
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
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="tactile-press md:hidden p-2 text-[#0E1726] rounded-lg border border-[#D6CCBA] hover:bg-[#F3EEE4]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Delicate Scroll Progress Hairline */}
      <div aria-hidden="true" className="h-[1.5px] w-full bg-transparent overflow-hidden">
        <div
          className="h-full bg-[#C4A259] origin-left transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="animate-atelier-reveal md:hidden border-t border-[#E5DDD0] bg-[#F9F6F0] px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`tactile-press text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive
                    ? 'bg-[#0E1726] text-[#F9F6F0]'
                    : 'text-[#3F4A5C] hover:bg-[#F3EEE4]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
