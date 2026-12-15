'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/admin/shared/ConfirmDialog';
import { AdminRowActions } from '@/components/admin/shared/AdminRowActions';
import { adminRowCls, expiredBadgeCls } from '@/components/admin/shared/formStyles';
import { getAllCareer, deleteCareer, toggleCareerPublished } from '@/lib/services/career';
import { startOfTodayStockholmIso } from '@/lib/services/firestore-helpers';
import type { TKLCareer, CareerType } from '@/lib/schemas/career';

const TYPE_LABELS: Record<CareerType, string> = {
  exjobb:  'Exjobb',
  jobb:    'Jobb',
  sommarjobb: 'Sommarjobb',
  praktik: 'Praktik',
  trainee: 'Trainee',
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }).toUpperCase();
}

type FilterMode = 'all' | 'published' | 'draft' | 'expired';

// Samma gräns som publika getPublishedCareer (deadline >= idag 00:00 Stockholm)
function isExpired(deadlineIso?: string): boolean {
  if (!deadlineIso) return false;
  const d = new Date(deadlineIso);
  if (isNaN(d.getTime())) return false;
  return d < new Date(startOfTodayStockholmIso());
}

export function CareersContent() {
  const [items, setItems] = useState<TKLCareer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [fetchKey, setFetchKey] = useState(0);
  const loadedOnce = useRef(false);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [toggling, setToggling] = useState<Record<string, boolean>>({});
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TKLCareer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Skelettet bara vid första laddningen — fokus-refetch ska inte tappa scroll/fokus
    if (!loadedOnce.current) setLoading(true);
    setError(false);
    getAllCareer()
      .then(data => {
        if (!cancelled) {
          loadedOnce.current = true;
          setItems(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [fetchKey]);

  useEffect(() => {
    const onFocus = () => setFetchKey(k => k + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const handleToggle = async (item: TKLCareer) => {
    setToggleError(null);
    setToggling(t => ({ ...t, [item.id]: true }));
    try {
      await toggleCareerPublished(item.id);
      setItems(all =>
        all.map(c => (c.id === item.id ? { ...c, published: !c.published } : c))
      );
    } catch {
      setToggleError('Kunde inte ändra publiceringsstatus. Försök igen.');
    } finally {
      setToggling(t => ({ ...t, [item.id]: false }));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteCareer(deleteTarget.id);
      setItems(all => all.filter(c => c.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch {
      setDeleteError('Kunde inte ta bort annonsen. Försök igen.');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = items.filter(c => {
    if (filter === 'published') return c.published && !isExpired(c.deadline);
    if (filter === 'draft')     return !c.published && !isExpired(c.deadline);
    if (filter === 'expired')   return isExpired(c.deadline);
    return true;
  });

  return (
    <div className="min-h-full bg-[oklch(12%_0.01_265)] text-[oklch(88%_0.01_265)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="font-(family-name:--font-heading) text-2xl font-bold text-[oklch(88%_0.01_265)]">
            Jobb & Exjobb
          </h1>
          <Link
            href="/admin/career/new"
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-[oklch(55%_0.12_265)] text-white hover:bg-[oklch(60%_0.12_265)] transition-colors"
          >
            Ny annons
          </Link>
        </div>

        {/* Filterrad */}
        <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Filtrera annonser">
          {([
            { mode: 'all',      label: 'Alla' },
            { mode: 'published',label: 'Publicerade' },
            { mode: 'draft',    label: 'Utkast' },
            { mode: 'expired',  label: 'Utgångna' },
          ] as const).map(({ mode, label }) => (
            <button
              key={mode}
              type="button"
              aria-pressed={filter === mode}
              onClick={() => setFilter(mode)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                filter === mode
                  ? mode === 'expired'
                    ? 'bg-[oklch(55%_0.15_50)] text-white'
                    : 'bg-[oklch(55%_0.12_265)] text-white'
                  : 'bg-[oklch(18%_0.012_265)] text-[oklch(50%_0.02_265)] hover:text-[oklch(75%_0.01_265)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Fel-meddelanden */}
        {toggleError && (
          <p className="mb-4 text-xs text-[oklch(65%_0.2_25)]" role="alert">{toggleError}</p>
        )}
        {deleteError && (
          <p className="mb-4 text-xs text-[oklch(65%_0.2_25)]" role="alert">{deleteError}</p>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-px" role="status" aria-busy="true" aria-label="Laddar annonser">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-4 px-4 py-3 rounded-lg animate-pulse bg-[oklch(18%_0.012_265)]"
              >
                <div className="w-16 h-5 rounded bg-[oklch(22%_0.012_265)] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 rounded bg-[oklch(22%_0.012_265)]" />
                  <div className="h-3 w-32 rounded bg-[oklch(22%_0.012_265)]" />
                </div>
                <div className="flex gap-2">
                  <div className="w-7 h-7 rounded bg-[oklch(22%_0.012_265)]" />
                  <div className="w-7 h-7 rounded bg-[oklch(22%_0.012_265)]" />
                  <div className="w-7 h-7 rounded bg-[oklch(22%_0.012_265)]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Fel */}
        {!loading && error && (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <p className="text-sm text-[oklch(65%_0.2_25)]">
              Kunde inte hämta annonser. Kontrollera anslutningen.
            </p>
            <button
              type="button"
              onClick={() => setFetchKey(k => k + 1)}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[oklch(18%_0.012_265)] text-[oklch(55%_0.02_265)] hover:text-[oklch(80%_0.01_265)] transition-colors"
            >
              Försök igen
            </button>
          </div>
        )}

        {/* Tom state */}
        {!loading && !error && filtered.length === 0 && items.length > 0 && (
          <p className="py-16 text-center text-sm text-[oklch(50%_0.02_265)]">Inga annonser matchar filtret.</p>
        )}
        {!loading && !error && items.length === 0 && (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <p className="text-sm text-[oklch(50%_0.02_265)]">Inga annonser ännu.</p>
            <Link
              href="/admin/career/new"
              className="text-sm font-medium text-[oklch(55%_0.12_265)] hover:text-[oklch(65%_0.12_265)] transition-colors underline underline-offset-2"
            >
              Skapa den första
            </Link>
          </div>
        )}

        {/* Lista */}
        {!loading && !error && filtered.length > 0 && (
          <ul className="space-y-px" role="list" aria-label="Annonstlista">
            {filtered.map(item => (
              <li
                key={item.id}
                className={adminRowCls({ published: item.published, expired: isExpired(item.deadline) })}
              >
                {/* Typ-badge */}
                <div className="w-16 shrink-0">
                  <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[oklch(18%_0.012_265)] text-[oklch(55%_0.02_265)]">
                    {TYPE_LABELS[item.type]}
                  </span>
                </div>

                {/* Mitten: titel + meta */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`font-(family-name:--font-body) font-medium text-sm truncate ${isExpired(item.deadline) ? 'text-[oklch(55%_0.01_265)]' : 'text-[oklch(88%_0.01_265)]'}`}>
                      {item.title}
                    </p>
                    {isExpired(item.deadline) && (
                      <span className={expiredBadgeCls}>Utgången</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-[oklch(50%_0.02_265)] truncate">
                      {item.company}
                    </span>
                    {item.location && (
                      <>
                        <span className="text-[oklch(32%_0.012_265)]">·</span>
                        <span className="text-xs text-[oklch(45%_0.02_265)] truncate">
                          {item.location}
                        </span>
                      </>
                    )}
                    {item.deadline && (
                      <>
                        <span className="text-[oklch(32%_0.012_265)]">·</span>
                        <span className="text-xs text-[oklch(45%_0.02_265)]">
                          {formatDate(item.deadline)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Åtgärder */}
                <AdminRowActions
                  published={item.published}
                  toggling={toggling[item.id] ?? false}
                  deleting={deleting}
                  editHref={`/admin/career/edit?id=${item.id}`}
                  title={item.title}
                  resourceLabel="annons"
                  onToggle={() => handleToggle(item)}
                  onDelete={() => { setDeleteError(null); setDeleteTarget(item); }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Radera annons?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" tas bort permanent och kan inte återställas.`
            : ''
        }
        confirmLabel={deleting ? 'Raderar…' : 'Ta bort'}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
        destructive
      />
    </div>
  );
}
