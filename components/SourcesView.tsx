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
  getStockLabel,
} from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';

interface SourcesViewProps {
  fragrances: FragranceEntry[];
  onRefreshAllPrices: () => void;
  isRefreshingPrices: boolean;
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
  onImportJson,
  userEmail,
  onSignIn,
  onSignOut,
  syncStatusMessage,
}) => {
  return (
    <div className="animate-atelier-reveal max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2D9C8] pb-6">
        <div>
          <p className="text-xs font-medium text-[#255E61]">Verified External References</p>
          <h1 className="font-serif text-4xl font-semibold text-[#101B2E] mt-1">
            Sources &amp; Links
          </h1>
          <p className="text-sm text-[#4F5A6B] mt-1">
            All external Fragrantica, Perfume Network, Second Theory, Fragdiction, and Whiff Culture product links live here so your comparison table and personal journal stay clean and readable.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onRefreshAllPrices();
          }}
          disabled={isRefreshingPrices}
          className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742] shadow-xs whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
          <span>{isRefreshingPrices ? 'Checking Indian Stores...' : 'Re-check Live Indian Prices'}</span>
        </button>
      </div>

      {/* External Reference Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {fragrances.map((f, idx) => (
          <article
            key={f.id}
            style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
            className="animate-atelier-card atelier-card-surface border border-[#E2D9C8] rounded-xl p-6 flex flex-col justify-between gap-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C5A76A]/60"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#596475]">
                <span className="font-semibold text-[#255E61]">{f.brand}</span>
                <span className="tabular-nums">Price checked: {f.pricing.lastChecked || '—'}</span>
              </div>

              <h2 className="font-serif text-2xl font-semibold text-[#101B2E]">{f.name}</h2>

              <p className="text-xs text-[#4F5A6B]">
                Note Source: <strong className="text-[#101B2E] font-medium">{f.sources.noteSourceLabel}</strong>
              </p>

              <p className="text-xs text-[#4F5A6B]">
                Best Indian Price: <strong className="font-mono text-[#101B2E] tabular-nums">{formatInr(f.pricing.sellingPriceInr)}</strong>{' '}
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
                          isBest ? 'bg-[#FAF8F3] border-[#C5A76A]' : 'bg-[#FAF8F3]/70 border-[#E2D9C8]'
                        }`}
                      >
                        <span className="font-medium text-[#101B2E] truncate">
                          {q.retailerName.replace(' India', '')}
                        </span>
                        <span className="font-mono tabular-nums whitespace-nowrap">
                          {q.sellingPriceInr !== null ? formatInr(q.sellingPriceInr) : '—'}
                          {q.stockStatus === 'sold_out' && (
                            <span className="font-sans text-[#8A2B2B] font-semibold ml-1.5">Sold Out</span>
                          )}
                          {q.stockStatus === 'unavailable' && (
                            <span className="font-sans text-[#7B8494] ml-1.5">Unavailable</span>
                          )}
                          {isBest && (
                            <span className="font-sans text-[#255E61] font-semibold ml-1.5">Best</span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#E2D9C8]">
              {f.sources.fragranticaUrl && (
                <a
                  href={f.sources.fragranticaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('tap')}
                  className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742] whitespace-nowrap"
                >
                  <span>View on Fragrantica</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {f.sources.secondTheoryUrl && (
                <a
                  href={f.sources.secondTheoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('tap')}
                  className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#EDE6DA] whitespace-nowrap"
                >
                  <span>View on Second Theory</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {f.sources.fragdictionUrl && (
                <a
                  href={f.sources.fragdictionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('tap')}
                  className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#EDE6DA] whitespace-nowrap"
                >
                  <span>View on Fragdiction</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {f.sources.perfumeNetworkUrl && (
                <a
                  href={f.sources.perfumeNetworkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('tap')}
                  className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#EDE6DA] whitespace-nowrap"
                >
                  <span>View on Perfume Network</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {f.sources.whiffCultureUrl && (
                <a
                  href={f.sources.whiffCultureUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic('tap')}
                  className="tactile-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#D8CEBC] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#EDE6DA] whitespace-nowrap"
                >
                  <span>View on Whiff Culture</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Data Export, Backup & Cloud Sync */}
      <section className="bg-[#EDF2EE] border border-[#CBD8CE] rounded-xl p-6 sm:p-8 space-y-6 shadow-[0_8px_28px_-14px_rgba(16,27,46,0.1)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#CBD8CE] pb-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#4C685D]">
              <ShieldCheck className="w-4 h-4" />
              <span>Data Ownership &amp; Persistence</span>
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#101B2E] mt-1">
              Export, Backup &amp; Cloud Sync
            </h2>
            <p className="text-xs text-[#435249] mt-1">{syncStatusMessage}</p>
          </div>

          {userEmail ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#101B2E] font-medium">{userEmail}</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSignOut();
                }}
                className="tactile-press px-4 py-2 bg-[#FAF8F3] border border-[#CBD8CE] text-[#101B2E] text-xs font-medium rounded-lg hover:bg-[#E2ECE4]"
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
              className="tactile-press px-4 py-2.5 bg-[#101B2E] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#182742] whitespace-nowrap"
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
            className="tactile-press flex items-center justify-between p-4 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg hover:border-[#255E61] text-left"
          >
            <div>
              <p className="text-sm font-medium text-[#101B2E]">Export to CSV / Excel</p>
              <p className="text-xs text-[#596475] mt-0.5">All notes, INR prices &amp; personal reviews</p>
            </div>
            <Download className="w-4 h-4 text-[#255E61] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              exportBackupJson(fragrances);
            }}
            className="tactile-press flex items-center justify-between p-4 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg hover:border-[#255E61] text-left"
          >
            <div>
              <p className="text-sm font-medium text-[#101B2E]">Download JSON Backup</p>
              <p className="text-xs text-[#596475] mt-0.5">Full archive snapshot for safekeeping</p>
            </div>
            <Download className="w-4 h-4 text-[#255E61] shrink-0" />
          </button>

          <label
            onClick={() => triggerHaptic('subtle')}
            className="tactile-press flex items-center justify-between p-4 bg-[#FAF8F3] border border-[#CBD8CE] rounded-lg hover:border-[#255E61] cursor-pointer"
          >
            <div>
              <p className="text-sm font-medium text-[#101B2E]">Restore from JSON Backup</p>
              <p className="text-xs text-[#596475] mt-0.5">Import previously exported archive</p>
            </div>
            <Upload className="w-4 h-4 text-[#255E61] shrink-0" />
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
