'use client';

import { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}

/**
 * Native <dialog> + showModal(): inert bakgrund, fokusfälla och Esc sköts av
 * plattformen. Fokus startar på Avbryt — Enter direkt efter "ta bort"-klicket
 * ska aldrig radera något.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Ta bort',
  onConfirm,
  onCancel,
  destructive = true,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Anroparna skickar inline-pilar — i en ref så att effekten bara körs när `open` ändras
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      // Dialogen är redan avmonterad här (open=false → null) — sidan är inte längre inert
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      // Esc: låt föräldern stänga via state i stället för att dialogen stänger sig själv
      onCancel={(e) => { e.preventDefault(); onCancelRef.current(); }}
      // Klick på ::backdrop träffar <dialog>-elementet självt (innehållet ligger i panelen)
      onClick={(e) => { if (e.target === e.currentTarget) onCancelRef.current(); }}
      className="confirm-dialog w-full max-w-sm m-auto p-0 rounded-xl bg-transparent border-0"
    >
      <div className="p-6 rounded-xl bg-[oklch(14%_0.012_265)] border border-[oklch(28%_0.015_265)]">
        <h2
          id="confirm-dialog-title"
          className="font-(family-name:--font-heading) text-sm font-bold text-[oklch(88%_0.01_265)] mb-2"
        >
          {title}
        </h2>
        <p id="confirm-dialog-desc" className="text-sm text-[oklch(57%_0.02_265)] mb-6 leading-relaxed">
          {description}
        </p>
        <div className="flex justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[oklch(55%_0.02_265)] hover:text-[oklch(80%_0.01_265)] transition-colors rounded-lg"
          >
            Avbryt
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
              destructive
                ? 'bg-[oklch(38%_0.18_25)] text-[oklch(88%_0.06_25)] hover:bg-[oklch(43%_0.2_25)]'
                : 'bg-[oklch(40%_0.14_265)] text-white hover:bg-[oklch(45%_0.14_265)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
