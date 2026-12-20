/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ArrowRight,
  Compass,
  Globe,
  Plus,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { triggerHaptic } from '../src/utils/haptics';

const GitHubMark: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
  </svg>
);

interface GetStartedMenuProps {
  onStartSearch: (query?: string) => void;
  onStartManual: () => void;
  onLoadStarterShelf: () => void;
  onStartEmpty: () => void;
  onSignInGoogle: () => void;
  onSignInGithub: () => void;
  onImportJson: (file: File) => void;
  userAccountLabel: string | null;
}

export const GetStartedMenu: React.FC<GetStartedMenuProps> = ({
  onStartSearch,
  onStartManual,
  onLoadStarterShelf,
  onStartEmpty,
  onSignInGoogle,
  onSignInGithub,
  onImportJson,
  userAccountLabel,
}) => {
  const [quickQuery, setQuickQuery] = useState('');

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('tap');
    onStartSearch(quickQuery.trim());
  };

  return (
    <section
      aria-label="Get started with Fragpedia"
      className="animate-atelier-reveal"
    >
      <div className="bg-obsidian-850 border border-white/[0.09] rounded-xl p-6 sm:p-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/[0.09] pb-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-gold-500">
              Welcome to Fragpedia
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ivory-100 leading-tight">
              Begin your personal olfactory archive
            </h2>
            <p className="text-sm text-ash-400 leading-relaxed">
              Your shelf starts uncluttered. Search any fragrance to pull verified Fragrantica note pyramids and Indian store pricing, load a curated starter shelf, or restore an existing archive.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('subtle');
              onStartEmpty();
            }}
            className="tactile-press self-start lg:self-end text-xs font-medium text-ash-400 hover:text-ivory-100 underline underline-offset-4 whitespace-nowrap"
          >
            Dismiss guide
          </button>
        </div>

        {/* First Bottle Lookup */}
        <form
          onSubmit={handleQuickSubmit}
          className="bg-obsidian-900 border border-white/[0.09] rounded-xl p-5 sm:p-6 flex flex-col md:flex-row items-stretch md:items-center gap-4"
        >
          <div className="flex-1 min-w-0">
            <label
              htmlFor="get-started-search"
              className="block text-xs font-medium text-gold-500 mb-2"
            >
              Quick Lookup · Any Fragrance or Shorthand
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-gold-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="get-started-search"
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Type a perfume or shorthand (e.g. Azzaro TMW, Azzaro Sport, Rasasi Hawas Ice)..."
                className="w-full pl-10 pr-4 py-3 rounded-lg bg-obsidian-800 border border-white/[0.09] text-sm text-ivory-100 placeholder-ash-400 focus:outline-none focus:border-gold-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="tactile-press md:mt-6 inline-flex items-center justify-center gap-2 px-6 py-3 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B] whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4" />
            <span>{quickQuery.trim() ? `Search “${quickQuery.trim()}”` : 'Search & Add Bottle'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Three Clear Pathways */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.08] border-t border-white/[0.08] pt-6">
          <div className="pb-6 md:pb-0 md:pr-6 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-obsidian-900 border border-white/[0.08] text-gold-500 flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <h3 className="font-serif text-xl font-semibold text-ivory-100">
                Log Bottles Myself
              </h3>
              <p className="text-xs text-ash-400 leading-relaxed">
                Start with a blank slate and document owned bottles, samples, wishlist targets, and detailed wear impressions.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onStartManual();
                }}
                className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-obsidian-800 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50"
              >
                <span>Add Bottle Manually</span>
                <ArrowRight className="w-3.5 h-3.5 text-gold-500" />
              </button>
            </div>
          </div>

          <div className="py-6 md:py-0 md:px-6 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-obsidian-900 border border-white/[0.08] text-teal-400 flex items-center justify-center">
                <Compass className="w-4 h-4" />
              </div>
              <h3 className="font-serif text-xl font-semibold text-ivory-100">
                Try Curated Starter Shelf
              </h3>
              <p className="text-xs text-ash-400 leading-relaxed">
                Load 4 reference fragrances (Afnan Supremacy Collector&apos;s Edition, Khamrah Qahwa, Liquid Brun, Marwa) to explore notes and comparisons immediately.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onLoadStarterShelf();
                }}
                className="tactile-press inline-flex items-center gap-1.5 px-4 py-2 bg-teal-400 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#97C7BD]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load Starter Shelf (4)</span>
              </button>
            </div>
          </div>

          <div className="pt-6 md:pt-0 md:pl-6 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-obsidian-900 border border-white/[0.08] text-ivory-100 flex items-center justify-center">
                <Globe className="w-4 h-4" />
              </div>
              <h3 className="font-serif text-xl font-semibold text-ivory-100">
                Sync or Restore Progress
              </h3>
              <p className="text-xs text-ash-400 leading-relaxed">
                {userAccountLabel
                  ? `Connected as ${userAccountLabel}. Your cloud archive syncs automatically across devices.`
                  : 'Connect Google or GitHub to sync your fragrance journal across devices, or restore a saved JSON backup.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!userAccountLabel && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onSignInGoogle();
                    }}
                    className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-obsidian-800 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50"
                  >
                    <span>Google</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      onSignInGithub();
                    }}
                    className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-obsidian-800 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-gold-500/50"
                  >
                    <GitHubMark className="w-3.5 h-3.5" />
                    <span>GitHub</span>
                  </button>
                </>
              )}

              <label
                onClick={() => triggerHaptic('subtle')}
                className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-obsidian-850 border border-white/[0.09] text-ivory-100 text-xs font-medium rounded-lg hover:border-teal-400/50 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-teal-400" />
                <span>Restore JSON</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportJson(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
