import type { Metadata } from 'next';
import { Unbounded, Hanken_Grotesk } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { LanguageProvider } from '@/components/providers/LanguageProvider';
import { SettingsProvider } from '@/components/providers/SettingsProvider';
import { HtmlLangSync } from '@/components/providers/HtmlLangSync';
import { ScrollProvider } from '@/components/providers/ScrollProvider';
import { ScrollContainer } from '@/components/providers/ScrollContainer';
import { ScrollResetter } from '@/components/providers/ScrollResetter';
import { GlobalBanner } from '@/components/layout/GlobalBanner';
import { CookieConsent } from '@/components/ui/CookieConsent';
import { NavbarStateProvider } from '@/components/providers/NavbarStateProvider';
import { toJsonLd } from '@/lib/json-ld';

const unbounded = Unbounded({
  variable: '--font-heading',
  subsets: ['latin'],
  weight: ['400', '600', '700', '800', '900'],
  display: 'swap',
});
const hankenGrotesk = Hanken_Grotesk({
  variable: '--font-body',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'TKL NEXUS – Karriärportal för LTU-studenter & Företag',
    template: '%s | TKL NEXUS',
  },
  description:
    'TKL NEXUS kopplar LTU-studenter och företag via exjobb, praktik, events och förmåner. Teknologkårens officiella arbetsmarknadsportal vid LTU.',
  keywords: [
    'LTU', 'Luleå tekniska universitet', 'Teknologkåren', 'TKL NEXUS',
    'exjobb', 'exjobb LTU', 'exjobb Luleå', 'examensarbete LTU',
    'praktik', 'praktik LTU', 'praktikplats Luleå',
    'trainee', 'traineeprogram ingenjör',
    'ingenjörsjobb', 'ingenjörsjobb Luleå', 'ingenjör', 'civilingenjör', 'högskoleingenjör',
    'karriär', 'karriärstart', 'studentjobb', 'nyexaminerad ingenjör',
    'arbetsmarknad', 'arbetsmarknadsportal', 'rekrytering LTU', 'rekrytera ingenjörer',
    'Luleå', 'Norrbotten', 'norra Sverige',
    'datateknik', 'maskinteknik', 'elektroteknik', 'industriell ekonomi', 'samhällsbyggnad',
    'employer branding LTU', 'kårförmåner', 'studentrabatt',
    'arbetsmarknadsdagar Luleå', 'nätverkande studenter',
  ],
  metadataBase: new URL('https://tklnexus.se'),
  verification: {
    google: 'Gimj9CssGTPnguypMNRxQlf1lcXFuDZOha5QteAmjlk',
  },
  icons: {
    icon: [
      { url: '/Logo/tkl-nexus.svg', type: 'image/svg+xml' },
      { url: '/Logo/favicon-96x96.png', type: 'image/png', sizes: '96x96' },
    ],
    apple: [{ url: '/Logo/apple-icon.png', sizes: '180x180' }],
  },
  openGraph: {
    siteName: 'TKL NEXUS',
    locale: 'sv_SE',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'TKL NEXUS' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'TKL NEXUS',
    alternateName: 'Teknologkårens Arbetsmarknadsportal',
    url: 'https://tklnexus.se',
    logo: {
      '@type': 'ImageObject',
      // Kvadratisk logga — inte og-bilden (1200×630). Google kräver minst 112×112.
      url: 'https://tklnexus.se/Logo/apple-icon.png',
      width: 180,
      height: 180,
    },
    description: 'TKL NEXUS är Teknologkårens officiella arbetsmarknadsportal vid Luleå tekniska universitet — kopplar samman LTU-studenter med exjobb, praktik och karriärmöjligheter.',
    email: 'ao@teknologkaren.se',
    sameAs: [
      'https://linkedin.com/in/tkl-nexus/',
      'https://instagram.com/tkl_nexus',
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Tekniktorget 3',
      postalCode: '977 54',
      addressLocality: 'Luleå',
      addressRegion: 'Norrbotten',
      addressCountry: 'SE',
    },
    parentOrganization: {
      '@type': 'Organization',
      name: 'Teknologkåren vid LTU',
      url: 'https://www.teknologkaren.se',
    },
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'TKL NEXUS',
    alternateName: 'TKL NEXUS',
    url: 'https://tklnexus.se',
    description: 'Arbetsmarknadsportal för LTU-studenter — exjobb, praktik, trainee och karriärevent.',
  };

  return (
    <html lang="sv" suppressHydrationWarning className={`${unbounded.variable} ${hankenGrotesk.variable} light`}>
      <head>
        {/* Blockerande skript: läser localStorage före första paint så temat inte blinkar.
            Nyckel ('tkl-theme') och giltiga värden måste hållas i synk med ThemeProvider.
            Kräver 'unsafe-inline' i script-src (next.config.ts + firebase.json). */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem('tkl-theme');if(!t||!['dark','light','system'].includes(t))t='light';var r=t==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;document.documentElement.classList.remove('dark','light');document.documentElement.classList.add(r);}catch(e){}})();` }} />
        {/* Favicon/apple-touch hanteras via metadata.icons ovan. */}
        {/* Hero-foton (admin-uppladdade) bor på Cloudinary — värm upp
            DNS+TLS direkt så fotot laddar snabbare när settings-svaret kommer */}
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(organizationSchema) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(websiteSchema) }} />
      </head>
      <body className="antialiased bg-cosmic-bg overflow-x-hidden">
        <LanguageProvider>
          <HtmlLangSync />
          <SettingsProvider>
            <ThemeProvider>
              <NavbarStateProvider>
                <ScrollProvider>
                  <ScrollResetter />
                  {/* Skip-länken måste vara första tabbstoppet — före banner
                      och cookie-dialog. lang="sv": texten är alltid svensk
                      även när html lang byts till en (server component). */}
                  <a href="#main-content" className="skip-nav" lang="sv">
                    Hoppa till innehåll
                  </a>
                  <GlobalBanner />
                  <Navbar />
                  <ScrollContainer>
                    {/* overflow-x: clip (inte hidden) — hidden gör <main> till scrollcontainer
                        och bryter position: sticky i sidinnehållet (t.ex. filterpanelen på /career).
                        hidden ligger kvar som fallback för webbläsare utan clip. */}
                    <main id="main-content" className="relative overflow-x-hidden supports-[overflow:clip]:overflow-x-clip">
                      {children}
                    </main>
                    <Footer />
                  </ScrollContainer>
                  {/* Visuellt fixerad i botten — sist i DOM så tabbordningen
                      matchar den visuella ordningen. */}
                  <CookieConsent />
                </ScrollProvider>
              </NavbarStateProvider>
            </ThemeProvider>
          </SettingsProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
