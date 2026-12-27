'use client';

import { useEffect } from 'react';
import { useLanguage } from './LanguageProvider';

// <html lang="sv"> är hårdkodat i layout.tsx (server) — synka attributet vid
// språkbyte så skärmläsare och stavningskontroll använder rätt språk.
export function HtmlLangSync() {
  const { locale } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
