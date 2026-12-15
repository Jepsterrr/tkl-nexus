'use client';

import { createContext, useContext, useRef } from 'react';
import type { RefObject } from 'react';
import { MotionConfig } from 'framer-motion';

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
