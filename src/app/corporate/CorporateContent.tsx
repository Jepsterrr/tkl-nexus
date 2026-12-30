'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { capture } from '@/lib/analytics';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { CalendarDays, LayoutGrid, Handshake, Package, Building2, ArrowRight, type LucideIcon } from 'lucide-react';
import { useLanguage } from '@/components/providers/LanguageProvider';
import { useSettings } from '@/components/providers/SettingsProvider';
import { useImageLoad } from '@/lib/hooks/useImageLoad';
import { HeroPhotoLayer } from '@/components/ui/HeroPhotoLayer';
import { useScrollContainer } from '@/components/providers/ScrollProvider';
import { MegaStat } from '@/components/ui/MegaStat';
import { GradientOrb } from '@/components/ui/GradientOrb';
import { StaggerReveal, RevealItem } from '@/components/motion/StaggerReveal';
import type { StatItem } from '@/lib/types';
import { ACCENT_COLOR_MAP } from '@/lib/types';

const ICON_MAP: Record<string, LucideIcon> = {
  CalendarDays,
  LayoutGrid,
  Handshake,
  Package,
};

export function CorporateContent() {
  const { t, locale } = useLanguage();
  const { corporate } = t;
  const { stats, services, heroImages } = useSettings();
  const shouldReduceMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const scrollContainer = useScrollContainer();
  const colors = ACCENT_COLOR_MAP['purple'];

  const { scrollYProgress } = useScroll({
    target: heroRef,
    container: scrollContainer,
    offset: ['start start', 'end start'],
  });
  const heroTextY = useTransform(scrollYProgress, [0, 1], ['0%', shouldReduceMotion ? '0%' : '-10%']);
  const bgUrl = heroImages?.corporateUrl || '/images/heroes/corporate.svg';
  const imgLoaded = useImageLoad(bgUrl);

  // Siffrorna redigeras i admin (settings/stats); '1 650+' bör hållas i synk med metadata i corporate/page.tsx, post/page.tsx och services/page.tsx.
  const members = stats?.members ?? '1 650+';
  // Antal sektioner kommer enbart från admin (settings/stats) — en hårdkodad
  // fallback motsade admin-värdet. Saknas det visas statistiken inte alls.
  const STATS: StatItem[] = [
    { value: members, label: corporate.stats.members },
    { value: stats?.programs ?? '15', label: corporate.stats.programs },
    ...(stats?.sections ? [{ value: stats.sections, label: corporate.stats.sections }] : []),
  ];

  // Titlar/beskrivningar kan överskrivas per språk i admin (settings/services); i18n är reserv.
  const SERVICES = [
    {
      title: (locale === 'sv' ? services?.eventsTitleSv : services?.eventsTitleEn) ?? corporate.services.events.title,
      description: (locale === 'sv' ? services?.eventsDescSv : services?.eventsDescEn) ?? corporate.services.events.description,
      linkLabel: corporate.services.events.linkLabel, iconName: 'CalendarDays', linkHref: '/events', accentColor: 'purple' as const,
    },
    {
      title: (locale === 'sv' ? services?.portalTitleSv : services?.portalTitleEn) ?? corporate.services.portal.title,
      description: (locale === 'sv' ? services?.portalDescSv : services?.portalDescEn) ?? corporate.services.portal.description,
      linkLabel: corporate.services.portal.linkLabel, iconName: 'LayoutGrid', linkHref: '/corporate/post', accentColor: 'purple' as const,
    },
    {
      title: (locale === 'sv' ? services?.partnershipTitleSv : services?.partnershipTitleEn) ?? corporate.services.partnership.title,
      description: (locale === 'sv' ? services?.partnershipDescSv : services?.partnershipDescEn) ?? corporate.services.partnership.description,
      linkLabel: corporate.services.partnership.linkLabel, iconName: 'Handshake', linkHref: '/about#kontakt', accentColor: 'purple' as const,
    },
    {
      title: corporate.services.portfolio.title,
      description: corporate.services.portfolio.description,
      linkLabel: corporate.services.portfolio.linkLabel, iconName: 'Package', linkHref: '/corporate/services', accentColor: 'purple' as const,
    },
  ];

  return (
    <>
      {/* HERO SECTION */}
      <section
        ref={heroRef}
        className="relative flex flex-col lg:grid lg:grid-cols-2 min-h-svh overflow-hidden"
        aria-labelledby="corporate-hero-heading"
      >
        <HeroPhotoLayer url={bgUrl} isLoaded={imgLoaded} />

        {/* Background: diagonal cross-hatch (both panels) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, rgba(139,92,246,0.12) 0px, rgba(139,92,246,0.12) 1px, transparent 1px, transparent 40px),' +
              'repeating-linear-gradient(45deg, rgba(139,92,246,0.07) 0px, rgba(139,92,246,0.07) 1px, transparent 1px, transparent 40px)',
          }}
          aria-hidden="true"
        />

        {/* LEFT PANEL — heading only */}
        <motion.div
          style={{ y: heroTextY }}
          className="relative flex items-end lg:items-center min-w-0 px-8 sm:px-12 lg:px-16 pt-32 pb-8 lg:py-24 z-10"
        >
          {/* @container: rubriken skalar mot kolumnens bredd (cqi), inte viewporten —
              vw-baserad storlek korsade högerkolumnen vid 1024–1440 px. */}
          <StaggerReveal delay={0.05} className="@container w-full min-w-0">
            {/* hero-reveal (CSS) — LCP-elementet får inte vänta på hydration */}
            <div className="hero-reveal">
              <h1
                id="corporate-hero-heading"
                className="hero-text wrap-break-word"
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontWeight: 900,
                  lineHeight: 0.92,
                  letterSpacing: '-0.05em',
                  fontSize: 'clamp(2.25rem, 13cqi, 7rem)',
                }}
              >
                {corporate.heading}
                <br />
                <span className="text-accent-purple">{corporate.headingAccent}</span>
              </h1>
            </div>
          </StaggerReveal>
        </motion.div>

        {/* Divider line — desktop only */}
        <div
          className="hidden lg:block absolute left-1/2 -translate-x-px top-24 bottom-0 w-px pointer-events-none"
          style={{ background: 'linear-gradient(to bottom, transparent, rgba(139,92,246,0.25) 20%, rgba(139,92,246,0.25) 80%, transparent)' }}
          aria-hidden="true"
        />

        {/* RIGHT PANEL — badge, description, trust chips, CTAs */}
        <motion.div
          style={{ y: heroTextY, background: 'rgba(139,92,246,0.03)' }}
          className="relative flex flex-col justify-center px-8 sm:px-12 lg:px-16 pb-16 lg:py-24 z-10"
        >
          <StaggerReveal delay={0.2}>
            <RevealItem className="mb-8">
              <span
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold"
                style={{
                  background: 'rgba(139,92,246,0.15)',
                  border: '1px solid rgba(139,92,246,0.35)',
                  color: 'var(--text-purple)',
                }}
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
                {corporate.badge}
              </span>
            </RevealItem>

            <div className="hero-reveal" style={{ animationDelay: '0.2s' }}>
              <p className="text-xl sm:text-2xl font-medium hero-text leading-snug max-w-[30ch] text-balance mb-6">
                {corporate.description}
              </p>
            </div>

            {/* Discreet facts line */}
            <RevealItem className="mb-10">
              <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-purple)' }}>
                {corporate.pillsLine.replace('{members}', () => members)}
              </p>
            </RevealItem>

            <RevealItem className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/corporate/post"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-white font-semibold text-sm sm:text-base transition-all duration-200 hover:scale-105 active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, #7C3AED, #6D28D9)',
                  boxShadow: '0 0 28px rgba(139,92,246,0.4), 0 8px 32px rgba(0,0,0,0.3)',
                }}
              >
                {corporate.ctaPost}
              </Link>
              <Link
                href="#tjanster"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl hero-text-muted font-semibold text-sm sm:text-base hover:hero-text active:scale-95"
                style={{ border: '1px solid var(--glass-border-strong)' }}
              >
                {corporate.ctaServices}
              </Link>
            </RevealItem>
          </StaggerReveal>
        </motion.div>

        {/* Bottom fade */}
        <div
          className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none z-30"
          style={{ background: 'linear-gradient(to bottom, transparent, var(--cosmic-bg))' }}
          aria-hidden="true"
        />
      </section>

      {/* Stats */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8" aria-label={corporate.statsAriaLabel}>
        <div className="max-w-6xl mx-auto">
          <dl className="flex flex-wrap justify-between gap-8 sm:gap-4">
            {STATS.map((stat, i) => (
              <MegaStat key={stat.label} value={stat.value} label={stat.label} index={i} />
            ))}
          </dl>
        </div>
      </section>

      {/* Services (detailed) */}
      <section
        id="tjanster"
        className="relative py-16 sm:py-20 px-4 sm:px-6 lg:px-8 mb-10"
        aria-labelledby="services-heading"
      >
        <GradientOrb color="purple" size={450} top="50%" left="10%" opacity={0.07} />
        <div className="max-w-6xl mx-auto">
          <StaggerReveal className="mb-10">
            <RevealItem>
              <h2 id="services-heading" className="text-2xl sm:text-3xl font-bold hero-text text-center">
                {corporate.servicesTitle}
              </h2>
            </RevealItem>
          </StaggerReveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-6">
            {SERVICES.map((service) => {
              const Icon = ICON_MAP[service.iconName] ?? LayoutGrid;
              return (
                <div
                  key={service.title}
                  className="rounded-2xl p-6 flex flex-col gap-4"
                  style={{ background: 'var(--about-card-bg)', border: '1px solid var(--about-card-border)' }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: colors.bg, border: `1px solid ${colors.border}` }}
                    aria-hidden="true"
                  >
                    <Icon className="w-5 h-5" style={{ color: colors.hex }} strokeWidth={1.5} />
                  </div>
                  <div className="flex-1">
                    <h3 className="hero-text font-semibold text-base mb-2">{service.title}</h3>
                    <p className="hero-text-muted text-sm leading-relaxed">{service.description}</p>
                  </div>
                  <Link
                    href={service.linkHref}
                    className="inline-flex items-center gap-1.5 self-start min-h-11 -my-2 text-sm font-semibold hero-text-muted hover:hero-text transition-colors duration-150 group"
                    onClick={() =>
                      capture('corporate_service_clicked', {
                        service: service.linkHref,
                        label: service.title,
                      })
                    }
                  >
                    {service.linkLabel}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" style={{ color: colors.hex }} aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 pb-24">
        <GradientOrb color="purple" size={400} top="-10%" left="80%" opacity={0.08} />
        <div className="max-w-6xl mx-auto">
          <div
            className="relative rounded-3xl p-px"
            style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.5), rgba(139,92,246,0.15))' }}
          >
            <div className="rounded-3xl cta-banner-bg p-8 sm:p-12 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <h3 className="hero-text text-xl sm:text-2xl font-bold mb-2">{corporate.ctaBannerTitle}</h3>
                <p className="hero-text-muted text-sm">{corporate.ctaBannerSubtitle}</p>
              </div>
              <Link
                href="/about#kontakt"
                className="shrink-0 inline-flex items-center justify-center min-h-11 px-8 py-3.5 rounded-2xl bg-linear-to-r from-(--cta-purple-from) to-(--cta-purple-to) text-white font-semibold text-sm hover:scale-105 hover:shadow-lg hover:shadow-[#8B5CF6]/30 transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--text-purple) focus-visible:ring-offset-2 focus-visible:ring-offset-cosmic-bg"
              >
                {corporate.ctaBannerBtn}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
