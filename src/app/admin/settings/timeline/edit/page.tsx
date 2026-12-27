import { Suspense } from 'react';
import type { Metadata } from "next";
import { TimelineForm } from "@/components/admin/settings/TimelineForm";

export const metadata: Metadata = { title: "Redigera tidslinjpost — TKL Admin" };

// /edit?id=… istället för [id]-segment: dynamiska routes kräver Cloud Functions,
// som saknas på Spark. Suspense krävs för useSearchParams i TimelineForm.
export default function EditTimelinePage() {
  return (
    <Suspense>
      <TimelineForm mode="edit" />
    </Suspense>
  );
}
