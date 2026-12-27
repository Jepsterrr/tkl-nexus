import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EditCareerContent } from './EditCareerContent';

export const metadata: Metadata = { title: 'Redigera annons — TKL Admin' };

// /edit?id=… istället för [id]-segment: dynamiska routes kräver Cloud Functions,
// som saknas på Spark. Suspense krävs för useSearchParams i Content-komponenten.
export default function EditCareerPage() {
  return (
    <Suspense>
      <EditCareerContent />
    </Suspense>
  );
}
