import type { Metadata } from 'next';
import { hubOgImage } from '@/lib/seo/hub-og-image';
import { getTranslations } from 'next-intl/server';
import { locales, defaultLocale, type Locale } from '@/lib/i18n/config';
import { BASE_URL } from '@/lib/constants/site';
import { InnerPageShell } from '@/components/layout/InnerPageShell';
import { MoroccoMatchTabs } from '@/components/homepage/HomeMatchTabs';
import { HomeTrendingPlayers } from '@/components/homepage/HomeTrendingPlayers';
import { LeagueLeftRail } from '@/components/league/LeagueLeftRail';
import { HomeNextMatch } from '@/components/homepage/HomeNextMatch';
import { HomeLionsAbroad } from '@/components/homepage/HomeLionsAbroad';
import { HomeStandingsMini } from '@/components/homepage/HomeStandingsMini';
import { HomeTopScorers } from '@/components/homepage/HomeTopScorers';
import { db } from '@/lib/db/client';
import { getCachedNow } from '@/lib/cached-now';
import { getStandings, getCurrentSeasons } from '@/lib/db/queries';
import {
  getHomeMatchesByCategory,
  getTrendingPlayers,
  getCompetitionsByIds,
} from '@/lib/db/queries/homepage';
import {
  getNextFeaturedMatches,
  getMoroccanPlayerPerformances,
  getRightRailTopScorers,
} from '@/lib/db/queries/right-rail';
import type { StandingRow } from '@/lib/db/queries';
import { MoroccoHubLinks } from '@/components/hubs/MoroccoHubLinks';
import { moroccoEditionHref, moroccoMatchTab } from '@/lib/seo/morocco-edition-url';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}

// ── Morocco-focused league definitions ──

const MOROCCO_LEAGUES = [
  {
    compId: 200,
    countryKey: 'maroc',
    slugs: { fr: 'botola-pro', en: 'botola-pro', ar: 'البطولة-الاحترافية' } as Record<
      string,
      string
    >,
    label: { fr: 'Botola Pro', en: 'Botola Pro', ar: 'البطولة الاحترافية' },
  },
  {
    compId: 201,
    countryKey: 'maroc',
    slugs: { fr: 'botola-2', en: 'botola-2', ar: 'بطولة-القسم-الثاني' } as Record<string, string>,
    label: { fr: 'Botola 2', en: 'Botola 2', ar: 'بطولة القسم الثاني' },
  },
  {
    compId: 822,
    countryKey: 'maroc',
    slugs: { fr: 'coupe-du-trone', en: 'coupe-du-trone', ar: 'كأس-العرش' } as Record<
      string,
      string
    >,
    label: { fr: 'Coupe du Trône', en: 'Coupe du Trône', ar: 'كأس العرش' },
  },
];

const LEFT_RAIL_SECTIONS = [
  {
    labelKey: 'morocco' as const,
    ids: [200, 201, 822],
  },
  {
    labelKey: 'tournaments' as const,
    ids: [1, 922, 6],
  },
];

const ALL_LEFT_RAIL_IDS = LEFT_RAIL_SECTIONS.flatMap((s) => s.ids);

// ── Metadata ──

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const typedLocale = locale as Locale;
  const t = await getTranslations({ locale, namespace: 'homepage' });
  const title = t('editionMetaTitle');
  const description = t('editionMetaDescription');
  const pageUrl = `${BASE_URL}${moroccoEditionHref(typedLocale)}`;

  const languages: Record<string, string> = {};
  for (const loc of locales) {
    languages[loc] = `${BASE_URL}${moroccoEditionHref(loc)}`;
  }
  languages['x-default'] = `${BASE_URL}${moroccoEditionHref(defaultLocale)}`;

  const ogImage = hubOgImage('edition-maroc', locale, title);

  return {
    title,
    description,
    alternates: { canonical: pageUrl, languages },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: pageUrl,
      siteName: 'DimaScore',
      locale: typedLocale === 'fr' ? 'fr_MA' : typedLocale === 'ar' ? 'ar_MA' : 'en',
      type: 'website',
      images: ogImage.og,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ogImage.twitter,
    },
  };
}

// ── Page ──

export default async function MoroccoEditionPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const typedLocale = locale as Locale;
  const t = await getTranslations({ locale, namespace: 'homepage' });

  const [currentSeasons, now, query] = await Promise.all([
    getCurrentSeasons(db),
    getCachedNow(),
    searchParams,
  ]);
  const seasonMap = new Map(currentSeasons.map((s) => [s.competitionId, s.year]));

  const [
    matchesByCategory,
    trendingPlayers,
    leftRailComps,
    standingsResults,
    nextFeaturedCandidates,
    moroccanPerformances,
    topScorersData,
  ] = await Promise.all([
    getHomeMatchesByCategory(db, 'MA'),
    getTrendingPlayers(db, 6),
    getCompetitionsByIds(db, ALL_LEFT_RAIL_IDS),
    Promise.all(
      MOROCCO_LEAGUES.map((l) => {
        const year = seasonMap.get(l.compId);
        if (!year) return Promise.resolve([] as StandingRow[]);
        return getStandings(db, l.compId, year);
      }),
    ),
    getNextFeaturedMatches(db),
    getMoroccanPlayerPerformances(db, 7, 6, typedLocale),
    getRightRailTopScorers(db, 5, typedLocale),
  ]);

  // Standings: Morocco leagues only
  const standingsLeagues = MOROCCO_LEAGUES.map((l, i) => ({
    compId: l.compId,
    compName: l.label[typedLocale] ?? l.label['en'],
    countryKey: l.countryKey,
    slug: l.slugs,
    rows: standingsResults[i],
  })).filter((l) => l.rows.length > 0);

  // Left-rail competition logos — LeagueLeftRail builds its own sections + curated names
  // from the mega-menu (single source of truth, shared with every other page).
  const competitionLogos = Object.fromEntries(leftRailComps.map((c) => [c.id, c.logoUrl]));

  const matchTabLabels = {
    all: t('all'),
    live: t('live'),
    upcoming: t('upcoming'),
    results: t('resultsTab'),
    today: t('today'),
    yesterday: t('yesterday'),
    tomorrow: t('tomorrow'),
    viewFullSchedule: t('viewFullSchedule'),
    showLess: t('showLess'),
    noMatches: t('noMatches'),
    noMatchesToday: t('noMatchesToday'),
    emptyState: t('emptyState'),
    yourMatches: t('yourMatches'),
  };

  const standingsLabels = {
    viewFullStandings: t('viewFullStandings'),
    team: t('team'),
    played: t('played'),
    won: t('won'),
    drawn: t('drawn'),
    lost: t('lost'),
    goalDiff: t('goalDiff'),
    points: t('points'),
  };

  return (
    <InnerPageShell
      leftRail={<LeagueLeftRail locale={typedLocale} competitionLogos={competitionLogos} />}
      center={
        <div className="space-y-4">
          <div className="rounded-xl border border-border-subtle bg-bg-surface p-4">
            <h1 className="text-lg font-semibold text-text-primary">{t('editionH1')}</h1>
            <p className="mt-1 text-sm text-text-secondary">{t('editionLead')}</p>
          </div>
          <MoroccoMatchTabs
            initialTab={moroccoMatchTab(query.tab)}
            live={matchesByCategory.live}
            upcoming={matchesByCategory.upcoming}
            results={matchesByCategory.results}
            locale={typedLocale}
            now={now}
            labels={matchTabLabels}
          />
          <HomeTrendingPlayers
            players={trendingPlayers}
            locale={typedLocale}
            labels={{
              trendingPlayers: t('trendingPlayers'),
              viewAll: t('viewAll'),
              goals: t('goals'),
            }}
          />
        </div>
      }
      rightRail={
        <div className="space-y-4">
          {nextFeaturedCandidates.length > 0 && (
            <HomeNextMatch
              candidates={nextFeaturedCandidates}
              locale={typedLocale}
              labels={{
                nextMatch: t('nextMatch'),
                liveNow: t('liveNow'),
                viewMatch: t('viewMatch'),
              }}
            />
          )}

          {moroccanPerformances.length > 0 && (
            <HomeLionsAbroad
              performances={moroccanPerformances}
              locale={typedLocale}
              labels={{
                lionsAbroad: t('lionsAbroad'),
                last48h: t('last48h'),
                goal: t('goal'),
                assist: t('assist'),
                cleanSheet: t('cleanSheet'),
                viewAll: t('viewAll'),
              }}
            />
          )}

          {standingsLeagues[0] && (
            <HomeStandingsMini
              compName={standingsLeagues[0].compName}
              countryKey={standingsLeagues[0].countryKey}
              slug={standingsLeagues[0].slug}
              rows={standingsLeagues[0].rows}
              locale={typedLocale}
              labels={standingsLabels}
            />
          )}

          {topScorersData.scorers.length > 0 && (
            <HomeTopScorers
              competitionName={topScorersData.competitionName}
              scorers={topScorersData.scorers}
              locale={typedLocale}
              labels={{
                topScorers: t('topScorers'),
              }}
            />
          )}
          <MoroccoHubLinks locale={typedLocale} current="edition" embedded />
        </div>
      }
    />
  );
}
