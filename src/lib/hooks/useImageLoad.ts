import { useState, useEffect } from 'react';

/**
 * Förladdar en bild och returnerar true när den laddats — används för att tona
 * in hero-/campusfoton först när de finns. Vid laddningsfel förblir den false.
 */
export function useImageLoad(url: string | null): boolean {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!url) return;
    setLoaded(false);
    const img = new Image();
    img.onload = () => setLoaded(true);
    img.src = url;
    return () => { img.onload = null; };
  }, [url]);
  return loaded;
}
