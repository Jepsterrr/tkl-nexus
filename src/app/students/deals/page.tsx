import type { Metadata } from 'next';
import { toJsonLd } from '@/lib/json-ld';
import { DEALS_ENABLED } from '@/lib/features';
import dealsJsonLd from '@/lib/generated/deals-jsonld.json';
import { DealsContent } from './DealsContent';

export const metadata: Metadata = {
  alternates: { canonical: '/students/deals' },
  // noindex så länge funktionen är avstängd — sidan finns kvar men ska inte synas i sök.
  robots: DEALS_ENABLED ? undefined : { index: false, follow: false },
  title: 'Studentförmåner & Rabatter för LTU-studenter | NEXUS Deals',
  description:
    'Exklusiva rabatter, erbjudanden och förmåner för kårmedlemmar i Teknologkåren vid Luleå tekniska universitet. Spara pengar som LTU-student med NEXUS Deals.',
  keywords: [
    'studentförmåner LTU', 'studentrabatt Luleå', 'kårförmåner Teknologkåren',
    'nexus deals', 'rabatter LTU-studenter', 'erbjudanden kårmedlem LTU',
  ],
  openGraph: {
    title: 'Studentförmåner & Rabatter för LTU-studenter | NEXUS Deals',
    description:
      'Exklusiva rabatter och förmåner för kårmedlemmar i Teknologkåren vid Luleå tekniska universitet.',
    url: 'https://tklnexus.se/students/deals',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
};

export default function DealsPage() {
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Hem', item: 'https://tklnexus.se/' },
      { '@type': 'ListItem', position: 2, name: 'Studenter', item: 'https://tklnexus.se/students' },
      { '@type': 'ListItem', position: 3, name: 'NEXUS Deals', item: 'https://tklnexus.se/students/deals' },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(breadcrumb) }} />
      {/* deals-jsonld.json genereras från publicerade deals av scripts/generate-seo-data.mjs (körs i deploy-workflowet) */}
      {dealsJsonLd.itemListElement.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(dealsJsonLd) }} />
      )}
      {/* Server-renderad sammanfattning för crawlers — listan i DealsContent laddas först på klienten */}
      <p className="sr-only">
        NEXUS Deals samlar exklusiva rabatter, erbjudanden och förmåner för dig som är kårmedlem vid Luleå tekniska universitet. Spara pengar på programvara, utrustning, mat och tjänster under din studietid. Förmånerna uppdateras löpande av TKL NEXUS arbetsmarknadsgrupp.
      </p>
      <DealsContent />
    </>
  );
}
