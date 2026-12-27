'use client';

import { createContext, useContext, useRef } from 'react';
import type { RefObject } from 'react';
import { MotionConfig } from 'framer-motion';

// Sajten scrollar inte i window: body har overflow:hidden och allt innehåll
// scrollar i .scroll-container (ScrollContainer.tsx, globals.css). Lyssna därför
// på useScrollContainer() — window.scrollY och scroll-events på window är alltid 0/tysta.
const ScrollContext = createContext<RefObject<HTMLDivElement | null>>({ current: null });

export function ScrollProvider({ children }: { children: React.ReactNode }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  return (
    <ScrollContext.Provider value={scrollRef}>
      {/* Appglobalt: prefers-reduced-motion stänger av transform/layout-animationer överallt */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ScrollContext.Provider>
  );
}

export function useScrollContainer(): RefObject<HTMLDivElement | null> {
  return useContext(ScrollContext);
}
