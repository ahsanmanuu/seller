'use client';

import React from 'react';

/**
 * Shared skeleton/shimmer primitives using existing Tailwind tokens and design system.
 * Reuses the existing shimmer animation from globals.css (.sovereign-anim-shimmer).
 * Matches the progressive loading shadow skeleton from published storefront (lib/generator/js.ts).
 */

// Skeleton shape variants matching product card image shapes
export type SkeletonShape = 'square' | 'portrait' | 'landscape' | 'tall' | 'rounded-2xl' | 'squircle' | 'circle' | 'arched' | 'pill';

interface SkeletonImageProps {
  shape?: SkeletonShape;
  className?: string;
  'data-testid'?: string;
}

export function SkeletonImage({ shape = 'square', className = '', 'data-testid': testId }: SkeletonImageProps) {
  const shapeClass = {
    square: 'aspect-square',
    portrait: 'aspect-[3/4]',
    landscape: 'aspect-[4/3]',
    tall: 'aspect-[2/3]',
    'rounded-2xl': 'aspect-square rounded-2xl',
    squircle: 'aspect-square rounded-[28px]',
    circle: 'aspect-square rounded-full',
    arched: 'aspect-[4/5] rounded-t-full rounded-b-xl',
    pill: 'aspect-[4/5] rounded-full',
  }[shape];

  const roundedClass = shape === 'square' ? 'rounded-xl' : 
    shape === 'portrait' ? 'rounded-xl' :
    shape === 'landscape' ? 'rounded-xl' :
    shape === 'tall' ? 'rounded-xl' :
    shape === 'rounded-2xl' ? 'rounded-2xl' :
    shape === 'squircle' ? 'rounded-[28px]' :
    shape === 'circle' ? 'rounded-full' :
    shape === 'arched' ? 'rounded-t-full rounded-b-xl' :
    shape === 'pill' ? 'rounded-full' : 'rounded-xl';

  return (
    <div 
      className={`sovereign-anim-shimmer ${shapeClass} ${roundedClass} bg-gradient-to-br from-slate-800/90 via-slate-700/40 to-slate-800/90 shadow-inner ${className}`}
      data-testid={testId}
      aria-hidden="true"
    />
  );
}

interface SkeletonTextLineProps {
  width?: 'full' | '3/4' | '1/2' | '1/3' | '2/3' | '4/5' | '1/4' | (string & {});
  height?: 'h-3' | 'h-3.5' | 'h-4' | 'h-5' | 'h-6' | 'h-8' | (string & {});
  className?: string;
  'data-testid'?: string;
}

export function SkeletonTextLine({ width = 'full', height = 'h-4', className = '', 'data-testid': testId }: SkeletonTextLineProps) {
  const widthMap: Record<string, string> = {
    full: 'w-full',
    '3/4': 'w-3/4',
    '1/2': 'w-1/2',
    '1/3': 'w-1/3',
    '2/3': 'w-2/3',
  };
  const widthClass = widthMap[width] ?? width;

  return (
    <div 
      className={`sovereign-anim-shimmer ${height} ${widthClass} rounded bg-slate-800 ${className}`}
      data-testid={testId}
      aria-hidden="true"
    />
  );
}

interface SkeletonBadgeProps {
  className?: string;
  'data-testid'?: string;
}

export function SkeletonBadge({ className = '', 'data-testid': testId }: SkeletonBadgeProps) {
  return (
    <div 
      className={`sovereign-anim-shimmer h-5 w-16 rounded bg-slate-800 ${className}`}
      data-testid={testId}
      aria-hidden="true"
    />
  );
}

interface SkeletonButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost';
  width?: 'full' | 'w-16' | 'w-20' | 'w-24' | 'w-32' | (string & {});
  className?: string;
  'data-testid'?: string;
}

export function SkeletonButton({ variant = 'primary', width = 'full', className = '', 'data-testid': testId }: SkeletonButtonProps) {
  const variantClass = variant === 'primary' 
    ? 'bg-emerald-500/20' 
    : variant === 'secondary' 
      ? 'bg-slate-700' 
      : 'bg-slate-800';
  
  const widthClass = typeof width === 'string' ? width : 'w-full';

  return (
    <div 
      className={`sovereign-anim-shimmer h-7 ${widthClass} rounded-lg ${variantClass} ${className}`}
      data-testid={testId}
      aria-hidden="true"
    />
  );
}

interface SkeletonCardProps {
  shape?: SkeletonShape;
  showCategory?: boolean;
  showTitle?: boolean;
  showDescription?: boolean;
  showPrice?: boolean;
  showComparePrice?: boolean;
  showDiscountBadge?: boolean;
  showAssuredTag?: boolean;
  showMaterialIcon?: boolean;
  showTrustStrips?: boolean;
  showCTA?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function SkeletonCard({
  shape = 'square',
  showCategory = true,
  showTitle = true,
  showDescription = false,
  showPrice = true,
  showComparePrice = false,
  showDiscountBadge = false,
  showAssuredTag = true,
  showMaterialIcon = true,
  showTrustStrips = true,
  showCTA = true,
  className = '',
  'data-testid': testId,
}: SkeletonCardProps) {
  return (
    <article 
      className={`sovereign-product-card product-card group bg-slate-900/50 border border-slate-800 rounded-xl hover:border-emerald-500/50 p-4 space-y-3 flex flex-col justify-between overflow-hidden ${className}`}
      data-testid={testId}
      aria-hidden="true"
    >
      <div className="relative aspect-square overflow-hidden bg-slate-950 rounded-xl">
        <SkeletonImage shape={shape} />
      </div>

      <div className="space-y-2.5 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5">
          {(showCategory || showAssuredTag) && (
            <div className="flex flex-wrap items-center gap-2 w-full justify-between">
              {showCategory && (
                <SkeletonTextLine width="1/3" height="h-3" />
              )}
              {showAssuredTag && (
                <SkeletonBadge />
              )}
            </div>
          )}

          {showTitle && (
            <SkeletonTextLine width="4/5" height="h-4" />
          )}

          {showDescription && (
            <SkeletonTextLine width="full" height="h-3.5" />
          )}

          {showMaterialIcon && (
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300 pt-0.5">
              <span className="material-symbols-outlined text-[13px] leading-none shrink-0 text-amber-400" aria-hidden="true">auto_awesome</span>
              <SkeletonTextLine width="2/3" height="h-3" />
            </div>
          )}

          {showTrustStrips && (
            <div className="flex items-center gap-x-2.5 gap-y-1.5 pt-1 text-[10px] text-slate-400 flex-wrap">
              <SkeletonBadge />
              <SkeletonTextLine width="1/2" height="h-3" />
              <SkeletonTextLine width="1/2" height="h-3" />
              <SkeletonTextLine width="1/3" height="h-3" />
            </div>
          )}
        </div>

        <div className="pt-2 flex flex-wrap gap-2 items-center justify-between border-t border-slate-800/80">
          <div className="flex flex-wrap items-baseline gap-1.5">
            {showPrice && (
              <SkeletonTextLine width="w-20" height="h-5" />
            )}
            {showComparePrice && (
              <>
                <SkeletonTextLine width="w-20" height="h-4" className="line-through" />
                {showDiscountBadge && (
                  <SkeletonTextLine width="w-10" height="h-4" className="bg-rose-500/15 border border-rose-500/20 rounded" />
                )}
              </>
            )}
          </div>
          {showCTA && (
            <SkeletonButton variant="primary" width="w-20" />
          )}
        </div>
      </div>
    </article>
  );
}

interface SkeletonGridProps {
  count?: number;
  columns?: 1 | 2 | 3 | 4 | 6;
  columnsMobile?: 1 | 2;
  shape?: SkeletonShape;
  gap?: 4 | 6;
  className?: string;
  'data-testid'?: string;
}

export function SkeletonGrid({
  count = 8,
  columns = 4,
  columnsMobile = 1,
  shape = 'square',
  gap = 6,
  className = '',
  'data-testid': testId,
}: SkeletonGridProps) {
  const gridColsClass = 
    columnsMobile === 2 
      ? `grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-${columns}`
      : `grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-${columns}`;

  return (
    <div 
      className={`sovereign-products-grid grid ${gridColsClass} gap-${gap} ${className}`}
      data-testid={testId}
      aria-busy="true"
      aria-label="Loading product grid"
    >
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} shape={shape} data-testid={`${testId}-card-${i}`} />
      ))}
    </div>
  );
}

interface SkeletonPaginationProps {
  showPrevious?: boolean;
  showNext?: boolean;
  showNumbers?: boolean;
  currentPage?: number;
  totalPages?: number;
  className?: string;
  'data-testid'?: string;
}

export function SkeletonPagination({
  showPrevious = true,
  showNext = true,
  showNumbers = true,
  currentPage = 1,
  totalPages = 5,
  className = '',
  'data-testid': testId,
}: SkeletonPaginationProps) {
  return (
    <nav 
      className={`flex items-center justify-center gap-2 ${className}`}
      data-testid={testId}
      aria-label="Pagination loading"
      aria-busy="true"
    >
      {showPrevious && (
        <SkeletonButton variant="secondary" width="w-10" data-testid={`${testId}-prev`} />
      )}
      {showNumbers && Array.from({ length: Math.min(totalPages, 5) }, (_, i) => (
        <SkeletonButton 
          key={i} 
          variant={i + 1 === currentPage ? 'primary' : 'secondary'} 
          width="w-10" 
          data-testid={`${testId}-page-${i + 1}`} 
        />
      ))}
      {showNext && (
        <SkeletonButton variant="secondary" width="w-10" data-testid={`${testId}-next`} />
      )}
    </nav>
  );
}

interface SkeletonInfiniteScrollProps {
  isLoading?: boolean;
  hasMore?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function SkeletonInfiniteScroll({
  isLoading = true,
  hasMore = true,
  className = '',
  'data-testid': testId,
}: SkeletonInfiniteScrollProps) {
  return (
    <div
      className={`w-full py-4 flex items-center justify-center ${className}`}
      data-testid={testId}
      aria-busy={isLoading}
      aria-live="polite"
      aria-atomic="true"
    >
      {isLoading && hasMore && (
        <div className="flex items-center gap-2 text-slate-400 text-xs">
          <div className="sovereign-scroll-spinner w-4 h-4 border-2 border-emerald-500/50 border-t-emerald-500 rounded-full animate-spin" aria-hidden="true" />
          <span>Loading more artisan masterpieces…</span>
        </div>
      )}
      {!isLoading && !hasMore && (
        <div className="text-xs text-slate-400 py-4 flex items-center justify-center gap-1.5 font-medium">
          <span className="text-emerald-400 text-sm">✓</span> All artisan masterpieces shown
        </div>
      )}
    </div>
  );
}

interface SkeletonDetailProps {
  shape?: SkeletonShape;
  showGallery?: boolean;
  showBreadcrumb?: boolean;
  showTitle?: boolean;
  showPrice?: boolean;
  showComparePrice?: boolean;
  showTrustRibbon?: boolean;
  showDeliveryEstimate?: boolean;
  showSpecs?: boolean;
  showProvenance?: boolean;
  showTabs?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function SkeletonDetail({
  shape = 'square',
  showGallery = true,
  showBreadcrumb = true,
  showTitle = true,
  showPrice = true,
  showComparePrice = true,
  showTrustRibbon = true,
  showDeliveryEstimate = true,
  showSpecs = true,
  showProvenance = true,
  showTabs = true,
  className = '',
  'data-testid': testId,
}: SkeletonDetailProps) {
  return (
    <section 
      className={`py-10 px-4 sm:py-16 sm:px-6 max-w-6xl mx-auto min-h-[75vh] ${className}`}
      data-testid={testId}
      aria-busy="true"
      aria-label="Loading product details"
    >
      {showBreadcrumb && (
        <div className="text-xs text-slate-400 mb-6 flex items-center gap-2">
          <SkeletonTextLine width="w-12" height="h-3" />
          <span>/</span>
          <SkeletonTextLine width="w-12" height="h-3" />
          <span>/</span>
          <SkeletonTextLine width="w-24" height="h-3" className="text-slate-200" />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-start">
        {showGallery && (
          <div className="space-y-4">
            <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
              <SkeletonImage shape={shape} />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-800">
                  <SkeletonImage shape="square" />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-6">
          {showTitle && (
            <div className="space-y-2">
              <SkeletonTextLine width="1/3" height="h-3" className="text-emerald-400 font-semibold uppercase tracking-wider" />
              <SkeletonTextLine width="3/4" height="h-8" className="font-bold text-white" />
            </div>
          )}

          {(showPrice || showComparePrice) && (
            <div className="flex items-baseline gap-2">
              {showPrice && <SkeletonTextLine width="w-24" height="h-8" className="font-bold text-emerald-400 font-mono" />}
              {showComparePrice && <SkeletonTextLine width="w-24" height="h-5" className="text-slate-400 line-through font-mono" />}
              {showComparePrice && <SkeletonTextLine width="w-16" height="h-4" className="text-[10px] font-bold text-rose-400 bg-rose-500/15 border border-rose-500/20 px-1 py-0.2 rounded" />}
            </div>
          )}

          {showTrustRibbon && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/60">
              <SkeletonBadge />
              <SkeletonBadge />
              <SkeletonBadge />
              <SkeletonBadge />
            </div>
          )}

          {showDeliveryEstimate && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
              <SkeletonTextLine width="w-1/2" height="h-4" className="text-emerald-400 font-semibold" />
              <SkeletonTextLine width="w-3/4" height="h-4" className="font-mono text-emerald-400 text-lg" />
              <SkeletonTextLine width="w-full" height="h-3" className="text-slate-400 text-xs" />
            </div>
          )}

          {showTabs && (
            <div className="flex border-b border-slate-800 gap-1 pb-1">
              <SkeletonButton variant="primary" width="w-28" />
              <SkeletonButton variant="secondary" width="w-28" />
              <SkeletonButton variant="secondary" width="w-28" />
              <SkeletonButton variant="secondary" width="w-28" />
            </div>
          )}

          {showSpecs && (
            <div className="space-y-3" data-testid={`${testId}-specs`}>
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <SkeletonTextLine width="w-1/3" height="h-3" className="text-slate-400 font-medium" />
                  <SkeletonTextLine width="w-1/2" height="h-3" className="text-white font-mono text-right" />
                </div>
              ))}
            </div>
          )}

          {showProvenance && (
            <div className="space-y-3 pt-4 border-t border-slate-800" data-testid={`${testId}-provenance`}>
              <SkeletonTextLine width="w-1/3" height="h-4" className="text-slate-400 font-semibold uppercase tracking-wider" />
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-2">
                  <SkeletonTextLine width="w-1/4" height="h-3" className="text-slate-400" />
                  <SkeletonTextLine width="w-1/2" height="h-3" className="text-white" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// Export a factory for creating skeleton variants with custom counts
export function createSkeletonGrid(variants: { count: number; shape?: SkeletonShape }[]) {
  return variants.map(({ count, shape }) => <SkeletonGrid key={count} count={count} shape={shape} />);
}

const skeletonPrimitives = {
  SkeletonImage,
  SkeletonTextLine,
  SkeletonBadge,
  SkeletonButton,
  SkeletonCard,
  SkeletonGrid,
  SkeletonPagination,
  SkeletonInfiniteScroll,
  SkeletonDetail,
};

export default skeletonPrimitives;