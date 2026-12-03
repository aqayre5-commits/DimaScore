import 'server-only';

import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/i18n/config';
import { botola2ClassementPath } from '@/lib/seo/botola-2-classement';
import { botolaClassementPath } from '@/lib/seo/botola-classement';
import { botolaMatchsPath } from '@/lib/seo/botola-matchs';
import { botolaSeasonOpenerPath } from '@/lib/seo/botola-season-opener';

export interface RailFootballHubEntry {
  id: string;
  label: string;
  href: string;
  logo: null;
  icon: 'standings' | 'fixtures' | 'calendar';
}

export async function getFootballHubRailGroup(locale: Locale) {
  const t = await getTranslations({ locale });
  const entries: RailFootballHubEntry[] = [
    {
      id: 'botola-pro-standings',
      label: t('botolaMatchs.ctaClassementLanding'),
      href: botolaClassementPath(locale),
      logo: null,
      icon: 'standings',
    },
    {
      id: 'botola-2-standings',
      label: t('botola2Classement.breadcrumb'),
      href: botola2ClassementPath(locale),
      logo: null,
      icon: 'standings',
    },
    {
      id: 'botola-pro-fixtures',
      label: t('matchCentre.rail.hubs.botolaFixtures'),
      href: botolaMatchsPath(locale),
      logo: null,
      icon: 'fixtures',
    },
    {
      id: 'botola-pro-calendar',
      label: t('matchCentre.rail.hubs.botolaCalendar'),
      href: botolaSeasonOpenerPath(locale),
      logo: null,
      icon: 'calendar',
    },
  ];

  return {
    id: 'footballHubs' as const,
    label: t('matchCentre.rail.group.footballHubs'),
    sections: [{ entries, previewSize: entries.length }],
  };
}
