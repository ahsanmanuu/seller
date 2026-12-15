import { DraftPreviewSandbox } from '@/components/preview/DraftPreviewSandbox';

export const dynamic = 'force-dynamic';

interface PreviewCatchAllPageProps {
  params: {
    slug: string[];
  };
}

export default function PreviewCatchAllPage({ params }: PreviewCatchAllPageProps) {
  const slugPath = params?.slug ? params.slug.join('/') : 'shop.html';
  return <DraftPreviewSandbox initialPageSlug={slugPath} />;
}

