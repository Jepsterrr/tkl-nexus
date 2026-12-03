'use client';

/** Radformat — matchar JobRow (tät lista på /career). */
function RowSkeleton() {
  return (
    <div
      className="rounded-xl px-4 py-3.5 sm:px-5 grid gap-x-6 gap-y-2 items-center md:grid-cols-[minmax(0,1fr)_auto]"
      style={{ background: 'var(--about-card-bg)', border: '1px solid var(--about-card-border)' }}
      aria-hidden="true"
    >
      <div className="space-y-2">
        <div className="flex gap-3">
          <div className="skeleton-shimmer h-3.5 w-28 rounded-full" />
          <div className="skeleton-shimmer h-3.5 w-14 rounded-full" />
        </div>
        <div className="skeleton-shimmer h-5 w-3/4 rounded-lg" />
        <div className="skeleton-shimmer h-3 w-1/3 rounded-full" />
      </div>
      <div className="skeleton-shimmer h-3 w-32 rounded-full" />
    </div>
  );
}

export function JobCardSkeleton({ count = 2 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => <RowSkeleton key={i} />)}
    </>
  );
}
