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
        <div className="min-h-screen bg-[#FAF7F2] text-[#141210] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#F3ECE1] border border-[#D4C3AD] rounded-xl p-8 space-y-4">
            <h1 className="font-serif text-3xl text-[#141210]">Unable to load Scent Journal</h1>
            <p className="text-sm text-[#5A5046] leading-relaxed">
              Something interrupted the application state. Your locally saved journal entries remain safe in browser storage.
            </p>
            <p className="text-xs font-mono bg-[#FAF7F2] border border-[#D4C3AD] rounded-lg p-3 text-[#9F1239] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#0C0B0A] text-[#FAF7F2] text-sm font-medium rounded-lg hover:bg-[#1E1A17] transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
