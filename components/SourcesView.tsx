/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { FragranceEntry } from '../types';
import {
  exportBackupJson,
  exportFragrancesToCsv,
  formatInr,
  getOlfactoryTheme,
  getPriceTrustMeta,
  getStockLabel,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';

const GitHubMark: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
  </svg>
);

interface SourcesViewProps {
  fragrances: FragranceEntry[];
  onRefreshAllPrices: () => void;
  isRefreshingPrices: boolean;
  onVerifyAllNotes?: () => void;
  isVerifyingAllNotes?: boolean;
  onImportJson: (file: File) => void;
  userAccountLabel: string | null;
  onSignInGoogle: () => void;
  onSignInGithub: () => void;
  onSignOut: () => void;
  syncStatusMessage: string;
  onAddFragrance?: () => void;
}

export const SourcesView: React.FC<SourcesViewProps> = ({
  fragrances,
  onRefreshAllPrices,
  isRefreshingPrices,
  onVerifyAllNotes,
  isVerifyingAllNotes = false,
  onImportJson,
  userAccountLabel,
  onSignInGoogle,
  onSignInGithub,
  onSignOut,
  syncStatusMessage,
  onAddFragrance,
}) => {
  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-glass-border pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-gold-500">
            Provenance &amp; Indian Market Tracking
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ivory-100 mt-1">
            Sources &amp; References
          </h1>
          <p className="text-sm text-ash-400 mt-1.5 max-w-2xl">
            Verified Fragrantica references and Indian store listings across Belvish, Perfume Palace, Myntra, Perfume Network, Second Theory, and Fragdiction.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onVerifyAllNotes && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onVerifyAllNotes();
              }}
              disabled={isVerifyingAllNotes}
              className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-obsidian-800 border border-glass-border text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-700 hover:border-white/[0.16] whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-teal-500 ${isVerifyingAllNotes ? 'animate-spin' : ''}`} />
              <span>{isVerifyingAllNotes ? 'Verifying Notes...' : 'Verify All Notes'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onRefreshAllPrices();
            }}
            disabled={isRefreshingPrices}
            className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-[#D5AA5C] whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
            <span>{isRefreshingPrices ? 'Checking Indian Stores...' : 'Re-check Live Indian Prices'}</span>
          </button>
        </div>
      </div>

      {/* Reference Dossiers */}
      {fragrances.length === 0 ? (
        <div className="bg-obsidian-800 border border-glass-border rounded-xl p-10 text-center space-y-4">
          <p className="font-serif text-2xl text-ivory-100">No source references yet</p>
          <p className="text-sm text-ash-400 max-w-md mx-auto">
            Add a fragrance to inspect verified Fragrantica references and live Indian store pricing.
          </p>
          {onAddFragrance && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onAddFragrance();
              }}
              className="tactile-press inline-flex items-center gap-1.5 px-4 py-2.5 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-[#D5AA5C]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Fragrance</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {fragrances.map((f) => {
            const theme = getOlfactoryTheme(f);
            const trust = getPriceTrustMeta(f.pricing);
            const quotes = f.pricing.retailerQuotes || [];

            const retailerLinks = [
              { label: 'Belvish', url: f.sources.belvishUrl },
              { label: 'Perfume Palace', url: f.sources.perfumePalaceUrl },
              { label: 'Myntra', url: f.sources.myntraUrl },
              { label: 'Perfume Network', url: f.sources.perfumeNetworkUrl },
              { label: 'Second Theory', url: f.sources.secondTheoryUrl },
              { label: 'Fragdiction', url: f.sources.fragdictionUrl },
            ].filter((item) => Boolean(item.url));

            return (
              <article
                key={f.id}
                className="bg-obsidian-800 border border-glass-border rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-white/[0.16]"
              >
                <div className="h-[2px] w-full" style={{ backgroundColor: theme.barHex }} />
                <div className="p-6 flex flex-col justify-between gap-5 flex-1">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`text-[11px] uppercase tracking-[0.16em] font-semibold ${theme.accentText}`}>
                          {f.brand}
                        </p>
                        <h2 className="font-serif text-2xl font-semibold text-ivory-100 mt-0.5 leading-snug">
                          {f.name}
                        </h2>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border shrink-0 ${
                          f.sources.fragranticaVerified
                            ? 'bg-obsidian-850 border-success-500/30 text-success-500'
                            : f.sources.fragranticaUrl
                              ? 'bg-obsidian-850 border-gold-500/30 text-gold-500'
                              : 'bg-obsidian-850 border-glass-border text-ash-400'
                        }`}
                      >
                        {f.sources.fragranticaVerified && <CheckCircle2 className="w-3 h-3" />}
                        <span>
                          {f.sources.fragranticaVerified
                            ? 'Fragrantica Verified'
                            : f.sources.fragranticaUrl
                              ? 'Unverified Link'
                              : 'Fragrantica Unavailable'}
                        </span>
                      </span>
                    </div>

                    {/* Best Price & Trust Summary */}
                    <div className="py-3 border-y border-glass-border space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-mono text-xl font-semibold text-ivory-100 tabular-nums">
                          {formatInr(f.pricing.sellingPriceInr)}
                        </span>
                        <span className={`text-xs font-medium ${trust.toneClass}`}>
                          {trust.label}
                        </span>
                      </div>
                      <p className="text-xs text-ash-400">
                        {f.pricing.sellingPriceInr !== null
                          ? `${f.pricing.retailerName} · ${getStockLabel(f.pricing.stockStatus)} · ${f.pricing.bottleSize || f.bottleSize}`
                          : trust.description}
                      </p>
                      <p className="text-[11px] text-ash-400/80 font-mono tabular-nums">
                        Source: {f.sources.noteSourceLabel} · Checked {f.pricing.lastChecked || '—'}
                      </p>
                    </div>

                    {/* Consolidated Store Quotes */}
                    {quotes.length > 0 && (
                      <div className="divide-y divide-white/[0.07]">
                        {quotes.map((q) => {
                          const isBest =
                            q.stockStatus === 'in_stock' &&
                            q.retailerId === f.pricing.primarySource &&
                            q.sellingPriceInr === f.pricing.sellingPriceInr;
                          return (
                            <div
                              key={`${q.retailerId}-${q.retailerName}`}
                              className="py-2 text-xs flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={isBest ? 'text-ivory-100 font-medium truncate' : 'text-ash-400 truncate'}>
                                  {q.retailerName.replace(' India', '')}
                                </span>
                                {isBest && (
                                  <span className="text-[10px] font-semibold text-success-500 shrink-0">
                                    Best
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                                <span className={q.stockStatus === 'sold_out' ? 'text-ash-400' : 'text-ivory-100'}>
                                  {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                                </span>
                                {q.stockStatus === 'sold_out' && (
                                  <span className="font-sans text-error-500 text-[10px] font-medium">
                                    Sold Out
                                  </span>
                                )}
                                {q.stockStatus === 'unavailable' && (
                                  <span className="font-sans text-ash-400 text-[10px]">
                                    Unconfirmed
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Consolidated External Links */}
                  <div className="pt-4 border-t border-glass-border flex flex-wrap items-center gap-2">
                    {f.sources.fragranticaUrl && (
                      <a
                        href={f.sources.fragranticaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => triggerHaptic('tap')}
                        className={`tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                          f.sources.fragranticaVerified
                            ? 'bg-gold-500 text-obsidian-900 hover:bg-[#D5AA5C]'
                            : 'bg-obsidian-850 border border-glass-border text-ivory-100 hover:bg-obsidian-700'
                        }`}
                      >
                        <span>
                          {f.sources.fragranticaVerified ? 'Fragrantica' : 'Inspect Link'}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}

                    {retailerLinks.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => triggerHaptic('tap')}
                        className="tactile-press inline-flex items-center gap-1.5 px-3 py-1.5 bg-obsidian-850 border border-glass-border text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-700 hover:border-white/[0.2] whitespace-nowrap"
                      >
                        <span>{link.label}</span>
                        <ExternalLink className="w-3 h-3 text-teal-500" />
                      </a>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Data Ownership, Backup & Cloud Sync */}
      <section className="bg-obsidian-800 border border-glass-border rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-glass-border pb-5">
          <div>
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] font-semibold text-teal-500">
              <ShieldCheck className="w-4 h-4" />
              <span>Data Ownership &amp; Sync</span>
            </div>
            <h2 className="font-serif text-2xl font-semibold text-ivory-100 mt-1">
              Export, Backup &amp; Cloud Sync
            </h2>
            <p className="text-xs text-ash-400 mt-1">{syncStatusMessage}</p>
          </div>

          {userAccountLabel ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-ivory-100 font-medium">{userAccountLabel}</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignOut();
                }}
                className="tactile-press px-4 py-2 bg-obsidian-850 border border-glass-border text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-700"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignInGoogle();
                }}
                className="tactile-press px-4 py-2.5 bg-gold-500 text-obsidian-900 text-xs font-semibold rounded-lg hover:bg-[#D5AA5C] whitespace-nowrap"
              >
                Sync with Google
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignInGithub();
                }}
                className="tactile-press inline-flex items-center gap-1.5 px-4 py-2.5 bg-obsidian-850 border border-glass-border text-ivory-100 text-xs font-medium rounded-lg hover:bg-obsidian-700 whitespace-nowrap"
              >
                <GitHubMark className="w-3.5 h-3.5" />
                <span>Sync with GitHub</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              exportFragrancesToCsv(fragrances);
            }}
            className="tactile-press flex items-center justify-between p-4 bg-obsidian-850 border border-glass-border rounded-lg hover:border-gold-500/50 text-left"
          >
            <div>
              <p className="text-sm font-medium text-ivory-100">Export to CSV / Excel</p>
              <p className="text-xs text-ash-400 mt-0.5">All notes, INR prices &amp; personal logs</p>
            </div>
            <Download className="w-4 h-4 text-gold-500 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              exportBackupJson(fragrances);
            }}
            className="tactile-press flex items-center justify-between p-4 bg-obsidian-850 border border-glass-border rounded-lg hover:border-teal-500/50 text-left"
          >
            <div>
              <p className="text-sm font-medium text-ivory-100">Download JSON Backup</p>
              <p className="text-xs text-ash-400 mt-0.5">Full archive snapshot for safekeeping</p>
            </div>
            <Download className="w-4 h-4 text-teal-500 shrink-0" />
          </button>

          <label
            onClick={() => triggerHaptic('subtle')}
            className="tactile-press flex items-center justify-between p-4 bg-obsidian-850 border border-glass-border rounded-lg hover:border-success-500/50 cursor-pointer"
          >
            <div>
              <p className="text-sm font-medium text-ivory-100">Restore from JSON Backup</p>
              <p className="text-xs text-ash-400 mt-0.5">Import previously exported archive</p>
            </div>
            <Upload className="w-4 h-4 text-success-500 shrink-0" />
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
      </section>
    </div>
  );
};
