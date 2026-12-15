import { DraftPreviewSandbox } from '@/components/preview/DraftPreviewSandbox';

export const dynamic = 'force-dynamic';

export default function PreviewRootPage() {
  return <DraftPreviewSandbox initialPageSlug="index.html" />;
}

