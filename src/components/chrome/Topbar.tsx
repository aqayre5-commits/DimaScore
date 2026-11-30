'use client';

import { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import type { Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import {
  MEGA_MENU_SECTIONS,
  getTopNavEntries,
  buildCompetitionHref,
} from '@/lib/constants/competitions-mega-menu';
import { SearchTrigger } from './SearchTrigger';
import { DesktopLangSwitcher } from './DesktopLangSwitcher';
import { ThemeToggle } from './ThemeToggle';
import { MobileDrawer } from './MobileDrawer';
import { IntentLink } from '@/components/shared/IntentLink';
import { isCountryDirectoryPath } from '@/lib/seo/country-directory-url';

const MobileCompetitionPicker = dynamic(() =>
  import('./MobileCompetitionPicker').then((module) => module.MobileCompetitionPicker),
);

/** Pages that register a competition context. */
const PICKER_PATH = /^\/(?:[a-z]{2}\/?)?$|^\/(?:[a-z]{2}\/)?(?:match|competition)\//;

function MoreMegaMenu({ locale, onClose }: { locale: Locale; onClose: () => void }) {
  const t = useTranslations('megaMenu');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute start-0 end-0 top-full z-50 border-b border-border-subtle bg-bg-surface shadow-lg"
    >
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-6 px-6 py-5 md:grid-cols-3">
        {MEGA_MENU_SECTIONS.map((section) => {
          const visibleEntries = section.entries.filter((e) => e.isCurrentlyVisible);
          if (visibleEntries.length === 0) return null;
          return (
            <div key={section.titleKey}>
              <h3 className="label-caps mb-2">{t(section.titleKey)}</h3>
              <ul className="flex flex-col gap-0.5">
                {visibleEntries.map((entry) => (
                  <li key={`${entry.competitionId}-${entry.labelKey}`}>
                    <IntentLink
                      href={buildCompetitionHref(entry, locale)}
                      onClick={onClose}
                      className="block rounded px-2 py-1.5 text-sm text-text-secondary transition-colors hover:bg-accent-azure/5 hover:text-accent-azure-ink"
                    >
                      {t(entry.labelKey)}
                    </IntentLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Topbar() {
  const t = useTranslations('topbar');
  const tTopNav = useTranslations('topNav');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const DestinationLink = isCountryDirectoryPath(pathname) ? IntentLink : Link;
  const [moreOpen, setMoreOpen] = useState(false);
  const topNavEntries = getTopNavEntries();

  return (
    <nav
      aria-label={t('mainNav')}
      className="sticky top-10 z-40 border-b border-border-subtle bg-bg-surface"
    >
      <div className="mx-auto flex h-12 max-w-[1280px] items-center gap-0.5 px-4">
        {/* Mobile hamburger */}
        <div className="lg:hidden">
          <MobileDrawer />
        </div>

        {/* Logo */}
        <DestinationLink href={`/${locale}`} className="me-3 inline-flex items-center gap-2 text-lg font-bold">
          <Image
            src="/master-logo-transparent.png"
            alt=""
            width={30}
            height={32}
            className="h-8 w-auto object-contain"
            priority
          />
          <span>
            <span className="text-brand-green">Dima</span>
            <span className="text-brand-red">Score</span>
          </span>
        </DestinationLink>

        {/* Desktop nav — 11 direct competition links + More */}
        <div className="hidden items-center gap-0 lg:flex">
          {topNavEntries.map((entry) => {
            const href = buildCompetitionHref(entry, locale);
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={`${entry.competitionId}-${entry.labelKey}`}
                href={href}
                className={cn(
                  'rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'text-accent-azure-ink'
                    : 'text-text-secondary hover:text-accent-azure-ink',
                )}
                prefetch={false}
              >
                {tTopNav(entry.labelKey)}
              </Link>
            );
          })}

          {/* More trigger */}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              'flex items-center gap-0.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
              moreOpen
                ? 'text-accent-azure-ink'
                : 'text-text-secondary hover:text-accent-azure-ink',
            )}
          >
            {t('competitions')}
            <ChevronDown className={cn('size-3 transition-transform', moreOpen && 'rotate-180')} />
          </button>

          <Link
            href={`/${locale}/countries`}
            prefetch={false}
            className="rounded-md px-2 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:text-accent-azure-ink"
          >
            {t('countries')}
          </Link>

          {/* Following — personalized matches (Your matches group on the homepage). */}
          <DestinationLink
            href={`/${locale}#matches`}
            className="rounded-md px-2 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:text-accent-azure-ink"
          >
            {t('following')}
          </DestinationLink>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Right actions */}
        <div className="flex items-center gap-1">
          {/* Mobile only: competition picker (template top bar "PL ▾"); match/competition pages. */}
          {PICKER_PATH.test(pathname) && <MobileCompetitionPicker />}
          <SearchTrigger />
          <div className="hidden items-center gap-1 md:flex">
            <DesktopLangSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* More mega-menu panel */}
      {moreOpen && <MoreMegaMenu locale={locale} onClose={() => setMoreOpen(false)} />}
    </nav>
  );
}
