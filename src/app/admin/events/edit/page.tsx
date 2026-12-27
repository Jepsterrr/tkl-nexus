import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EditEventContent } from './EditEventContent';

export const metadata: Metadata = { title: 'Redigera event — TKL Admin' };

// /edit?id=… istället för [id]-segment: dynamiska routes kräver Cloud Functions,
// som saknas på Spark. Suspense krävs för useSearchParams i Content-komponenten.
export default function EditEventPage() {
  return (
    <Suspense>
      <EditEventContent />
    </Suspense>
  );
}
