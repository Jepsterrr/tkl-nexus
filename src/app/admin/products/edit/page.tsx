import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EditProductContent } from './EditProductContent';

export const metadata: Metadata = { title: 'Redigera produkt — TKL Admin' };

// /edit?id=… istället för [id]-segment: dynamiska routes kräver Cloud Functions,
// som saknas på Spark. Suspense krävs för useSearchParams i Content-komponenten.
export default function EditProductPage() {
  return (
    <Suspense>
      <EditProductContent />
    </Suspense>
  );
}
