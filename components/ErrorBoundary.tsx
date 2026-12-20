/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-obsidian-950 text-ivory-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-obsidian-850 border border-white/10 rounded-xl p-8 space-y-5 shadow-2xl">
            <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-gold-500">
              Fragpedia Recovery
            </p>
            <h1 className="font-serif text-3xl text-ivory-100">Unable to render Fragpedia</h1>
            <p className="text-sm text-ash-400 leading-relaxed">
              Something interrupted the application state. Your locally saved journal entries and cloud-synced archive remain intact.
            </p>
            <p className="text-xs font-mono bg-obsidian-900 border border-white/10 rounded-lg p-3.5 text-error-500 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="tactile-press px-5 py-2.5 bg-gold-500 text-obsidian-950 text-xs font-semibold rounded-lg hover:bg-[#D6AA5B] transition-colors"
            >
              Reload Fragpedia
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
