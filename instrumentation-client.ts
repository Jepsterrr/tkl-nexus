import { ANALYTICS_ENABLED } from './src/lib/analytics';

// ANALYTICS_ENABLED styr init här, cookie-bannern och alla capture()-anrop.
// posthog-js importeras dynamiskt så biblioteket aldrig hamnar i bundlen när
// flaggan är av. Utan nyckel (t.ex. E2E i CI) initieras PostHog inte alls.
// Inget skickas eller sparas (persistence 'memory') förrän besökaren godkänt i
// CookieConsent — optInAnalytics() i src/lib/analytics.ts byter då läge.
// NEXT_PUBLIC_POSTHOG_HOST = Cloudflare-proxyn (workers/nx-proxy); värden måste
// finnas i CSP:n i både next.config.ts och firebase.json.
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
if (ANALYTICS_ENABLED && POSTHOG_KEY) {
  void import('posthog-js').then(({ default: posthog }) => {
    posthog.init(POSTHOG_KEY, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com',
      ui_host: 'https://eu.posthog.com',
      defaults: '2026-01-30',
      persistence: 'memory',
      opt_out_capturing_by_default: true,
      capture_exceptions: true,
      capture_pageleave: true,
      disable_session_recording: true,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      debug: process.env.NODE_ENV === 'development',
    });
  });
}
