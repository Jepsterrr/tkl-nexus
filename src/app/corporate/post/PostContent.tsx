'use client';

// Inlämningsformulär för företag (annons/event/deal). Skriver INGET till Firestore —
// submit bygger ett mailto-mail till kårens adress (settings/contact.email) med fälten
// namngivna som i Firestore-schemat, och en admin lägger sedan in posten manuellt.
// Sidans egen Firestore-läsning är eventtyperna (settings/eventTypes/items) i Event-fliken.

import { useState, useEffect, useRef } from 'react';
import { capture } from '@/lib/analytics';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Briefcase, CalendarDays, Gift, CheckCircle, Link as LinkIcon, Paperclip, CheckCircle2 } from 'lucide-react';
import { EventTypeCard } from '@/components/ui/EventTypeCard';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { useLanguage } from '@/components/providers/LanguageProvider';
// Service-lagret importeras dynamiskt i effekten — statisk import drar in
// Firestore-SDK:t (~145 kB gzip) i sidans hydration-bundle och försämrar LCP.
import type { TKLEventType } from '@/lib/schemas/eventType';
import type { CareerType, OrgType } from '@/lib/schemas/career';
import { useSettings } from '@/components/providers/SettingsProvider';
import { GradientOrb } from '@/components/ui/GradientOrb';
import { StaggerReveal, RevealItem } from '@/components/motion/StaggerReveal';
import { ACCENT_COLOR_MAP } from '@/lib/types';
import { DEALS_ENABLED } from '@/lib/features';
import { buildMailto, type MailtoResult } from '@/lib/mailto';

// Types

type ActiveTab = 'opportunity' | 'event' | 'deal';

interface OpportunityForm {
  contactName: string;
  contactEmail: string;
  title: string;
  titleEn: string;
  company: string;
  orgType: OrgType;
  type: CareerType | '';
  location: string;
  startDate: string;
  deadline: string;
  applyUrl: string;
  description: string;
  descriptionEn: string;
  requirements: string;
  requirementsEn: string;
  studentTask: string;
  studentTaskEn: string;
}

interface EventForm {
  contactName: string;
  contactEmail: string;
  title: string;
  titleEn: string;
  date: string;
  endDate: string;
  location: string;
  section: 'data' | 'geo' | 'i' | 'maskin' | 'general' | '';
  description: string;
  descriptionEn: string;
}

interface DealForm {
  contactName: string;
  contactEmail: string;
  company: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  discountCode: string;
  discount: string;
  link: string;
  logoUrl: string;
  logoMode: 'url' | 'attach';
}

// Initial state

const EMPTY_OPPORTUNITY: OpportunityForm = {
  contactName: '', contactEmail: '', title: '', titleEn: '',
  company: '', orgType: 'company', type: '', location: '', startDate: '',
  deadline: '', applyUrl: '', description: '', descriptionEn: '',
  requirements: '', requirementsEn: '', studentTask: '', studentTaskEn: '',
};

const EMPTY_EVENT: EventForm = {
  contactName: '', contactEmail: '', title: '', titleEn: '',
  date: '', endDate: '', location: '', section: '',
  description: '', descriptionEn: '',
};

const EMPTY_DEAL: DealForm = {
  contactName: '', contactEmail: '', company: '', title: '',
  titleEn: '', description: '', descriptionEn: '',
  discountCode: '', discount: '', link: '', logoUrl: '', logoMode: 'url',
};

// Mailto builders

function field(label: string, value: string): string {
  return `${label}: ${value || '(ej angivet)'}`;
}

// Långa body kapas till MAILTO_MAX_LENGTH i buildMailto (src/lib/mailto.ts).
type Mailto = MailtoResult;

function buildOpportunityMailto(f: OpportunityForm, email: string): Mailto {
  const subject = `[NEXUS Portal] ${f.type} – ${f.company} – ${f.title}`;
  const body = [
    '=== TKL NEXUS — Ny inlämning ===',
    'Typ: Annons (jobb, exjobb, sommarjobb m.fl.)',
    `Inlämnad: ${new Date().toLocaleDateString('sv-SE')}`,
    '',
    '--- KONTAKTUPPGIFTER ---',
    field('Kontaktperson', f.contactName),
    field('Kontakt-e-post', f.contactEmail),
    '',
    '--- ANNONSDATA (career) ---',
    field('title', f.title),
    field('titleEn', f.titleEn),
    field('company', f.company),
    field('type', f.type),
    field('orgType', f.orgType),
    field('location', f.location),
    field('startDate', f.startDate),
    field('deadline', f.deadline),
    field('applyUrl', f.applyUrl),
    field('description (sv)', f.description),
    field('descriptionEn', f.descriptionEn),
    field('requirements (sv)', f.requirements),
    field('requirementsEn', f.requirementsEn),
    ...(f.type === 'exjobb'
      ? [field('studentTask (sv)', f.studentTask), field('studentTaskEn', f.studentTaskEn)]
      : []),
    field('contactName', f.contactName),
    field('contactEmail', f.contactEmail),
    '',
    '--- NOTERINGAR ---',
    'Samling: career',
    'published: false (sätt till true vid publicering)',
  ].join('\n');
  return buildMailto(email, subject, body);
}

function buildEventMailto(
  f: EventForm,
  email: string,
  eventTypeName: string,
  hidden: string[]
): Mailto {
  const subject = `[Event] ${f.contactName} (${f.contactEmail}) – ${f.title}`;
  const body = [
    '=== TKL NEXUS — Ny inlämning ===',
    'Typ: Event',
    `Inlämnad: ${new Date().toLocaleDateString('sv-SE')}`,
    '',
    '--- KONTAKTUPPGIFTER ---',
    field('Kontaktperson', f.contactName),
    field('Kontakt-e-post', f.contactEmail),
    '',
    '--- EVENTDATA (events) ---',
    field('eventType', eventTypeName),
    field('title', f.title),
    field('titleEn', f.titleEn),
    field('date', f.date),
    !hidden.includes('endDate') ? field('endDate', f.endDate) : null,
    !hidden.includes('location') ? field('location', f.location) : field('location', '(TKL väljer lokal)'),
    !hidden.includes('section') ? field('section', f.section) : null,
    field('description (sv)', f.description),
    field('descriptionEn', f.descriptionEn),
    '',
    '--- NOTERINGAR ---',
    'Samling: events',
    'published: false (sätt till true vid publicering)',
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
  return buildMailto(email, subject, body);
}

function buildDealMailto(f: DealForm, email: string): Mailto {
  const subject = `[Deal] ${f.company} – ${f.title}`;
  const body = [
    '=== TKL NEXUS — Ny inlämning ===',
    'Typ: Deal',
    `Inlämnad: ${new Date().toLocaleDateString('sv-SE')}`,
    '',
    '--- KONTAKTUPPGIFTER ---',
    field('Kontaktperson', f.contactName),
    field('Kontakt-e-post', f.contactEmail),
    '',
    '--- DEALDATA (deals) ---',
    field('company', f.company),
    field('title', f.title),
    field('titleEn', f.titleEn),
    field('description (sv)', f.description),
    field('descriptionEn', f.descriptionEn),
    field('discountCode', f.discountCode),
    field('discount', f.discount),
    field('link', f.link),
    field('logoUrl', f.logoMode === 'attach' ? '(Bifogad i mailet)' : f.logoUrl),
    '',
    '--- NOTERINGAR ---',
    'Samling: deals',
    'published: false (sätt till true vid publicering)',
  ].join('\n');
  return buildMailto(email, subject, body);
}

// Shared styles

// --input-border (3:1, WCAG 1.4.11) — inte glass-border-subtle (~1,2:1, osynlig kant).
// Fokusring 2px i solid accent — 1px/40% opak var knappt urskiljbar.
const inputCls =
  // text-base på mobil: < 16px får iOS Safari att zooma vid fokus
  'w-full rounded-xl px-4 py-3 text-base sm:text-sm transition-all duration-150 outline-none ' +
  'bg-(--glass-bg-subtle) border border-(--input-border) ' +
  'text-(--foreground) placeholder:text-(--muted-foreground) ' +
  'focus:ring-2 focus:ring-(--text-blue)';

const labelCls = 'block text-xs font-semibold tracking-wide text-(--hero-text-muted) mb-1.5';

// Component

export function PostContent() {
  const { t, locale } = useLanguage();
  const cp = t.corporatePost;
  const colors = ACCENT_COLOR_MAP['blue'];
  const { contact } = useSettings();
  // Fallback tills settings/contact laddats (eller om dokumentet saknas)
  const recipientEmail = contact?.email ?? 'ao@teknologkaren.se';

  const [activeTab, setActiveTab] = useState<ActiveTab>('opportunity');
  const [opp, setOpp] = useState<OpportunityForm>(EMPTY_OPPORTUNITY);
  const [evt, setEvt] = useState<EventForm>(EMPTY_EVENT);
  const [deal, setDeal] = useState<DealForm>(EMPTY_DEAL);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  // Kapad mailto-body: 'pending' = urklippsskrivningen inte avgjord (renderar inget),
  // sedan 'copied' | 'notCopied'. copySeq skyddar mot att en gammal promise skriver över ny submit.
  const [longBody, setLongBody] = useState<'pending' | 'copied' | 'notCopied' | null>(null);
  const copySeq = useRef(0);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [eventTypes, setEventTypes] = useState<TKLEventType[]>([]);
  const [eventTypesLoading, setEventTypesLoading] = useState(true);
  const [eventTypesError, setEventTypesError] = useState(false);
  const [eventTypesKey, setEventTypesKey] = useState(0);
  const eventTypesLoaded = useRef(false);
  const [selectedEventTypeId, setSelectedEventTypeId] = useState('');
  const successRef = useRef<HTMLDivElement>(null);

  // Eventtyper hämtas lazy första gången Event-fliken öppnas, sedan aldrig igen
  // (eventTypesLoaded). eventTypesKey bumpas av "Försök igen" efter fel.
  useEffect(() => {
    if (activeTab !== 'event' || eventTypesLoaded.current) return;
    let active = true;
    setEventTypesLoading(true);
    setEventTypesError(false);
    import('@/lib/services/eventTypes')
      .then((m) => m.getPublishedEventTypes())
      .then((types) => {
        if (!active) return;
        eventTypesLoaded.current = true;
        setEventTypes(types);
        setEventTypesLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setEventTypesError(true);
        setEventTypesLoading(false);
      });
    return () => { active = false; };
  }, [activeTab, eventTypesKey]);

  // Submitknappen avmonteras vid success — flytta fokus till kvittot så det annonseras
  useEffect(() => {
    if (submitted) successRef.current?.focus();
  }, [submitted]);

  function touch(id: string) {
    setTouched(prev => new Set([...prev, id]));
  }

  function switchTab(id: ActiveTab) {
    setActiveTab(id);
    setTouched(new Set());
    capture('corporate_tab_changed', { tab: id });
  }

  function hasFieldErr(id: string, value: string): boolean {
    return touched.has(id) && !value.trim();
  }

  function hasEmailErr(id: string, value: string): boolean {
    if (!touched.has(id)) return false;
    return !value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function fieldErr(id: string, value: string) {
    if (!hasFieldErr(id, value)) return null;
    return <span id={`error-${id}`} role="alert" className="block mt-1 text-xs text-red-400 light:text-red-700">{cp.validation.required}</span>;
  }

  function emailErr(id: string, value: string) {
    if (!touched.has(id)) return null;
    const msg = !value.trim() ? cp.validation.required
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? cp.validation.invalidEmail
      : null;
    if (!msg) return null;
    return <span id={`error-${id}`} role="alert" className="block mt-1 text-xs text-red-400 light:text-red-700">{msg}</span>;
  }

  const selectedEventType = eventTypes.find((et) => et.id === selectedEventTypeId) ?? null;
  const eventHidden = selectedEventType?.hiddenFields ?? [];

  // Alla obligatoriska fält för aktiv flik, i dokumentordning — används för
  // att visa fel och flytta fokus när submit trycks med ogiltigt formulär.
  function requiredFields(): { id: string; invalid: boolean }[] {
    const emailInvalid = !contactEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail);
    const shared = [
      { id: 'contactName', invalid: !contactName.trim() },
      { id: 'contactEmail', invalid: emailInvalid },
    ];
    if (activeTab === 'opportunity') {
      return [
        ...shared,
        { id: 'opp-title', invalid: !opp.title.trim() },
        { id: 'opp-company', invalid: !opp.company.trim() },
        { id: 'opp-type', invalid: !opp.type },
        { id: 'opp-location', invalid: !opp.location.trim() },
        { id: 'opp-deadline', invalid: !opp.deadline.trim() },
      ];
    }
    if (activeTab === 'event') {
      return [
        ...shared,
        { id: 'evt-type-label', invalid: !selectedEventType },
        { id: 'evt-title', invalid: !evt.title.trim() },
        { id: 'evt-date', invalid: !evt.date.trim() },
        ...(eventHidden.includes('endDate') ? [] : [{ id: 'evt-endDate', invalid: !evt.endDate.trim() }]),
        ...(eventHidden.includes('location') ? [] : [{ id: 'evt-location', invalid: !evt.location.trim() }]),
        ...(eventHidden.includes('section') ? [] : [{ id: 'evt-section', invalid: !evt.section }]),
        { id: 'evt-desc', invalid: !evt.description.trim() },
      ];
    }
    return [
      ...shared,
      { id: 'deal-company', invalid: !deal.company.trim() },
      { id: 'deal-title', invalid: !deal.title.trim() },
      { id: 'deal-desc', invalid: !deal.description.trim() },
    ];
  }

  function focusFirstInvalid(fields: { id: string; invalid: boolean }[]) {
    const first = fields.find((f) => f.invalid);
    if (!first) return;
    const el = document.getElementById(first.id);
    if (!el) return;
    if (!/^(input|select|textarea|button|a)$/i.test(el.tagName)) el.tabIndex = -1;
    el.focus();
  }

  function handleSubmit() {
    // Submit är aldrig disabled — en död knapp utan felmeddelanden förklarar
    // inte VARFÖR den inte fungerar. Visa felen och fokusera första i stället.
    const fields = requiredFields();
    if (fields.some((f) => f.invalid)) {
      setTouched((prev) => new Set([...prev, ...fields.map((f) => f.id)]));
      focusFirstInvalid(fields);
      return;
    }
    let mail: Mailto;
    if (activeTab === 'opportunity') mail = buildOpportunityMailto({ ...opp, contactName, contactEmail }, recipientEmail);
    else if (activeTab === 'event') mail = buildEventMailto(
      { ...evt, contactName, contactEmail },
      recipientEmail,
      selectedEventType ? (locale === 'en' && selectedEventType.nameEn ? selectedEventType.nameEn : selectedEventType.name) : '',
      eventHidden
    );
    else mail = buildDealMailto({ ...deal, contactName, contactEmail }, recipientEmail);
    capture('corporate_form_submitted', {
      tab_type: activeTab,
      company: activeTab === 'opportunity' ? opp.company : activeTab === 'deal' ? deal.company : evt.title,
    });
    // Kapad body (URL-gräns): lägg hela texten i urklipp (skrivning är tillåten, läsning
    // inte). Navigering och success väntar inte på promisen — noten visas först när den avgjorts.
    const seq = ++copySeq.current;
    if (mail.truncated) {
      setLongBody('pending');
      const settle = (result: 'copied' | 'notCopied') => {
        if (copySeq.current === seq) setLongBody(result);
      };
      try {
        const write = navigator.clipboard?.writeText(mail.body);
        if (write) write.then(() => settle('copied'), () => settle('notCopied'));
        else settle('notCopied');
      } catch {
        settle('notCopied');
      }
    } else {
      setLongBody(null);
    }
    window.location.href = mail.url;
    setSubmitted(true);
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, currentId: ActiveTab) {
    const tabs: ActiveTab[] = DEALS_ENABLED ? ['opportunity', 'event', 'deal'] : ['opportunity', 'event'];
    const idx = tabs.indexOf(currentId);
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    else return;
    e.preventDefault();
    const nextId = tabs[nextIdx];
    switchTab(nextId);
    document.getElementById(`tab-${nextId}`)?.focus();
  }

  const TABS: { id: ActiveTab; label: string; Icon: typeof Briefcase }[] = [
    { id: 'opportunity', label: cp.tabs.opportunity, Icon: Briefcase },
    { id: 'event', label: cp.tabs.event, Icon: CalendarDays },
    ...(DEALS_ENABLED ? [{ id: 'deal' as const, label: cp.tabs.deal, Icon: Gift }] : []),
  ];

  const requiredDot = <span className="text-[#3B82F6] ml-0.5">*</span>;

  return (
    <>
      {/* HERO */}
      <section
        className="relative pt-32 pb-12 px-4 sm:px-6 lg:px-8 overflow-hidden"
        aria-labelledby="post-hero-heading"
      >
        {/* depth-0: atmospheric orbs */}
        <GradientOrb color="blue" size={500} top="0%" left="60%" opacity={0.06} />
        <GradientOrb color="blue" size={300} top="40%" left="-5%" opacity={0.04} />

        {/* depth-1: diagonal grid */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, rgba(59,130,246,0.07) 0px, rgba(59,130,246,0.07) 1px, transparent 1px, transparent 40px),' +
              'repeating-linear-gradient(45deg, rgba(59,130,246,0.04) 0px, rgba(59,130,246,0.04) 1px, transparent 1px, transparent 40px)',
          }}
          aria-hidden="true"
        />

        {/* depth-2: hero content */}
        <div className="relative max-w-3xl mx-auto z-10">
          <StaggerReveal>
            <RevealItem>
              <Link
                href="/corporate"
                className="inline-flex items-center gap-2 min-h-11 -mt-3 mb-5 text-sm font-medium transition-colors duration-150 hover:opacity-80"
                style={{ color: colors.hex }}
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                {cp.backLabel}
              </Link>
            </RevealItem>

            <RevealItem>
              <span
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold mb-6"
                style={{
                  background: colors.bg,
                  border: `1px solid ${colors.border}`,
                  color: colors.hex,
                }}
              >
                {cp.badge}
              </span>
            </RevealItem>

            {/* hero-reveal (CSS) — LCP-elementet får inte vänta på hydration */}
            <div className="hero-reveal">
              <h1
                id="post-hero-heading"
                className="hero-text mb-4"
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontWeight: 900,
                  lineHeight: 0.95,
                  letterSpacing: '-0.04em',
                  fontSize: 'clamp(2.5rem, 5vw + 0.5rem, 5rem)',
                }}
              >
                {cp.heading}
                <br />
                <span style={{ color: colors.hex }}>{cp.headingAccent}</span>
              </h1>
            </div>

            <RevealItem>
              <p className="hero-text-muted text-base sm:text-lg leading-relaxed max-w-[56ch]">
                {cp.description}
              </p>
            </RevealItem>
          </StaggerReveal>
        </div>
      </section>

      {/* TAB NAVIGATION — sticky (fungerar för att <main> har overflow-x: clip, se layout.tsx).
          Offseten följer --navbar-height (72px mobil, 98px lg, globals.css). data-sticky-subnav
          ger extra scroll-padding-top i globals.css så att fokuserade fält inte hamnar under raden. */}
      <div
        data-sticky-subnav
        className="sticky top-(--navbar-height) z-20 py-4 px-4 sm:px-6 lg:px-8"
        style={{
          background: 'var(--cosmic-bg)',
          borderBottom: '1px solid var(--glass-border-subtle)',
        }}
      >
        <div className="max-w-5xl mx-auto">
          <div
            role="tablist"
            aria-label={cp.badge}
            className="inline-flex gap-2 p-1 rounded-2xl"
            style={{
              background: 'var(--glass-bg-subtle)',
              border: '1px solid var(--glass-border-subtle)',
            }}
          >
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`panel-${id}`}
                  id={`tab-${id}`}
                  // Roving tabindex — Tab ska bara stanna på aktiv flik (APG tabs)
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => switchTab(id)}
                  onKeyDown={(e) => handleTabKeyDown(e, id)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 min-h-11"
                  style={
                    isActive
                      ? {
                          background: colors.bg,
                          border: `1px solid ${colors.border}`,
                          // textColor (temasäker) — rå hex ger bara ~3,1:1 i ljust tema
                          color: colors.textColor,
                          boxShadow: `0 0 16px ${colors.glow}`,
                        }
                      : {
                          background: 'transparent',
                          border: '1px solid transparent',
                          color: 'var(--hero-text-muted)',
                        }
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* FORM CARD */}
      <section className="px-4 sm:px-6 lg:px-8 py-8 pb-24">
        <div className="max-w-5xl mx-auto">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
          >
            {/* ph-no-capture: PostHog fångar inte formulärets innehåll (kontaktuppgifter) */}
            <div
              className="ph-no-capture rounded-3xl p-6 sm:p-8 space-y-8"
              style={{
                background: 'var(--about-card-bg)',
                border: '1px solid var(--about-card-border)',
              }}
            >
              {/* Contact fields (shared across all tabs) */}
              <fieldset>
                <legend
                  className="text-base font-bold hero-text mb-5"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {cp.contact.sectionTitle}
                </legend>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contactName" className={labelCls}>
                      {cp.contact.name}{requiredDot}
                    </label>
                    <input
                      id="contactName"
                      type="text"
                      maxLength={120}
                      autoComplete="name"
                      aria-required="true"
                      aria-invalid={hasFieldErr('contactName', contactName) || undefined}
                      aria-describedby={hasFieldErr('contactName', contactName) ? 'error-contactName' : undefined}
                      placeholder={cp.contact.namePlaceholder}
                      className={inputCls}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      onBlur={() => touch('contactName')}
                    />
                    {fieldErr('contactName', contactName)}
                  </div>
                  <div>
                    <label htmlFor="contactEmail" className={labelCls}>
                      {cp.contact.email}{requiredDot}
                    </label>
                    <input
                      id="contactEmail"
                      type="email"
                      maxLength={160}
                      autoComplete="email"
                      aria-required="true"
                      aria-invalid={hasEmailErr('contactEmail', contactEmail) || undefined}
                      aria-describedby={hasEmailErr('contactEmail', contactEmail) ? 'error-contactEmail' : undefined}
                      placeholder={cp.contact.emailPlaceholder}
                      className={inputCls}
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      onBlur={() => touch('contactEmail')}
                    />
                    {emailErr('contactEmail', contactEmail)}
                  </div>
                </div>
              </fieldset>

              <div style={{ borderTop: '1px solid var(--glass-border-subtle)' }} aria-hidden="true" />

              {/* Opportunity form */}
              {activeTab === 'opportunity' && (
                <fieldset>
                  <legend
                    className="text-base font-bold hero-text mb-5"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {cp.opportunity.sectionTitle}
                  </legend>
                  <div className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="opp-title" className={labelCls}>{cp.opportunity.title}{requiredDot}</label>
                        <input id="opp-title" type="text" maxLength={120} aria-required="true"
                          aria-invalid={hasFieldErr('opp-title', opp.title) || undefined}
                          aria-describedby={hasFieldErr('opp-title', opp.title) ? 'error-opp-title' : undefined}
                          placeholder={cp.opportunity.titlePlaceholder} className={inputCls}
                          value={opp.title} onChange={e => setOpp(p => ({ ...p, title: e.target.value }))}
                          onBlur={() => touch('opp-title')} />
                        {fieldErr('opp-title', opp.title)}
                      </div>
                      <div>
                        <label htmlFor="opp-titleEn" className={labelCls}>{cp.opportunity.titleEn}</label>
                        <input id="opp-titleEn" type="text" maxLength={120} placeholder={cp.opportunity.titleEnPlaceholder} className={inputCls}
                          value={opp.titleEn} onChange={e => setOpp(p => ({ ...p, titleEn: e.target.value }))} />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="opp-company" className={labelCls}>{cp.opportunity.company}{requiredDot}</label>
                        <input id="opp-company" type="text" maxLength={120} aria-required="true"
                          aria-invalid={hasFieldErr('opp-company', opp.company) || undefined}
                          aria-describedby={hasFieldErr('opp-company', opp.company) ? 'error-opp-company' : undefined}
                          placeholder={cp.opportunity.companyPlaceholder} className={inputCls}
                          value={opp.company} onChange={e => setOpp(p => ({ ...p, company: e.target.value }))}
                          onBlur={() => touch('opp-company')} />
                        {fieldErr('opp-company', opp.company)}
                      </div>
                      <div>
                        {/* Select-etiketter kopplas via aria-labelledby (ej htmlFor) så att etiketten inte blir ett klickmål. */}
                        <label id="opp-type-label" className={labelCls}>{cp.opportunity.type}{requiredDot}</label>
                        <select id="opp-type" aria-labelledby="opp-type-label" aria-required="true"
                          aria-invalid={hasFieldErr('opp-type', opp.type) || undefined}
                          aria-describedby={hasFieldErr('opp-type', opp.type) ? 'error-opp-type' : undefined}
                          className={inputCls}
                          value={opp.type} onChange={e => setOpp(p => ({ ...p, type: e.target.value as OpportunityForm['type'] }))}
                          onBlur={() => touch('opp-type')}>
                          <option value="" disabled>{cp.opportunity.typePlaceholder}</option>
                          <option value="exjobb">{cp.opportunity.types.exjobb}</option>
                          <option value="jobb">{cp.opportunity.types.jobb}</option>
                          <option value="sommarjobb">{cp.opportunity.types.sommarjobb}</option>
                          <option value="praktik">{cp.opportunity.types.praktik}</option>
                          <option value="trainee">{cp.opportunity.types.trainee}</option>
                        </select>
                        {fieldErr('opp-type', opp.type)}
                      </div>
                      <div>
                        <label id="opp-orgType-label" className={labelCls}>{cp.opportunity.orgType}</label>
                        <select id="opp-orgType" aria-labelledby="opp-orgType-label" className={inputCls}
                          value={opp.orgType} onChange={e => setOpp(p => ({ ...p, orgType: e.target.value as OpportunityForm['orgType'] }))}>
                          <option value="company">{cp.opportunity.orgTypes.company}</option>
                          <option value="public">{cp.opportunity.orgTypes.public}</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="opp-location" className={labelCls}>{cp.opportunity.location}{requiredDot}</label>
                        <input id="opp-location" type="text" maxLength={120} aria-required="true"
                          aria-invalid={hasFieldErr('opp-location', opp.location) || undefined}
                          aria-describedby={hasFieldErr('opp-location', opp.location) ? 'error-opp-location' : undefined}
                          placeholder={cp.opportunity.locationPlaceholder} className={inputCls}
                          value={opp.location} onChange={e => setOpp(p => ({ ...p, location: e.target.value }))}
                          onBlur={() => touch('opp-location')} />
                        {fieldErr('opp-location', opp.location)}
                      </div>
                      <div>
                        <label htmlFor="opp-startDate" className={labelCls}>{cp.opportunity.startDate}</label>
                        <input id="opp-startDate" type="text" maxLength={120} placeholder={cp.opportunity.startDatePlaceholder} className={inputCls}
                          value={opp.startDate} onChange={e => setOpp(p => ({ ...p, startDate: e.target.value }))} />
                      </div>
                      <div>
                        <label htmlFor="opp-deadline" className={labelCls}>{cp.opportunity.deadline}{requiredDot}</label>
                        <input id="opp-deadline" type="date" aria-required="true"
                          aria-invalid={hasFieldErr('opp-deadline', opp.deadline) || undefined}
                          aria-describedby={hasFieldErr('opp-deadline', opp.deadline) ? 'error-opp-deadline' : undefined}
                          className={inputCls}
                          value={opp.deadline} onChange={e => setOpp(p => ({ ...p, deadline: e.target.value }))}
                          onBlur={() => touch('opp-deadline')} />
                        {fieldErr('opp-deadline', opp.deadline)}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="opp-applyUrl" className={labelCls}>{cp.opportunity.applyUrl}</label>
                      <input id="opp-applyUrl" type="url" placeholder={cp.opportunity.applyUrlPlaceholder} className={inputCls}
                        value={opp.applyUrl} onChange={e => setOpp(p => ({ ...p, applyUrl: e.target.value }))} />
                    </div>

                    <div className="grid lg:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="opp-desc" className={labelCls}>
                          {cp.opportunity.description}
                          <span className="ml-2 font-normal opacity-60">
                            {cp.charCount.replace('{count}', String(opp.description.length))}
                          </span>
                        </label>
                        <textarea id="opp-desc" rows={6} maxLength={2000} placeholder={cp.opportunity.descriptionPlaceholder}
                          className={`${inputCls} resize-y min-h-36`}
                          value={opp.description} onChange={e => setOpp(p => ({ ...p, description: e.target.value }))} />
                      </div>
                      <div>
                        <label htmlFor="opp-descEn" className={labelCls}>
                          {cp.opportunity.descriptionEn}
                          <span className="ml-2 font-normal opacity-60">
                            {cp.charCount.replace('{count}', String(opp.descriptionEn.length))}
                          </span>
                        </label>
                        <textarea id="opp-descEn" rows={6} maxLength={2000} placeholder={cp.opportunity.descriptionEnPlaceholder}
                          className={`${inputCls} resize-y min-h-36`}
                          value={opp.descriptionEn} onChange={e => setOpp(p => ({ ...p, descriptionEn: e.target.value }))} />
                      </div>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="opp-req" className={labelCls}>
                          {cp.opportunity.requirements}
                          <span className="ml-2 font-normal opacity-60">
                            {cp.charCount.replace('{count}', String(opp.requirements.length))}
                          </span>
                        </label>
                        <textarea id="opp-req" rows={4} maxLength={2000} placeholder={cp.opportunity.requirementsPlaceholder}
                          className={`${inputCls} resize-y min-h-28`}
                          value={opp.requirements} onChange={e => setOpp(p => ({ ...p, requirements: e.target.value }))} />
                      </div>
                      <div>
                        <label htmlFor="opp-reqEn" className={labelCls}>
                          {cp.opportunity.requirementsEn}
                          <span className="ml-2 font-normal opacity-60">
                            {cp.charCount.replace('{count}', String(opp.requirementsEn.length))}
                          </span>
                        </label>
                        <textarea id="opp-reqEn" rows={4} maxLength={2000} placeholder={cp.opportunity.requirementsEnPlaceholder}
                          className={`${inputCls} resize-y min-h-28`}
                          value={opp.requirementsEn} onChange={e => setOpp(p => ({ ...p, requirementsEn: e.target.value }))} />
                      </div>
                    </div>

                    {opp.type === 'exjobb' && (
                      <div className="grid lg:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="opp-task" className={labelCls}>
                            {cp.opportunity.studentTask}
                            <span className="ml-2 font-normal opacity-60">
                              {cp.charCount.replace('{count}', String(opp.studentTask.length))}
                            </span>
                          </label>
                          <textarea id="opp-task" rows={4} maxLength={2000} placeholder={cp.opportunity.studentTaskPlaceholder}
                            className={`${inputCls} resize-y min-h-28`}
                            value={opp.studentTask} onChange={e => setOpp(p => ({ ...p, studentTask: e.target.value }))} />
                        </div>
                        <div>
                          <label htmlFor="opp-taskEn" className={labelCls}>
                            {cp.opportunity.studentTaskEn}
                            <span className="ml-2 font-normal opacity-60">
                              {cp.charCount.replace('{count}', String(opp.studentTaskEn.length))}
                            </span>
                          </label>
                          <textarea id="opp-taskEn" rows={4} maxLength={2000} placeholder={cp.opportunity.studentTaskEnPlaceholder}
                            className={`${inputCls} resize-y min-h-28`}
                            value={opp.studentTaskEn} onChange={e => setOpp(p => ({ ...p, studentTaskEn: e.target.value }))} />
                        </div>
                      </div>
                    )}
                  </div>
                </fieldset>
              )}

              {/* Event form */}
              {activeTab === 'event' && (
                <fieldset>
                  <legend
                    className="text-base font-bold hero-text mb-5"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {cp.event.sectionTitle}
                  </legend>
                  <div className="space-y-5">

                    {/* Kortval — visas när ingen typ är vald */}
                    {!selectedEventTypeId && (
                      <div>
                        <p id="evt-type-label" className={labelCls}>{cp.eventTypeSelectHeading}{requiredDot}</p>
                        {eventTypesLoading ? (
                          <p className="text-xs mt-2" style={{ color: 'var(--hero-text-muted)' }}>
                            {cp.eventTypeLoading}
                          </p>
                        ) : eventTypesError ? (
                          <div role="alert" className="mt-2 flex flex-wrap items-center gap-3">
                            <p className="text-xs text-red-400 light:text-red-700">{cp.eventTypeError}</p>
                            <button
                              type="button"
                              onClick={() => setEventTypesKey((k) => k + 1)}
                              className="inline-flex items-center min-h-11 text-xs underline hover:opacity-70 transition-opacity"
                              style={{ color: 'var(--text-blue)' }}
                            >
                              {cp.eventTypeRetry}
                            </button>
                          </div>
                        ) : eventTypes.length === 0 ? (
                          <p className="text-xs mt-2" style={{ color: 'var(--hero-text-subtle)' }}>
                            {cp.eventTypeNone}
                          </p>
                        ) : (
                          <motion.div
                            role="group"
                            aria-labelledby="evt-type-label"
                            className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2"
                            initial={false}
                          >
                            {eventTypes.map((et, i) => (
                              <EventTypeCard
                                key={et.id}
                                eventType={et}
                                locale={locale}
                                index={i}
                                selected={false}
                                onSelect={() => {
                                  setSelectedEventTypeId(et.id);
                                  // Kortet avmonteras — flytta fokus till första fältet i stället för <body>
                                  requestAnimationFrame(() => document.getElementById('evt-title')?.focus());
                                }}
                              />
                            ))}
                          </motion.div>
                        )}
                      </div>
                    )}

                    {/* Bekräftelserad — visas när typ är vald */}
                    {selectedEventType && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                        className="flex items-center gap-3 px-4 py-3 rounded-xl"
                        style={{
                          background: 'rgba(59,130,246,0.08)',
                          border: '1px solid rgba(59,130,246,0.22)',
                        }}
                      >
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          style={{ color: '#3B82F6' }}
                          aria-hidden="true"
                        />
                        <span className="text-sm hero-text flex-1">
                          {cp.selectedEventType}{' '}
                          <strong>
                            {locale === 'en' && selectedEventType.nameEn
                              ? selectedEventType.nameEn
                              : selectedEventType.name}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedEventTypeId('')}
                          className="text-xs underline hover:opacity-70 transition-opacity shrink-0"
                          style={{ color: 'var(--text-blue)' }}
                        >
                          {cp.changeEventType}
                        </button>
                      </motion.div>
                    )}

                    {/* Formulärfält — visas bara när typ är vald */}
                    {selectedEventType && (
                      <motion.div
                        key={selectedEventTypeId}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                        className="space-y-4"
                      >
                        <div className="grid sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="evt-title" className={labelCls}>{cp.event.title}{requiredDot}</label>
                            <input id="evt-title" type="text" maxLength={120} aria-required="true"
                              aria-invalid={hasFieldErr('evt-title', evt.title) || undefined}
                              aria-describedby={hasFieldErr('evt-title', evt.title) ? 'error-evt-title' : undefined}
                              placeholder={cp.event.titlePlaceholder} className={inputCls}
                              value={evt.title} onChange={e => setEvt(p => ({ ...p, title: e.target.value }))}
                              onBlur={() => touch('evt-title')} />
                            {fieldErr('evt-title', evt.title)}
                          </div>
                          <div>
                            <label htmlFor="evt-titleEn" className={labelCls}>{cp.event.titleEn}</label>
                            <input id="evt-titleEn" type="text" maxLength={120} placeholder={cp.event.titleEnPlaceholder} className={inputCls}
                              value={evt.titleEn} onChange={e => setEvt(p => ({ ...p, titleEn: e.target.value }))} />
                          </div>
                        </div>

                        {/* Datum — anpassat till dateMode */}
                        {(() => {
                          const isDateOnly = (selectedEventType.dateMode ?? 'datetime') === 'date';
                          return (
                            <div className={`grid gap-4 ${!eventHidden.includes('endDate') ? 'sm:grid-cols-2' : ''}`}>
                              <div>
                                <label htmlFor="evt-date" className={labelCls}>{cp.event.date}{requiredDot}</label>
                                <input
                                  id="evt-date"
                                  type={isDateOnly ? 'date' : 'datetime-local'}
                                  aria-required="true"
                                  aria-invalid={hasFieldErr('evt-date', evt.date) || undefined}
                                  aria-describedby={hasFieldErr('evt-date', evt.date) ? 'error-evt-date' : undefined}
                                  className={inputCls}
                                  value={evt.date}
                                  onChange={e => setEvt(p => ({ ...p, date: e.target.value }))}
                                  onBlur={() => touch('evt-date')} />
                                {fieldErr('evt-date', evt.date)}
                              </div>
                              {!eventHidden.includes('endDate') && (
                                <div>
                                  <label htmlFor="evt-endDate" className={labelCls}>{cp.event.endDate}{requiredDot}</label>
                                  <input
                                    id="evt-endDate"
                                    type={isDateOnly ? 'date' : 'datetime-local'}
                                    aria-required="true"
                                    aria-invalid={hasFieldErr('evt-endDate', evt.endDate) || undefined}
                                    aria-describedby={hasFieldErr('evt-endDate', evt.endDate) ? 'error-evt-endDate' : undefined}
                                    className={inputCls}
                                    value={evt.endDate}
                                    onChange={e => setEvt(p => ({ ...p, endDate: e.target.value }))}
                                    onBlur={() => touch('evt-endDate')} />
                                  {fieldErr('evt-endDate', evt.endDate)}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Lokal + Sektion */}
                        {(!eventHidden.includes('location') || !eventHidden.includes('section')) && (
                          <div className="grid sm:grid-cols-2 gap-4">
                            {!eventHidden.includes('location') && (
                              <div>
                                <label htmlFor="evt-location" className={labelCls}>{cp.event.location}{requiredDot}</label>
                                <input id="evt-location" type="text" maxLength={120} aria-required="true"
                                  aria-invalid={hasFieldErr('evt-location', evt.location) || undefined}
                                  aria-describedby={hasFieldErr('evt-location', evt.location) ? 'error-evt-location' : undefined}
                                  placeholder={cp.event.locationPlaceholder} className={inputCls}
                                  value={evt.location} onChange={e => setEvt(p => ({ ...p, location: e.target.value }))}
                                  onBlur={() => touch('evt-location')} />
                                {fieldErr('evt-location', evt.location)}
                              </div>
                            )}
                            {!eventHidden.includes('section') && (
                              <div>
                                <label id="evt-section-label" className={labelCls}>{cp.event.section}{requiredDot}</label>
                                <select id="evt-section" aria-labelledby="evt-section-label" aria-required="true"
                                  aria-invalid={hasFieldErr('evt-section', evt.section) || undefined}
                                  aria-describedby={hasFieldErr('evt-section', evt.section) ? 'error-evt-section' : undefined}
                                  className={inputCls}
                                  value={evt.section} onChange={e => setEvt(p => ({ ...p, section: e.target.value as EventForm['section'] }))}
                                  onBlur={() => touch('evt-section')}>
                                  <option value="" disabled>{cp.event.sectionPlaceholder}</option>
                                  <option value="data">{cp.event.sections.data}</option>
                                  <option value="geo">{cp.event.sections.geo}</option>
                                  <option value="i">{cp.event.sections.i}</option>
                                  <option value="maskin">{cp.event.sections.maskin}</option>
                                  <option value="general">{cp.event.sections.general}</option>
                                </select>
                                {fieldErr('evt-section', evt.section)}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Beskrivning */}
                        <div>
                          <label htmlFor="evt-desc" className={labelCls}>
                            {cp.event.description}{requiredDot}
                            <span className="ml-2 font-normal opacity-60">
                              {cp.charCount.replace('{count}', String(evt.description.length))}
                            </span>
                          </label>
                          <textarea id="evt-desc" rows={5} maxLength={2000} aria-required="true"
                            aria-invalid={hasFieldErr('evt-desc', evt.description) || undefined}
                            aria-describedby={hasFieldErr('evt-desc', evt.description) ? 'error-evt-desc' : undefined}
                            placeholder={cp.event.descriptionPlaceholder}
                            className={`${inputCls} resize-y min-h-30`}
                            value={evt.description} onChange={e => setEvt(p => ({ ...p, description: e.target.value }))}
                            onBlur={() => touch('evt-desc')} />
                          {fieldErr('evt-desc', evt.description)}
                        </div>

                        <div>
                          <label htmlFor="evt-descEn" className={labelCls}>
                            {cp.event.descriptionEn}
                            <span className="ml-2 font-normal opacity-60">
                              {cp.charCount.replace('{count}', String(evt.descriptionEn.length))}
                            </span>
                          </label>
                          <textarea id="evt-descEn" rows={4} maxLength={2000} placeholder={cp.event.descriptionEnPlaceholder}
                            className={`${inputCls} resize-y min-h-25`}
                            value={evt.descriptionEn} onChange={e => setEvt(p => ({ ...p, descriptionEn: e.target.value }))} />
                        </div>
                      </motion.div>
                    )}

                  </div>
                </fieldset>
              )}

              {/* Deal form */}
              {activeTab === 'deal' && (
                <fieldset>
                  <legend
                    className="text-base font-bold hero-text mb-5"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {cp.deal.sectionTitle}
                  </legend>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="deal-company" className={labelCls}>{cp.deal.company}{requiredDot}</label>
                      <input id="deal-company" type="text" aria-required="true"
                        aria-invalid={hasFieldErr('deal-company', deal.company) || undefined}
                        aria-describedby={hasFieldErr('deal-company', deal.company) ? 'error-deal-company' : undefined}
                        placeholder={cp.deal.companyPlaceholder} className={inputCls}
                        value={deal.company} onChange={e => setDeal(p => ({ ...p, company: e.target.value }))}
                        onBlur={() => touch('deal-company')} />
                      {fieldErr('deal-company', deal.company)}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="deal-title" className={labelCls}>{cp.deal.title}{requiredDot}</label>
                        <input id="deal-title" type="text" aria-required="true"
                          aria-invalid={hasFieldErr('deal-title', deal.title) || undefined}
                          aria-describedby={hasFieldErr('deal-title', deal.title) ? 'error-deal-title' : undefined}
                          placeholder={cp.deal.titlePlaceholder} className={inputCls}
                          value={deal.title} onChange={e => setDeal(p => ({ ...p, title: e.target.value }))}
                          onBlur={() => touch('deal-title')} />
                        {fieldErr('deal-title', deal.title)}
                      </div>
                      <div>
                        <label htmlFor="deal-titleEn" className={labelCls}>{cp.deal.titleEn}</label>
                        <input id="deal-titleEn" type="text" placeholder={cp.deal.titleEnPlaceholder} className={inputCls}
                          value={deal.titleEn} onChange={e => setDeal(p => ({ ...p, titleEn: e.target.value }))} />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="deal-desc" className={labelCls}>
                        {cp.deal.description}{requiredDot}
                        <span className="ml-2 font-normal opacity-60">
                          {cp.charCount.replace('{count}', String(deal.description.length))}
                        </span>
                      </label>
                      <textarea id="deal-desc" rows={4} maxLength={2000} aria-required="true"
                        aria-invalid={hasFieldErr('deal-desc', deal.description) || undefined}
                        aria-describedby={hasFieldErr('deal-desc', deal.description) ? 'error-deal-desc' : undefined}
                        placeholder={cp.deal.descriptionPlaceholder}
                        className={`${inputCls} resize-y min-h-25`}
                        value={deal.description} onChange={e => setDeal(p => ({ ...p, description: e.target.value }))}
                        onBlur={() => touch('deal-desc')} />
                      {fieldErr('deal-desc', deal.description)}
                    </div>

                    <div>
                      <label htmlFor="deal-descEn" className={labelCls}>
                        {cp.deal.descriptionEn}
                        <span className="ml-2 font-normal opacity-60">
                          {cp.charCount.replace('{count}', String(deal.descriptionEn.length))}
                        </span>
                      </label>
                      <textarea id="deal-descEn" rows={3} maxLength={2000} placeholder={cp.deal.descriptionEnPlaceholder}
                        className={`${inputCls} resize-y min-h-20`}
                        value={deal.descriptionEn} onChange={e => setDeal(p => ({ ...p, descriptionEn: e.target.value }))} />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="deal-code" className={labelCls}>{cp.deal.discountCode}</label>
                        <input id="deal-code" type="text" placeholder={cp.deal.discountCodePlaceholder} className={inputCls}
                          value={deal.discountCode} onChange={e => setDeal(p => ({ ...p, discountCode: e.target.value }))} />
                      </div>
                      <div>
                        <label htmlFor="deal-discount" className={labelCls}>{cp.deal.discount}</label>
                        <input id="deal-discount" type="text" placeholder={cp.deal.discountPlaceholder} className={inputCls}
                          value={deal.discount} onChange={e => setDeal(p => ({ ...p, discount: e.target.value }))} />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="deal-link" className={labelCls}>{cp.deal.link}</label>
                        <input id="deal-link" type="url" placeholder={cp.deal.linkPlaceholder} className={inputCls}
                          value={deal.link} onChange={e => setDeal(p => ({ ...p, link: e.target.value }))} />
                      </div>
                      <div>
                        <p id="deal-logo-label" className={labelCls}>{cp.deal.logoUrl}</p>
                        <div role="group" aria-labelledby="deal-logo-label">
                          <div className="flex rounded-xl overflow-hidden border border-(--glass-border-subtle) mb-2 w-fit">
                            <button
                              type="button"
                              aria-pressed={deal.logoMode === 'url'}
                              onClick={() => setDeal(p => ({ ...p, logoMode: 'url', logoUrl: '' }))}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                                deal.logoMode === 'url'
                                  ? 'bg-(--glass-bg) text-foreground'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              <LinkIcon className="w-3.5 h-3.5" />
                              {cp.deal.logoModeUrl}
                            </button>
                            <button
                              type="button"
                              aria-pressed={deal.logoMode === 'attach'}
                              onClick={() => setDeal(p => ({ ...p, logoMode: 'attach', logoUrl: '' }))}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                                deal.logoMode === 'attach'
                                  ? 'bg-(--glass-bg) text-foreground'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                              {cp.deal.logoModeAttach}
                            </button>
                          </div>
                          {deal.logoMode === 'url' ? (
                            <input id="deal-logoUrl" type="url" placeholder={cp.deal.logoUrlPlaceholder} className={inputCls}
                              value={deal.logoUrl} onChange={e => setDeal(p => ({ ...p, logoUrl: e.target.value }))} />
                          ) : (
                            <p className="text-xs text-muted-foreground py-3 px-4 rounded-xl border border-(--glass-border-subtle) bg-(--glass-bg-subtle)">
                              {cp.deal.logoAttachHint}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </fieldset>
              )}

              {/* Required note + Submit */}
              <div style={{ borderTop: '1px solid var(--glass-border-subtle)', paddingTop: '1.5rem' }}>
                <p className="text-xs hero-text-muted mb-4">{cp.requiredNote}</p>

                <AnimatePresence mode="wait">
                  {submitted ? (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                    >
                      <div
                        ref={successRef}
                        tabIndex={-1}
                        className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-4 rounded-xl outline-none"
                        style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)' }}
                        role="status"
                        aria-live="polite"
                      >
                        <CheckCircle className="w-5 h-5 shrink-0" style={{ color: '#10B981' }} aria-hidden="true" />
                        <p className="text-sm font-medium" style={{ color: 'var(--text-green)' }}>{cp.submitSuccess}</p>
                        <button
                          type="button"
                          onClick={() => { copySeq.current++; setSubmitted(false); setLongBody(null); }}
                          className="sm:ml-auto inline-flex items-center min-h-11 px-2 -mx-2 text-xs underline transition-opacity hover:opacity-70 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--text-green)"
                          style={{ color: 'var(--text-green)' }}
                        >
                          {cp.sendAnother}
                        </button>
                      </div>
                      {/* Alltid monterad live-region — innehållet sätts först när urklippsskrivningen avgjorts */}
                      <div id="long-body-status" role="status" aria-live="polite">
                        {(longBody === 'copied' || longBody === 'notCopied') && (
                          <p
                            id="long-body-note"
                            className="mt-3 text-sm p-4 rounded-xl"
                            style={{
                              background: 'var(--glass-bg-subtle)',
                              border: '1px solid var(--glass-border-subtle)',
                              color: 'var(--foreground)',
                            }}
                          >
                            {longBody === 'copied' ? cp.longBodyCopied : cp.longBodyNotCopied}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="form-actions" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <p className="text-xs hero-text-subtle mb-3">{cp.submitHint}</p>
                      <button
                        type="button"
                        onClick={handleSubmit}
                        aria-label={cp.submitAriaLabel}
                        // Alltid fylld primärknapp: formuläret validerar vid klick (fel visas och
                        // första ogiltiga fält fokuseras). En grå "nästan inaktiv" variant utan
                        // disabled/förklaring såg trasig ut.
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-11 px-8 py-4 rounded-2xl font-semibold text-sm sm:text-base text-white transition-all duration-200 hover:scale-[1.02] active:scale-95 motion-reduce:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--text-blue) focus-visible:ring-offset-2 focus-visible:ring-offset-cosmic-bg"
                        style={{
                          background: 'linear-gradient(135deg, #2563EB, var(--cta-blue))',
                          boxShadow: `0 0 28px ${colors.glow}, 0 8px 32px rgba(0,0,0,0.25)`,
                        }}
                      >
                        {cp.submit}
                        <ArrowLeft className="w-4 h-4 rotate-180" aria-hidden="true" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

            </div>

            {/* Info banner */}
            <p className="mt-4 text-center text-xs hero-text-muted">
              {cp.infoBanner.replace('{email}', recipientEmail)}
            </p>

          </motion.div>
        </div>
      </section>
    </>
  );
}
