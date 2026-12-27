'use client';

import type { AccentColor } from '@/lib/types';

// Dekorativ, blurrad färgklot-bakgrund (aria-hidden) i heros och sektioner.
// Gotcha: animClass (orb-float i globals.css) animerar `transform` och ersätter då
// inline-translate(-50%, -50%) — top/left anger alltså orbens hörn medan den animeras,
// men dess mitt vid reduced motion (animationen stängs av) eller animClass="".

interface GradientOrbProps {
  color: AccentColor;
  size?: number;
  top?: string;
  left?: string;
  right?: string;
  bottom?: string;
  opacity?: number;
  animClass?: string;
}

const ORB_CONFIG: Record<AccentColor, { color1: string; color2: string }> = {
  red: { color1: '#E30613', color2: '#a00410' },
  purple: { color1: '#8B5CF6', color2: '#5b21b6' },
  green: { color1: '#10B981', color2: '#047857' },
  blue: { color1: '#3B82F6', color2: '#1D4ED8' },
  orange: { color1: '#F59E0B', color2: '#b45309' },
};

export function GradientOrb({
  color,
  size = 500,
  top,
  left,
  right,
  bottom,
  opacity = 0.15,
  animClass = 'animate-orb-float',
}: GradientOrbProps) {
  const { color1, color2 } = ORB_CONFIG[color];

  return (
    <div
      aria-hidden="true"
      className={`absolute pointer-events-none rounded-full gradient-orb ${animClass}`}
      style={{
        width: size,
        height: size,
        top,
        left,
        right,
        bottom,
        background: `radial-gradient(circle, ${color1} 0%, ${color2} 40%, transparent 70%)`,
        opacity,
        filter: 'blur(60px)',
        transform: 'translate(-50%, -50%)',
      }}
    />
  );
}
