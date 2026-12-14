/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Download, ExternalLink, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { FragranceEntry } from '../types';
import {
  exportBackupJson,
  exportFragrancesToCsv,
  formatInr,
  getOlfactoryTheme,
  getStockLabel,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';

interface SourcesViewProps {
  fragrances: FragranceEntry[];
  onRefreshAllPrices: () => void;
  isRefreshingPrices: boolean;
  onVerifyAllNotes?: () => void;
  isVerifyingAllNotes?: boolean;
  onImportJson: (file: File) => void;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  syncStatusMessage: string;
}

export const SourcesView: React.FC<SourcesViewProps> = ({
  fragrances,
  onRefreshAllPrices,
  isRefreshingPrices,
  onVerifyAllNotes,
  isVerifyingAllNotes = false,
  onImportJson,
  userEmail,
  onSignIn,
  onSignOut,
  syncStatusMessage,
}) => {
  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4D8C7] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#B45309]">Verified External References</p>
          <h1 className="font-serif text-4xl font-semibold text-[#141210] mt-1">
            Sources &amp; Links
          </h1>
          <p className="text-sm text-[#5A5046] mt-1">
            All external Fragrantica, Perfume Network, Second Theory, Fragdiction, and Whiff Culture links live here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onVerifyAllNotes && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onVerifyAllNotes();
              }}
              disabled={isVerifyingAllNotes}
              className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#F3ECE1] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0] whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#B45309] ${isVerifyingAllNotes ? 'animate-spin' : ''}`} />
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
            className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1E1A17] shadow-xs whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E5A93C] ${isRefreshingPrices ? 'animate-spin' : ''}`} />
            <span>{isRefreshingPrices ? 'Checking Indian Stores...' : 'Re-check Live Indian Prices'}</span>
          </button>
        </div>
      </div>

      {/* External Reference Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {fragrances.map((f) => {
          const theme = getOlfactoryTheme(f);
          return (
            <article
              key={f.id}
              className="atelier-card-surface border border-[#E4D8C7] rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B45309]/60"
            >
              <div className="h-[3px] w-full" style={{ backgroundColor: theme.barHex }} />
              <div className="p-6 flex flex-col justify-between gap-5 flex-1">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B5F52]">
                    <span className={`font-semibold ${theme.accentText}`}>{f.brand}</span>
                    <span className="tabular-nums">Price checked: {f.pricing.lastChecked || '—'}</span>
                  </div>

                  <h2 className="font-serif text-2xl font-semibold text-[#141210]">{f.name}</h2>

                  <p className="text-xs text-[#5A5046]">
                    Note Source: <strong className="text-[#141210] font-medium">{f.sources.noteSourceLabel}</strong>
                  </p>

                  <p className="text-xs text-[#5A5046]">
                    Best Indian Price: <strong className="font-mono text-[#141210] tabular-nums">{formatInr(f.pricing.sellingPriceInr)}</strong>{' '}
                    · {f.pricing.retailerName} ({getStockLabel(f.pricing.stockStatus)}, {f.pricing.bottleSize || f.bottleSize})
                  </p>

                  {f.pricing.retailerQuotes && f.pricing.retailerQuotes.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {f.pricing.retailerQuotes.map((q) => {
                        const isBest =
                          q.stockStatus === 'in_stock' &&
                          q.retailerId === f.pricing.primarySource &&
                          q.sellingPriceInr === f.pricing.sellingPriceInr;
                        return (
                          <div
                            key={q.retailerId}
                            className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                              isBest ? 'bg-[#FDFBF8] border-[#B45309]' : 'bg-[#FAF7F2] border-[#E4D8C7]'
                            }`}
                          >
                            <span className="font-medium text-[#141210] truncate">
                              {q.retailerName.replace(' India', '')}
                            </span>
                            <span className="font-mono tabular-nums whitespace-nowrap">
                              {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                              {q.stockStatus === 'sold_out' && (
                                <span className="font-sans text-[#9F1239] font-semibold ml-1.5">Sold Out</span>
                              )}
                              {q.stockStatus === 'unavailable' && (
                                <span className="font-sans text-[#8D8174] ml-1.5">Unavailable</span>
                              )}
                              {isBest && (
                                <span className="font-sans text-[#0F766E] font-semibold ml-1.5">Best</span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#E4D8C7]">
                  {f.sources.fragranticaUrl && (
                    <a
                      href={f.sources.fragranticaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerHaptic('tap')}
                      className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1E1A17] whitespace-nowrap"
                    >
                      <span>View on Fragrantica</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#E5A93C]" />
                    </a>
                  )}

                  {f.sources.secondTheoryUrl && (
                    <a
                      href={f.sources.secondTheoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerHaptic('tap')}
                      className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#F3ECE1] whitespace-nowrap"
                    >
                      <span>View on Second Theory</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#B45309]" />
                    </a>
                  )}

                  {f.sources.fragdictionUrl && (
                    <a
                      href={f.sources.fragdictionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerHaptic('tap')}
                      className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#F3ECE1] whitespace-nowrap"
                    >
                      <span>View on Fragdiction</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#B45309]" />
                    </a>
                  )}

                  {f.sources.perfumeNetworkUrl && (
                    <a
                      href={f.sources.perfumeNetworkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerHaptic('tap')}
                      className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#F3ECE1] whitespace-nowrap"
                    >
                      <span>View on Perfume Network</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#B45309]" />
                    </a>
                  )}

                  {f.sources.whiffCultureUrl && (
                    <a
                      href={f.sources.whiffCultureUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerHaptic('tap')}
                      className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#F3ECE1] whitespace-nowrap"
                    >
                      <span>View on Whiff Culture</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#B45309]" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Data Export, Backup & Cloud Sync */}
      <section className="bg-[#F3ECE1] border border-[#D4C3AD] rounded-xl p-6 sm:p-8 space-y-6 shadow-[0_8px_28px_-14px_rgba(20,18,16,0.1)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4D8C7] pb-5">
          <div>
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] font-semibold text-[#0F766E]">
              <ShieldCheck className="w-4 h-4" />
              <span>Data Ownership &amp; Persistence</span>
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#141210] mt-1">
              Export, Backup &amp; Cloud Sync
            </h2>
            <p className="text-xs text-[#5A5046] mt-1">{syncStatusMessage}</p>
          </div>

          {userEmail ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#141210] font-medium">{userEmail}</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignOut();
                }}
                className="tactile-press px-4 py-2 bg-[#FAF7F2] border border-[#D4C3AD] text-[#141210] text-xs font-medium rounded-lg hover:bg-[#EAE0D0]"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onSignIn();
              }}
              className="tactile-press px-4 py-2.5 bg-[#0C0B0A] text-[#FAF7F2] text-xs font-medium rounded-lg hover:bg-[#1E1A17] whitespace-nowrap"
            >
              Sign In with Google for Cloud Sync
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              exportFragrancesToCsv(fragrances);
            }}
            className="tactile-press flex items-center justify-between p-4 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg hover:border-[#B45309] text-left"
          >
            <div>
              <p className="text-sm font-medium text-[#141210]">Export to CSV / Excel</p>
              <p className="text-xs text-[#6B5F52] mt-0.5">All notes, INR prices &amp; personal reviews</p>
            </div>
            <Download className="w-4 h-4 text-[#B45309] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              exportBackupJson(fragrances);
            }}
            className="tactile-press flex items-center justify-between p-4 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg hover:border-[#0F766E] text-left"
          >
            <div>
              <p className="text-sm font-medium text-[#141210]">Download JSON Backup</p>
              <p className="text-xs text-[#6B5F52] mt-0.5">Full archive snapshot for safekeeping</p>
            </div>
            <Download className="w-4 h-4 text-[#0F766E] shrink-0" />
          </button>

          <label
            onClick={() => triggerHaptic('subtle')}
            className="tactile-press flex items-center justify-between p-4 bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg hover:border-[#9F1239] cursor-pointer"
          >
            <div>
              <p className="text-sm font-medium text-[#141210]">Restore from JSON Backup</p>
              <p className="text-xs text-[#6B5F52] mt-0.5">Import previously exported archive</p>
            </div>
            <Upload className="w-4 h-4 text-[#9F1239] shrink-0" />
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
