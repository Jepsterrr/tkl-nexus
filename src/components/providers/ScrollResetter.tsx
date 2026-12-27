'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useScrollContainer } from './ScrollProvider';

// Next.js återställer bara window-scroll vid navigering — den egna
// scrollcontainern (se ScrollProvider) måste nollställas här vid varje route-byte.
export function ScrollResetter() {
  const pathname = usePathname();
  const scrollRef = useScrollContainer();

  useEffect(() => {
    if (!scrollRef.current) return;
    const hash = window.location.hash;
    if (hash) {
      // Kort fördröjning (80 ms) så nya sidans innehåll hunnit montera hash-målet
      const timer = setTimeout(() => {
        const target = document.getElementById(hash.slice(1));
        if (!target) return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }, 80);
      return () => clearTimeout(timer);
    } else {
      scrollRef.current.scrollTop = 0;
    }
  }, [pathname, scrollRef]);

  return null;
}
