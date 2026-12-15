import { DraftPreviewSandbox } from '@/components/preview/DraftPreviewSandbox';

export const dynamic = 'force-dynamic';

export default function PreviewDraftPage() {
  return <DraftPreviewSandbox initialPageSlug="draft" />;
}
