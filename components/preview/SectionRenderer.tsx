import React, { Suspense } from 'react';
import { ComponentNode, PageModel, Theme } from '@/lib/schemas/blueprint';
import { ComponentRenderer } from './ComponentRenderer';
import { SkeletonGrid, SkeletonDetail } from '@/components/registry/definitions/skeleton';

export interface SectionRendererProps {
  section: ComponentNode;
  page?: PageModel;
  theme?: Theme;
  dataContext?: {
    products?: any[];
    inventory?: any[];
    orders?: any[];
    logistics?: any[];
    settings?: any;
    store?: any;
    isLoading?: boolean;
    [key: string]: any;
  };
  interactive?: boolean;
  selectedComponentId?: string | null;
  onSelectComponent?: (id: string) => void;
  activeViewport?: 'desktop' | 'laptop' | 'tablet' | 'mobile';
}

export const SectionRenderer: React.FC<SectionRendererProps> = ({
  section,
  page,
  theme,
  dataContext,
  interactive = false,
  selectedComponentId,
  onSelectComponent,
  activeViewport,
}) => {
  // If section is explicitly marked hidden
  if (section.visibility?.hidden) {
    return null;
  }

  // Active simulated viewport visibility filter
  if (activeViewport && section.visibility) {
    if (activeViewport === 'mobile' && section.visibility.mobile === false) return null;
    if (activeViewport === 'tablet' && section.visibility.tablet === false) return null;
    if (activeViewport === 'desktop' && section.visibility.desktop === false) return null;
  }

  // Responsive CSS class helpers (only apply desktop/tablet media-query hiding when not simulating mobile/tablet)
  const responsiveClasses: string[] = [];
  if (!activeViewport || activeViewport === 'desktop') {
    if (section.visibility?.desktop === false) responsiveClasses.push('lg:hidden');
    if (section.visibility?.tablet === false) responsiveClasses.push('md:max-lg:hidden');
    if (section.visibility?.mobile === false) responsiveClasses.push('max-md:hidden');
  }

  const isStickyHeader = section.type === 'header' && section.props?.sticky !== false;
  const barPlacement = String(section.props?.barPlacement || '');
  const isStickyAnnouncement =
    section.type === 'announcement-bar' &&
    (['sticky', 'sticky-top', 'floating-top'].includes(barPlacement) || section.props?.sticky === true);
  const stickyWrapperClass = isStickyAnnouncement
    ? 'sticky top-0 z-50'
    : isStickyHeader
      ? 'sticky top-0 z-40'
      : section.styles?.position
        ? ''
        : 'relative';
  const sectionWrapperStyle: React.CSSProperties | undefined =
    section.styles?.zIndex !== undefined || section.styles?.order !== undefined
      ? {
          ...(section.styles?.zIndex !== undefined ? { zIndex: section.styles.zIndex } : {}),
          ...(section.styles?.order !== undefined ? { order: section.styles.order } : {}),
        }
      : undefined;

  // Product sections get a scoped Suspense boundary with a skeleton fallback.
  // Initial data loading is also handled inside the commerce renderers from
  // dataContext.isLoading, so the fallback only covers a suspending subtree.
  const isProductGrid = section.type === 'product-grid';
  const isProductDetail = section.type === 'product-detail';

  const renderSkeletonFallback = () => {
    if (isProductGrid) {
      return <SkeletonGrid count={8} columns={4} columnsMobile={1} data-testid="product-grid-skeleton" />;
    }
    if (isProductDetail) {
      return <SkeletonDetail data-testid="product-detail-skeleton" />;
    }
    return (
      <div className="py-12 px-4 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-900/30">
        <div className="sovereign-anim-shimmer w-12 h-12 mx-auto rounded-xl bg-gradient-to-br from-slate-800/90 via-slate-700/40 to-slate-800/90 mb-4" />
        <div className="sovereign-anim-shimmer h-4 w-1/3 mx-auto rounded bg-slate-800 mb-2" />
        <div className="sovereign-anim-shimmer h-3 w-1/2 mx-auto rounded bg-slate-700" />
      </div>
    );
  };

  return (
    <div
      data-section-id={section.id}
      data-section-type={section.type}
      style={sectionWrapperStyle}
      className={`w-full ${stickyWrapperClass} ${responsiveClasses.join(' ')}`}
    >
      {isProductGrid || isProductDetail ? (
        <Suspense fallback={renderSkeletonFallback()}>
          <ComponentRenderer
            node={section}
            page={page}
            theme={theme}
            dataContext={dataContext}
            interactive={interactive}
            selectedComponentId={selectedComponentId}
            onSelectComponent={onSelectComponent}
            activeViewport={activeViewport}
          />
        </Suspense>
      ) : (
        <ComponentRenderer
          node={section}
          page={page}
          theme={theme}
          dataContext={dataContext}
          interactive={interactive}
          selectedComponentId={selectedComponentId}
          onSelectComponent={onSelectComponent}
          activeViewport={activeViewport}
        />
      )}
    </div>
  );
};