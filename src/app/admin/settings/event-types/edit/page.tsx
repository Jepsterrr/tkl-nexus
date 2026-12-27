import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EditEventTypeContent } from './EditEventTypeContent';

export const metadata: Metadata = { title: 'Redigera eventtyp — TKL Admin' };

// /edit?id=… istället för [id]-segment: dynamiska routes kräver Cloud Functions,
// som saknas på Spark. Suspense krävs för useSearchParams i Content-komponenten.
export default function EditEventTypePage() {
  return (
    <Suspense>
      <EditEventTypeContent />
    </Suspense>
  );
}
