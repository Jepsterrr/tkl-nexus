'use client';

import { useEffect, useId, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { useHideNavbarWhileOpen } from '@/components/providers/NavbarStateProvider';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: React.ReactNode;
  /** Primär åtgärd — ligger fast i sheetens botten (utanför scrollytan), alltid synlig */
  footer?: React.ReactNode;
  /**
   * Fokusmål vid stängning när triggern inte längre är synlig — t.ex. när sheeten
   * stängs av en resize till ≥lg och den lg:hidden-dolda filterknappen försvunnit.
   */
  fallbackFocus?: () => HTMLElement | null;
}

/** Synlig och fokuserbar — display:none (lg:hidden) ger inga client rects */
const isFocusable = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el.isConnected && el.getClientRects().length > 0;

/**
 * Mobil bottom-sheet. Native <dialog> + showModal(): inert bakgrund, fokusfälla,
 * Esc och mobilens bakåtgest (cancel-eventet) sköts av plattformen.
 * Döljs från lg och uppåt (föräldern stänger den vid resize).
 * Används för mobilfiltren i CareerContent.tsx.
 */
export function BottomSheet({ open, onClose, title, closeLabel, children, footer, fallbackFocus }: BottomSheetProps) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const sheetRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Senaste onClose i en ref — effekten nedan ska bara köras när `open` ändras,
  // annars flyttas fokus till stängknappen vid varje omrendering (t.ex. vid skrivning i sökfältet).
  const onCloseRef = useRef(onClose);
  const fallbackFocusRef = useRef(fallbackFocus);
  useEffect(() => {
    onCloseRef.current = onClose;
    fallbackFocusRef.current = fallbackFocus;
  }, [onClose, fallbackFocus]);

  // Navbaren glider undan (samma mönster som CareerDrawer) — annars ligger den
  // odämpad och klickbar ovanför den modala sheeten. Den släpps i onExitComplete.
  const releaseNavbar = useHideNavbarWhileOpen(open);

  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const el = sheetRef.current;
    if (el && !el.open) el.showModal();
    closeRef.current?.focus();
  }, [open]);

  // Fokus återställs först när dialogen avmonterats (efter exit-animationen) —
  // innan dess är sidan inert bakom den modala dialogen och fokus går inte att flytta dit.
  const handleExitComplete = () => {
    releaseNavbar();
    const prev = previouslyFocused.current;
    previouslyFocused.current = null;
    if (isFocusable(prev)) prev.focus();
    else fallbackFocusRef.current?.()?.focus();
  };

  return (
    <AnimatePresence onExitComplete={handleExitComplete}>
      {open && (
          <motion.dialog
            key="sheet"
            ref={sheetRef}
            aria-labelledby={titleId}
            // Esc/bakåtgest: stoppa den omedelbara stängningen så exit-animationen hinner köras
            onCancel={(e) => { e.preventDefault(); onCloseRef.current(); }}
            // Klick på ::backdrop träffar själva <dialog>-elementet (innehållet ligger i barn)
            onClick={(e) => { if (e.target === e.currentTarget) onCloseRef.current(); }}
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="bottom-sheet fixed inset-x-0 top-auto bottom-0 m-0 p-0 w-full max-w-none lg:hidden flex flex-col rounded-t-3xl max-h-[85svh] text-inherit"
            style={{ background: 'var(--drawer-bg)', border: 0, borderTop: '1px solid var(--drawer-border)' }}
          >
            {/* Greppindikator — ren visuell markör */}
            {/* pt (inte mt) — marginalen skulle bli en klickyta på själva <dialog> och stänga sheeten */}
            <div className="pt-2.5" aria-hidden="true">
              <div className="mx-auto h-1 w-10 rounded-full" style={{ background: 'var(--glass-border-subtle)' }} />
            </div>
            <div className="flex items-center justify-between px-5 pt-2 pb-3">
              <h2 id={titleId} className="font-heading font-bold hero-text text-base">{title}</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                className="flex items-center justify-center w-11 h-11 -mr-1.5 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--text-blue)"
                style={{ background: 'var(--about-card-bg)', border: '1px solid var(--about-card-border)' }}
              >
                <X className="w-4 h-4 hero-text-muted" aria-hidden="true" />
              </button>
            </div>
            <div
              className={`min-h-0 overflow-y-auto overscroll-contain px-5 ${
                footer ? 'pb-4' : 'pb-[max(1.5rem,env(safe-area-inset-bottom))]'
              }`}
            >
              {children}
            </div>
            {/* Fast footer — flex-syskon till scrollytan, så den syns oavsett scrollposition */}
            {footer && (
              <div
                className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
                style={{ borderTop: '1px solid var(--drawer-border)', background: 'var(--drawer-bg)' }}
              >
                {footer}
              </div>
            )}
          </motion.dialog>
      )}
    </AnimatePresence>
  );
}
