'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { mcFont } from '@/components/match/centre/font';
import type { FixtureWithTeams, StandingRow } from '@/lib/db/queries';
import type { TopPlayerRow, TopCardRow, RoundInfo } from '@/lib/db/queries/league';
import type { PremierLeagueMatchweek } from '@/lib/db/queries/premier-league-matchweek';
import type { PremierLeagueCleanSheets } from '@/lib/db/queries/premier-league-clean-sheets';
import type { Locale } from '@/lib/i18n/config';
import { localizeRound } from '@/lib/i18n/feed-labels';
import {
  PREMIER_LEAGUE_ID,
  selectPremierLeagueFeatured,
} from '@/lib/competitions/premier-league-featured';
import { formatDateLabel } from '@/lib/utils/date';
import { useViewerTimeZone } from '@/components/shared/LocalTime';
import {
  pickKeyMatches,
  pickFeaturedMatch,
  uniqueDayKeys,
  defaultDayKey,
  buildMatchweekOptions,
  filterFixtures,
  groupFixturesByDay,
  fixtureDayKey,
  isFinishedStatus,
  isListedFixture,
  type FixtureFilter,
  type TableSplit,
} from '@/lib/competitions/template-model';
import {
  CompetitionIdentity,
  FeaturedMatch,
  HomeFeaturedMatch,
  type HomeFeaturedLabels,
  UpcomingRail,
  CompetitionMatchRow,
  StandingsTable,
  PlayerRanking,
  StatsBoard,
  ClubDetails,
  ClubDirectory,
  type CompetitionClub,
  PeriodSelect,
  mapScorers,
  mapAssists,
  usePatchedFixtures,
} from './CompetitionBits';
import { PremierLeagueRecap, PremierLeagueXI } from './PremierLeagueMatchweek';
import '../competition-page.css';
import '../premier-league-matchweek.css';
import '@/components/home/home-page.css';

export interface CompetitionTabHashes {
  overview: string;
  standings: string;
  fixtures: string;
  stats: string;
  teams: string;
}

/**
 * The "Upcoming" box chosen on the server (see src/lib/top-matches): fixture ids in display order,
 * the cards that belong to other competitions, and the competition line for those cards.
 */
export interface CompetitionTopMatches {
  order: number[];
  elsewhere: FixtureWithTeams[];
  kinds: Record<number, string>;
}

export interface CompetitionHomeCards extends HomeFeaturedLabels {
  comingUp: string;
  snapshotTime: number;
}

const NO_FIXTURES: FixtureWithTeams[] = [];

export interface CompetitionPageProps {
  locale: Locale;
  competitionId: number;
  competitionName: string;
  logoSrc: string | null;
  invertLogo: boolean;
  countryName: string | null;
  countryFlag: string | null;
  introText: string | null;
  seasonYear: number;
  seasonLabel: string;
  availableSeasons: { year: number; isCurrent: boolean }[];
  currentSeasonYear?: number | null;
  basePath: string;
  hashes: CompetitionTabHashes;
  fixtures: FixtureWithTeams[];
  standings: StandingRow[];
  topMatches?: CompetitionTopMatches;
  rounds: RoundInfo[];
  defaultRound: number;
  initialTab?: 'overview' | 'fixtures';
  topScorers: TopPlayerRow[];
  topAssists: TopPlayerRow[];
  topCards: TopCardRow[];
  cleanSheets?: PremierLeagueCleanSheets;
  clubs: CompetitionClub[];
  tableCaption?: string;
  todayKey: string;
  homeCards?: CompetitionHomeCards;
  statsPlayerCount?: number;
  statsThroughLabel?: string | null;
  matchweek?: PremierLeagueMatchweek | null;
}

const TAB_KEYS = ['overview', 'fixtures', 'standings', 'stats', 'teams'] as const;
type TabKey = (typeof TAB_KEYS)[number];

function hashToKey(hashes: CompetitionTabHashes, hash: string): TabKey | null {
  try {
    hash = decodeURIComponent(hash);
  } catch {
    return null;
  }

  const entries: [TabKey, string][] = [
    ['overview', hashes.overview],
    ['fixtures', hashes.fixtures],
    ['standings', hashes.standings],
    ['stats', hashes.stats],
    ['teams', hashes.teams],
  ];
  if (TAB_KEYS.includes(hash as TabKey)) return hash as TabKey;
  const found = entries.find(([, h]) => h === hash);
  return found ? found[0] : null;
}

function initScript(hashes: CompetitionTabHashes): string {
  const map: Record<string, TabKey> = {
    [hashes.overview]: 'overview',
    [hashes.fixtures]: 'fixtures',
    [hashes.standings]: 'standings',
    [hashes.stats]: 'stats',
    [hashes.teams]: 'teams',
    overview: 'overview',
    fixtures: 'fixtures',
    standings: 'standings',
    stats: 'stats',
    teams: 'teams',
  };
  return `(function(){try{var r=document.currentScript.parentElement;var h=decodeURIComponent(location.hash.slice(1));var a=${JSON.stringify(
    map,
  )};if(Object.hasOwn(a,h))r.setAttribute('data-tab',a[h]);}catch(e){}})();`;
}

export function CompetitionPage({
  locale,
  competitionId,
  competitionName,
  logoSrc,
  invertLogo,
  countryName,
  countryFlag,
  introText,
  seasonYear,
  seasonLabel,
  availableSeasons,
  currentSeasonYear,
  basePath,
  hashes,
  fixtures,
  standings,
  topMatches,
  rounds,
  defaultRound,
  initialTab = 'overview',
  topScorers,
  topAssists,
  topCards,
  cleanSheets,
  clubs,
  tableCaption,
  todayKey,
  homeCards,
  statsPlayerCount = 0,
  statsThroughLabel = null,
  matchweek,
}: CompetitionPageProps) {
  const t = useTranslations('leaguePage');
  const teamsLabel = useTranslations('chrome')('teams');
  const rootRef = useRef<HTMLDivElement>(null);
  const patched = usePatchedFixtures(fixtures);
  const timeZone = useViewerTimeZone();
  const [tab, setTab] = useState<TabKey>(initialTab);

  const usesHomeCards = homeCards != null;
  const snapshotTime = homeCards?.snapshotTime;
  const [browserTime, setBrowserTime] = useState<number>();
  useEffect(() => {
    if (!usesHomeCards) return;
    const update = () => setBrowserTime(Date.now());
    const start = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 60_000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(interval);
    };
  }, [usesHomeCards]);
  const now = useMemo(
    () => new Date(browserTime ?? snapshotTime ?? todayKey + 'T12:00:00Z'),
    [browserTime, snapshotTime, todayKey],
  );
  const usesPremierRanking = usesHomeCards && seasonYear === currentSeasonYear;
  const premierSelection = useMemo(
    () =>
      usesPremierRanking ? selectPremierLeagueFeatured(patched, seasonYear, now.getTime()) : null,
    [usesPremierRanking, seasonYear, patched, now],
  );
  const featured = useMemo(
    () => (premierSelection ? premierSelection.hero : pickFeaturedMatch(patched, now)),
    [premierSelection, patched, now],
  );
  const patchedElsewhere = usePatchedFixtures(topMatches?.elsewhere ?? NO_FIXTURES);
  const keyMatches = useMemo(() => {
    if (premierSelection) return premierSelection.upcoming;
    if (usesHomeCards) return NO_FIXTURES;
    const keys = pickKeyMatches(patched, 3, now);
    const legacy = (() => {
      if (!featured) return keys.slice(0, 3);
      const rest = keys.filter((f) => f.id !== featured.id);
      const filled = rest.length >= 2 ? rest : keys;
      return filled.slice(0, 3);
    })();
    if (!topMatches) return legacy;
    // Server order (best first); drop the hero and anything that has finished since.
    const byId = new Map([...patched, ...patchedElsewhere].map((f) => [f.id, f]));
    const ranked = topMatches.order
      .map((id) => byId.get(id))
      .filter(
        (f): f is FixtureWithTeams =>
          !!f &&
          f.id !== featured?.id &&
          isListedFixture(f.statusCode) &&
          !isFinishedStatus(f.statusCode),
      );
    if (ranked.length >= 2) return ranked.slice(0, 3);
    const seen = new Set(ranked.map((f) => f.id));
    return [...ranked, ...legacy.filter((f) => !seen.has(f.id))].slice(0, 3);
  }, [patched, patchedElsewhere, topMatches, featured, now, usesHomeCards, premierSelection]);

  const days = useMemo(() => uniqueDayKeys(patched, timeZone), [patched, timeZone]);
  const [day, setDay] = useState(() => defaultDayKey(patched, now));
  const selectedDay = days.includes(day)
    ? day
    : defaultDayKey(patched, timeZone ? now : new Date(), timeZone);
  const [filter, setFilter] = useState<FixtureFilter>('all');
  const [round, setRound] = useState(defaultRound);
  const [split, setSplit] = useState<TableSplit>('overall');

  const matchweeks = useMemo(
    () =>
      buildMatchweekOptions(
        patched,
        rounds,
        locale,
        (n, label) => localizeRound(label, locale) || t('roundNumber', { n }),
      ),
    [patched, rounds, locale, t],
  );
  const currentWeek = matchweeks.find((w) => w.roundNumber === round) ?? matchweeks[0];

  const dayFixtures = useMemo(
    () => patched.filter((f) => fixtureDayKey(f, timeZone) === selectedDay),
    [patched, selectedDay, timeZone],
  );
  const weekFixtures = useMemo(() => {
    const ids = new Set(currentWeek?.fixtureIds ?? []);
    const inWeek =
      ids.size > 0
        ? patched.filter((f) => ids.has(f.id))
        : patched.filter((f) => f.roundNumber === round);
    return filterFixtures(inWeek, filter, now);
  }, [patched, currentWeek, round, filter, now]);
  const weekGroups = useMemo(
    () => groupFixturesByDay(weekFixtures, timeZone),
    [weekFixtures, timeZone],
  );

  const overviewScorers = useMemo(() => {
    const all = mapScorers(topScorers);
    if (all.length === 0) return all;
    const cut = all[9]?.value;
    if (cut == null) return all.slice(0, 10);
    // Include everyone tied at the 10th-place cut-off.
    return all.filter((p, i) => i < 10 || p.value === cut);
  }, [topScorers]);

  useEffect(() => {
    function apply() {
      const key = hashToKey(hashes, window.location.hash.slice(1));
      if (key) {
        setTab(key);
        rootRef.current?.setAttribute('data-tab', key);
      }
    }
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [hashes]);

  const select = useCallback(
    (key: TabKey) => {
      setTab(key);
      rootRef.current?.setAttribute('data-tab', key);
      const hash = hashes[key];
      if (window.location.hash.slice(1) !== encodeURIComponent(hash)) {
        window.history.replaceState(null, '', `#${hash}`);
      }
    },
    [hashes],
  );

  const isPremierLeague = competitionId === PREMIER_LEAGUE_ID;
  const visibleTabs: { key: TabKey; hash: string; label: string }[] = [
    { key: 'overview', hash: hashes.overview, label: t('overviewTab') },
    { key: 'fixtures', hash: hashes.fixtures, label: t('viewFixtures') },
    { key: 'standings', hash: hashes.standings, label: t('tableTab') },
    { key: 'stats', hash: hashes.stats, label: t('stats') },
  ];

  if (isPremierLeague) {
    visibleTabs.push({ key: 'teams', hash: hashes.teams, label: teamsLabel });
  }

  function onTabKey(e: KeyboardEvent<HTMLAnchorElement>, index: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const direction = locale === 'ar' ? -1 : 1;
    const step = e.key === 'ArrowRight' ? direction : -direction;
    const next = visibleTabs[(index + step + visibleTabs.length) % visibleTabs.length];
    e.preventDefault();
    select(next.key);
    e.currentTarget.parentElement
      ?.querySelector<HTMLAnchorElement>(`[data-pl-tab="${next.key}"]`)
      ?.focus();
  }

  const todayLabel = t('today');
  const showProvisionalNote = !isPremierLeague;
  const rail = (
    <UpcomingRail
      fixtures={keyMatches}
      locale={locale}
      heading={homeCards?.comingUp ?? t('upcoming')}
      kinds={topMatches?.kinds}
      competitionName={usesHomeCards ? competitionName : undefined}
      homeLayout={usesHomeCards}
      now={usesHomeCards ? now.getTime() : undefined}
    />
  );

  return (
    <div
      className={`pl pl-page ${mcFont.variable}${homeCards ? ' pl-home-cards' : ''}`}
      data-pl-root
      data-season={seasonLabel}
    >
      <CompetitionIdentity
        competitionId={competitionId}
        name={competitionName}
        logoSrc={logoSrc}
        invertLogo={invertLogo}
        countryName={countryName}
        countryFlag={countryFlag}
        seasonYear={seasonYear}
        availableSeasons={availableSeasons}
        currentSeasonYear={currentSeasonYear}
        locale={locale}
        basePath={basePath}
      />

      <div ref={rootRef} className="pl-panels" data-tab={tab} data-pl-tabs suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: initScript(hashes) }} />
        <nav className="pl-tabs" aria-label={competitionName}>
          {visibleTabs.map((item, i) => (
            <a
              key={item.key}
              href={`#${item.hash}`}
              className="pl-tab"
              data-pl-tab={item.key}
              aria-current={tab === item.key ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                select(item.key);
              }}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div data-pl-panel="overview" className={matchweek ? 'pl-matchweek-panel' : undefined}>
          <div className="pl-layout pl-overview">
            <section className="pl-feature">
              {featured ? (
                homeCards ? (
                  <HomeFeaturedMatch
                    fixture={featured}
                    locale={locale}
                    competitionName={competitionName}
                    labels={homeCards}
                    now={now.getTime()}
                    homeLayout
                  />
                ) : (
                  <FeaturedMatch
                    fixture={featured}
                    locale={locale}
                    competitionName={competitionName}
                    roundLabel={featured.round ? localizeRound(featured.round, locale) : null}
                  />
                )
              ) : (
                <p className="pl-empty">{t('noFixturesAvailable')}</p>
              )}
            </section>
            {rail}
            <div className="pl-main">
              <section className="pl-schedule">
                <div className="pl-head">
                  <h2 id="pl-day-heading">{t('fixtures')}</h2>
                  {days.length > 0 && (
                    <PeriodSelect
                      labelledBy="pl-day-heading"
                      value={selectedDay}
                      onChange={setDay}
                      display={formatDateLabel(selectedDay, locale, todayLabel, timeZone)}
                    >
                      {days.map((d) => (
                        <option key={d} value={d}>
                          {formatDateLabel(d, locale, todayLabel, timeZone)}
                        </option>
                      ))}
                    </PeriodSelect>
                  )}
                </div>
                {dayFixtures.length === 0 ? (
                  <p className="pl-empty">{t('noFixturesOnDay')}</p>
                ) : (
                  dayFixtures.map((f) => (
                    <CompetitionMatchRow
                      key={f.id}
                      fixture={f}
                      locale={locale}
                      minute={homeCards ? f.minute : undefined}
                    />
                  ))
                )}
              </section>
              {matchweek && (
                <PremierLeagueRecap key={matchweek.roundNumber} week={matchweek} locale={locale} />
              )}
            </div>
            <div className="pl-side">
              <section className="pl-summary">
                <div className="pl-head">
                  <h2>{t('standings')}</h2>
                </div>
                {standings.length > 0 ? (
                  <StandingsTable
                    standings={standings}
                    fixtures={patched}
                    locale={locale}
                    split="overall"
                    caption={tableCaption}
                    showProvisionalNote={showProvisionalNote}
                    plain={isPremierLeague}
                    rowLimit={isPremierLeague ? 6 : undefined}
                  />
                ) : (
                  <p className="pl-empty">{t('comingSoon')}</p>
                )}
              </section>
              {matchweek && (
                <PremierLeagueXI
                  key={`${seasonYear}-xi-${matchweek.roundNumber}`}
                  week={matchweek}
                  fixtures={fixtures}
                  locale={locale}
                />
              )}
            </div>
            {!isPremierLeague && (
              <section className="pl-leaders">
                <div className="pl-head">
                  <h2>{t('topScorers')}</h2>
                  <a
                    className="link"
                    href={`#${hashes.stats}`}
                    onClick={(e) => {
                      e.preventDefault();
                      select('stats');
                    }}
                  >
                    {t('allStats')}
                  </a>
                </div>
                <PlayerRanking title={t('goals')} players={overviewScorers} locale={locale} />
              </section>
            )}
            {!isPremierLeague && <ClubDetails teams={clubs} intro={introText} locale={locale} />}
          </div>
        </div>

        <div data-pl-panel="fixtures">
          <div className="pl-mobile-top">{rail}</div>
          <div className="pl-layout">
            <div className="pl-main">
              <div className="ds-fixture-toolbar">
                <div className="pl-controls" role="group" aria-label={t('fixtures')}>
                  {(['all', 'upcoming', 'results'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={filter === key}
                      onClick={() => setFilter(key)}
                    >
                      {t(key === 'all' ? 'all' : key === 'upcoming' ? 'upcoming' : 'results')}
                    </button>
                  ))}
                </div>
                {currentWeek && (
                  <PeriodSelect
                    value={String(currentWeek.roundNumber)}
                    onChange={(v) => setRound(Number(v))}
                    display={currentWeek.rangeLabel || currentWeek.openLabel}
                  >
                    {matchweeks.map((w) => (
                      <option key={w.roundNumber} value={w.roundNumber}>
                        {w.openLabel}
                      </option>
                    ))}
                  </PeriodSelect>
                )}
              </div>
              {weekGroups.length === 0 ? (
                <p className="pl-empty">{t('noFixtures')}</p>
              ) : (
                weekGroups.map((g) => (
                  <div key={g.key}>
                    <h3 className="ghead">
                      {formatDateLabel(g.key, locale, todayLabel, timeZone)}
                    </h3>
                    {g.fixtures.map((f) => (
                      <CompetitionMatchRow
                        key={f.id}
                        fixture={f}
                        locale={locale}
                        minute={homeCards ? f.minute : undefined}
                      />
                    ))}
                  </div>
                ))
              )}
            </div>
            <aside className="pl-side pl-aux-desktop">{rail}</aside>
          </div>
        </div>

        <div data-pl-panel="standings">
          <div className="pl-mobile-top">{rail}</div>
          <div className="pl-layout">
            <div className="pl-main">
              <div className="pl-controls" role="group" aria-label={t('standings')}>
                {(['overall', 'home', 'away'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={split === key}
                    onClick={() => setSplit(key)}
                  >
                    {t(key === 'overall' ? 'overall' : key)}
                  </button>
                ))}
              </div>
              {standings.length > 0 ? (
                <StandingsTable
                  standings={standings}
                  fixtures={patched}
                  locale={locale}
                  split={split}
                  caption={tableCaption}
                  showProvisionalNote={showProvisionalNote}
                />
              ) : (
                <p className="pl-empty">{t('comingSoon')}</p>
              )}
            </div>
            <aside className="pl-side pl-aux-desktop">{rail}</aside>
          </div>
        </div>

        <div data-pl-panel="stats">
          <div className="pl-mobile-top">{rail}</div>
          <div className="pl-layout">
            <div className="pl-main pl-stats-boards">
              {!isPremierLeague && topScorers.length + topAssists.length + topCards.length === 0 ? (
                <p className="pl-empty">{t('comingSoon')}</p>
              ) : (
                <StatsBoard
                  scorers={mapScorers(topScorers)}
                  assists={mapAssists(topAssists)}
                  cards={isPremierLeague ? undefined : topCards}
                  cleanSheets={cleanSheets}
                  locale={locale}
                  playerCount={statsPlayerCount}
                  throughLabel={statsThroughLabel}
                />
              )}
            </div>
            <aside className="pl-side pl-aux-desktop">{rail}</aside>
          </div>
        </div>

        <div data-pl-panel="teams">
          {isPremierLeague ? (
            <ClubDirectory teams={clubs} locale={locale} label={teamsLabel} />
          ) : (
            <>
              <div className="pl-mobile-top">{rail}</div>
              <div className="pl-layout">
                <div className="pl-main">
                  <ClubDetails teams={clubs} intro={introText} locale={locale} />
                </div>
                <aside className="pl-side pl-aux-desktop">{rail}</aside>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
