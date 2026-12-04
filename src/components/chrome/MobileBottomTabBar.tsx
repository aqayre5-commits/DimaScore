'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Compass, Home, Search } from 'lucide-react';
import type { CompetitionRailProps } from '@/components/match/centre/CompetitionRail';
import { CompetitionSheet } from '@/components/match/centre/CompetitionSheet';
import { IntentLink } from '@/components/shared/IntentLink';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import { parseCompetitionPath } from '@/lib/seo/competition-canonical';
import { isCountryDirectoryPath } from '@/lib/seo/country-directory-url';
import { cn } from '@/lib/utils';
import { SettingsSheet } from './SettingsSheet';

const SearchModal = dynamic(() => import('./SearchModal').then((module) => module.SearchModal), {
  ssr: false,
});

const tabClass =
  'flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 focus-visible:outline-2 focus-visible:outline-accent-azure';

export function MobileBottomTabBar({ rail }: { rail: Promise<CompetitionRailProps> }) {
  const t = useTranslations('mobileTabBar');
  const locale = useLocale();
  const pathname = usePathname();
  const DestinationLink = isCountryDirectoryPath(pathname) ? IntentLink : Link;
  const browseTrigger = useRef<HTMLButtonElement>(null);
  const searchReturn = useRef<HTMLButtonElement | null>(null);
  const [openedBrowse, setOpenedBrowse] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [previousPath, setPreviousPath] = useState(pathname);

  if (previousPath !== pathname) {
    setPreviousPath(pathname);
    setBrowseOpen(false);
    setSearchOpen(false);
  }

  useEffect(() => {
    if (!browseOpen && !searchOpen) return;
    const desktop = window.matchMedia('(min-width: 48rem)');
    function dismissOnDesktop() {
      if (desktop.matches) {
        setBrowseOpen(false);
        setSearchOpen(false);
      }
    }
    desktop.addEventListener('change', dismissOnDesktop);
    return () => desktop.removeEventListener('change', dismissOnDesktop);
  }, [browseOpen, searchOpen]);

  const isHome = pathname === `/${locale}` || pathname === `/${locale}/`;

  const useNeutralInk =
    isHome || parseCompetitionPath(pathname)?.entry?.competitionId === PREMIER_LEAGUE_ID;

  function closeBrowse() {
    setBrowseOpen(false);
    browseTrigger.current?.focus({ preventScroll: true });
  }

  function openSearch(trigger: HTMLButtonElement | null) {
    searchReturn.current = trigger;
    setSearchOpen(true);
  }

  function closeSearch() {
    setSearchOpen(false);
    searchReturn.current?.focus({ preventScroll: true });
  }

  return (
    <nav
      aria-label={t('navLabel')}
      className="fixed inset-x-0 bottom-0 z-40 flex min-h-14 items-center border-t border-border-subtle bg-bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div
        className="mx-auto flex w-full max-w-md items-center"
        data-neutral-mobile-nav={useNeutralInk || undefined}
      >
        <DestinationLink
          href={`/${locale}`}
          aria-current={isHome ? 'page' : undefined}
          className={cn(tabClass, 'text-text-tertiary')}
        >
          <Home className="size-5" aria-hidden="true" />
          <span className="text-xs font-medium">{t('home')}</span>
        </DestinationLink>

        <button
          ref={browseTrigger}
          type="button"
          data-nav-competition
          aria-haspopup="dialog"
          aria-expanded={browseOpen}
          className={cn(tabClass, browseOpen ? 'text-text-primary' : 'text-text-tertiary')}
          onClick={() => {
            setOpenedBrowse(true);
            setBrowseOpen(true);
          }}
        >
          <Compass className="size-5" aria-hidden="true" />
          <span className={cn('text-xs', browseOpen ? 'font-semibold' : 'font-medium')}>
            {t('browse')}
          </span>
        </button>

        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={searchOpen}
          onClick={(event) => openSearch(event.currentTarget)}
          className={cn(tabClass, 'text-text-tertiary')}
        >
          <Search className="size-5" aria-hidden="true" />
          <span className="text-xs font-medium">{t('search')}</span>
        </button>

        <SettingsSheet className={tabClass} />
      </div>

      {openedBrowse && <CompetitionSheet open={browseOpen} rail={rail} onClose={closeBrowse} />}
      {searchOpen && <SearchModal open={searchOpen} onClose={closeSearch} />}
    </nav>
  );
}
