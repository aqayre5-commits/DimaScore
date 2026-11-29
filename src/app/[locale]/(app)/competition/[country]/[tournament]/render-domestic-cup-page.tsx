import { cacheLife } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/i18n/config';
import { DomesticCupPage } from '@/components/league/template/DomesticCupPage';
import { DARK_LOGOS, countryFlag } from '@/lib/competitions/artwork';
import { resolveCompetitionHeaderLogo } from '@/lib/constants/competition-logos';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildGraph,
  buildWebPage,
  buildBreadcrumbList,
  buildFixtureItemList,
} from '@/lib/seo/jsonld';
import { BASE_URL } from '@/lib/constants/site';
import { competitionEditionPath } from '@/lib/seo/competition-canonical';
import { supportsCompetitionBracket } from '@/lib/seo/competition-rounds';
import { type MegaMenuEntry } from '@/lib/constants/competitions-mega-menu';
import { db } from '@/lib/db/client';
import {
  getCompetitionById,
  getLeagueRounds,
  getLeagueFixtures,
  getResolvedTopScorers,
  getResolvedTopAssists,
  getTopCardsForLeague,
  getCompetitionTeams,
  getLeagueStatsMeta,
} from '@/lib/db/queries/league';
import { getStandings } from '@/lib/db/queries';
import { getCompetitionFormat } from '@/lib/competitions/formats';
import {
  GROUP_STAGE_TEMPLATE_IDS,
  SINGLE_YEAR_EDITION_IDS,
  editionYearLabel,
} from '@/lib/competitions/group-stage';
import { resolveCompetitionSeason } from '@/lib/competitions/league-season-query';
import { cacheCompetitionData } from '@/lib/competitions/cache-life';
import { formatSeasonLabel } from '@/lib/competitions/league-season';
import { toSiteDateKey, INTL_LOCALE, SITE_TZ } from '@/lib/utils/date';
import { competitionDisplayName, competitionHeading } from '@/lib/competitions/display-name';
import { getLeagueCountryName } from '@/lib/constants/league-content';
import { teamLabel } from '@/lib/i18n/localized-names';
import { localizeRound } from '@/lib/i18n/feed-labels';
import { CompetitionRail } from '@/components/match/centre/CompetitionRail';
import { getRailProps } from '@/components/match/centre/rail-props';
import { NavCompetitionRegister } from '@/components/chrome/NavCompetitionRegister';
import { mcFont } from '@/components/match/centre/font';
import type { BreadcrumbSegment } from '@/components/chrome/SeoBreadcrumb';
import '@/components/match/centre/match-centre.css';

async function getCachedCupData(
  competitionId: number,
  seasonYear: number,
  locale: Locale,
  withStandings = false,
  finishedSeason = false,
) {
  'use cache';
  cacheCompetitionData(finishedSeason);
  const [
    rounds,
    fixtures,
    topScorers,
    topAssists,
    topCards,
    competitionTeams,
    statsMeta,
    standings,
  ] = await Promise.all([
    getLeagueRounds(db, competitionId, seasonYear),
    getLeagueFixtures(db, competitionId, seasonYear),
    getResolvedTopScorers(db, competitionId, seasonYear, locale, 200),
    getResolvedTopAssists(db, competitionId, seasonYear, locale, 200),
    getTopCardsForLeague(db, competitionId, seasonYear, 200, locale),
    getCompetitionTeams(db, competitionId, seasonYear),
    getLeagueStatsMeta(db, competitionId, seasonYear),
    withStandings ? getStandings(db, competitionId, seasonYear) : Promise.resolve([]),
  ]);
  return {
    rounds,
    fixtures,
    topScorers,
    topAssists,
    topCards,
    competitionTeams,
    statsMeta,
    standings,
  };
}

async function getSiteTodayKey() {
  'use cache';
  cacheLife('minutes');
  return toSiteDateKey(new Date());
}

const CUP_TAB_HASHES: Record<
  Locale,
  { overview: string; fixtures: string; stages: string; stats: string }
> = {
  fr: { overview: 'apercu', fixtures: 'matchs', stages: 'phases', stats: 'statistiques' },
  en: { overview: 'overview', fixtures: 'fixtures', stages: 'stages', stats: 'stats' },
  ar: { overview: 'نظرة-عامة', fixtures: 'المباريات', stages: 'الأدوار', stats: 'الإحصائيات' },
};

export async function renderDomesticCupPage(
  competition: NonNullable<Awaited<ReturnType<typeof getCompetitionById>>>,
  entry: MegaMenuEntry,
  locale: Locale,
  rawLocale: string,
  rawCountry: string,
  rawTournament: string,
  seasonParam?: string,
  initialRoundSlug?: string | null,
  bracket = false,
) {
  const requestedYear = seasonParam ? Number(seasonParam) : null;
  // Independent reads run together (was ten awaits in series across this renderer); only the cup
  // data below needs the resolved season year.
  const [tBc, tL, tMenu, tCup, season, todayKey, railProps] = await Promise.all([
    getTranslations({ locale: rawLocale, namespace: 'breadcrumb' }),
    getTranslations({ locale: rawLocale, namespace: 'leaguePage' }),
    getTranslations({ locale: rawLocale, namespace: 'megaMenu' }),
    getTranslations({ locale: rawLocale, namespace: 'domesticCup' }),
    resolveCompetitionSeason(
      competition.id,
      requestedYear != null && Number.isFinite(requestedYear) ? requestedYear : null,
      GROUP_STAGE_TEMPLATE_IDS.has(competition.id),
    ),
    getSiteTodayKey(),
    getRailProps(locale, competition.id),
  ]);
  const { seasonYear, seasons: availableSeasons, currentSeasonYear } = season;

  const competitionName = competitionDisplayName(
    competition.name,
    locale,
    tMenu.has(entry.labelKey) ? tMenu(entry.labelKey) : null,
    competition.slug,
  );

  if (!seasonYear) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-8">
        <div className="mt-8 flex flex-col items-center gap-4 text-center">
          <h1 className="text-xl font-semibold text-text-primary">{competitionName}</h1>
          <p className="text-sm text-text-tertiary">{tL('comingSoon')}</p>
        </div>
      </div>
    );
  }

  // UEFA league-phase cups (CL / EL / ECL) share this template and add the single league-phase table.
  const editionFormat = getCompetitionFormat(competition.id, seasonYear);
  // Group-stage tournaments (World Cup, AFCON, …) show group tables, best thirds and the draw.
  const groupMode =
    GROUP_STAGE_TEMPLATE_IDS.has(competition.id) ||
    (competition.id === 2 && editionFormat?.groups != null);
  const phaseFormat = groupMode ? null : (editionFormat?.leaguePhase ?? null);
  const {
    rounds,
    fixtures,
    topScorers,
    topAssists,
    topCards,
    competitionTeams,
    statsMeta,
    standings,
  } = await getCachedCupData(
    competition.id,
    seasonYear,
    locale,
    phaseFormat != null || groupMode,
    currentSeasonYear != null && seasonYear < currentSeasonYear,
  );

  const statsThroughLabel = statsMeta.throughAt
    ? new Intl.DateTimeFormat(INTL_LOCALE[locale], {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: SITE_TZ,
      }).format(new Date(statsMeta.throughAt))
    : null;

  const firstRound = rounds[0]?.round ?? fixtures.find((f) => f.round)?.round ?? null;
  const statsFromLabel = firstRound
    ? tCup('recordsFrom', { round: localizeRound(firstRound, locale) || firstRound })
    : null;

  const hideStats =
    topScorers.length + topAssists.length + topCards.length === 0 && !statsMeta.playerCount;

  const { rail, current: railCurrent } = railProps;

  const seasonLabel = SINGLE_YEAR_EDITION_IDS.has(competition.id)
    ? editionYearLabel(competition.id, seasonYear)
    : formatSeasonLabel(seasonYear);
  const countryName = getLeagueCountryName(competition.countryCode, locale);

  const breadcrumbs: BreadcrumbSegment[] = [
    { label: tBc('football'), href: `/${rawLocale}` },
    ...(countryName
      ? [
          competition.countryCode === 'MA'
            ? { label: countryName, href: `/${rawLocale}/edition/maroc` }
            : { label: countryName },
        ]
      : []),
    { label: competitionName },
  ];

  const hashes = CUP_TAB_HASHES[locale];
  const logoSrc = resolveCompetitionHeaderLogo(
    competition.id,
    competition.logoUrl,
    competition.logoStatus,
  );
  const invertLogo = DARK_LOGOS.has(competition.id);
  const flag = countryFlag(competition.countryCode);
  const basePath = `/${rawLocale}/competition/${rawCountry}/${rawTournament}`;
  const clubs = competitionTeams.map((team) => ({
    id: team.id,
    slug: team.slug,
    name: teamLabel(team, locale),
    logoUrl: team.logoUrl,
    logoStatus: team.logoStatus,
    code: team.code,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
  }));
  const editionPath = competitionEditionPath(entry, locale, seasonYear, currentSeasonYear);
  const bracketHref = supportsCompetitionBracket(competition.id) ? `${editionPath}/bracket` : null;
  const suffix = bracket ? '/bracket' : initialRoundSlug ? `/round/${initialRoundSlug}` : '';
  const pageUrl = `${BASE_URL}${editionPath}${suffix}`;
  const seasonLinks = Object.fromEntries(
    availableSeasons.map(({ year }) => [
      year,
      `${competitionEditionPath(entry, locale, year, currentSeasonYear)}${bracket ? '/bracket' : ''}`,
    ]),
  );

  return (
    <>
      <JsonLd
        graph={buildGraph(
          buildWebPage({
            url: pageUrl,
            name: competitionHeading(competitionName, seasonLabel),
            locale,
            baseUrl: BASE_URL,
            type: 'CollectionPage',
            hasBreadcrumb: true,
            mainEntityId: `${pageUrl}#fixtures`,
          }),
          buildBreadcrumbList(breadcrumbs, pageUrl, BASE_URL),
          buildFixtureItemList({
            fixtures: fixtures
              .filter((f) => f.homeTeam && f.awayTeam)
              .map((f) => ({
                id: f.id,
                kickoffAt: f.kickoffAt,
                statusCode: f.statusCode,
                homeName: teamLabel(f.homeTeam, locale),
                awayName: teamLabel(f.awayTeam, locale),
                homeSlug: f.homeTeam!.slug,
                awaySlug: f.awayTeam!.slug,
              })),
            locale,
            baseUrl: BASE_URL,
            pageUrl,
          }),
        )}
      />
      <NavCompetitionRegister current={railCurrent} rail={rail} />
      <div className={`mc ${mcFont.variable}`}>
        <div className="shell">
          <aside className="rail">
            <CompetitionRail {...rail} />
          </aside>
          <div className="mc-mainarea">
            <DomesticCupPage
              locale={locale}
              competitionId={competition.id}
              competitionName={competitionName}
              logoSrc={logoSrc}
              invertLogo={invertLogo}
              countryName={countryName}
              countryFlag={flag}
              seasonYear={seasonYear}
              seasonLabel={seasonLabel}
              availableSeasons={availableSeasons}
              currentSeasonYear={currentSeasonYear}
              basePath={basePath}
              editionPath={editionPath}
              seasonLinks={seasonLinks}
              bracketHref={bracketHref}
              initialBracket={bracket}
              hashes={hashes}
              fixtures={fixtures}
              rounds={rounds}
              topScorers={topScorers}
              topAssists={topAssists}
              topCards={topCards}
              clubs={clubs}
              todayKey={todayKey}
              statsPlayerCount={statsMeta.playerCount}
              statsThroughLabel={statsThroughLabel}
              statsFromLabel={hideStats ? null : statsFromLabel}
              hideStats={hideStats}
              initialRoundSlug={initialRoundSlug ?? null}
              leaguePhase={phaseFormat ? { standings, zones: phaseFormat.zones } : null}
              groupStage={groupMode ? { standings, format: editionFormat } : null}
            />
          </div>
        </div>
      </div>
    </>
  );
}
