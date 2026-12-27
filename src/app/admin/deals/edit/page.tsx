import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EditDealContent } from './EditDealContent';

export const metadata: Metadata = { title: 'Redigera deal — TKL Admin' };

// /edit?id=… istället för [id]-segment: dynamiska routes kräver Cloud Functions,
// som saknas på Spark. Suspense krävs för useSearchParams i Content-komponenten.
export default function EditDealPage() {
  return (
    <Suspense>
      <EditDealContent />
    </Suspense>
  );
}
