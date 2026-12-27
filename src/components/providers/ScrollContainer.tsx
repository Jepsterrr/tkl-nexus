'use client';

import { useScrollContainer } from './ScrollProvider';

export function ScrollContainer({ children }: { children: React.ReactNode }) {
  const scrollRef = useScrollContainer();

  // Fånga klick på hash-länkar inom sidan innan Next.js-routern gör det.
  // Annars försöker routern scrolla window (body har overflow:hidden) — inget händer.
  function handleHashClick(e: React.MouseEvent<HTMLDivElement>) {
    const anchor = (e.target as Element).closest('a[href^="#"]');
    if (!anchor) return;
    const hash = anchor.getAttribute('href');
    if (!hash || hash === '#') return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    e.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    // preventDefault stoppar webbläsarens fokusflytt — flytta fokus själv så skip-länken fungerar
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }

  return (
    <div ref={scrollRef} className="scroll-container" onClickCapture={handleHashClick}>
      {children}
    </div>
  );
}
