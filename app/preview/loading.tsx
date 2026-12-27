import React from 'react';
import { SkeletonGrid, SkeletonTextLine } from '@/components/registry/definitions/skeleton';

export default function PreviewLoading() {
  return (
    <main
      className="w-full py-10 px-4 sm:py-16 sm:px-6"
      aria-busy="true"
      aria-label="Loading storefront preview"
      data-testid="preview-route-skeleton"
    >
      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        <div className="sh-loader-overlay is-page pointer-events-none" role="status" aria-live="polite">
          <div className="sh-loader-card">
            <div className="sh-spinner" aria-hidden="true" />
            <div className="sh-loader-label">Loading Storefront…</div>
            <div className="sh-load-bar"><i /></div>
          </div>
        </div>
        <div className="space-y-2 border-b border-slate-800 pb-4">
          <SkeletonTextLine width="1/3" height="h-3" />
          <SkeletonTextLine width="1/2" height="h-6" />
        </div>
        <SkeletonGrid count={8} columns={4} columnsMobile={1} gap={6} data-testid="product-grid-skeleton" />
      </div>
    </main>
  );
}
