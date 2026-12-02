'use client';

import { useEffect, useMemo, useState } from 'react';
import { TeamMark } from '@/components/shared/TeamMark';
import { IntentLink } from '@/components/shared/IntentLink';
import { useFollows } from '@/hooks/useFollows';
import { useLiveFixtures } from '@/hooks/useLiveFixtures';
import { localizeRound } from '@/lib/i18n/feed-labels';
import type { StandingRow } from '@/lib/db/queries';
import type { Locale } from '@/lib/i18n/config';
import {
  CompetitionMatchRow,
  HomeFeaturedMatch,
  type HomeFeaturedLabels,
  StandingsTable,
  UpcomingCard,
} from '@/components/league/template/CompetitionBits';
import { StagePicker } from '@/components/league/template/StagePicker';
import { HomePlayerStats, type HomePlayerStatsLabels } from './HomePlayerStats';
import {
  filterHome,
  groupByCompetition,
  homeDayKey,
  pickHero,
  pickTopComingUp,
  pickStandingsLeague,
  rankFrom,
  type HomeFilter,
  type HomeFixture,
  type HomeTopCandidate,
} from '@/lib/home/model';
import '@/components/league/competition-page.css';
import '@/components/league/cup-page.css';
import './home-page.css';

export interface HomeCompetitionMeta {
  name: string;
  /** Competition page; null when it has none (e.g. Friendlies). */
  href: string | null;
  country: string | null;
  logo: string | null;
  priority: number;
}

export interface HomeStandingsOption {
  id: number;
  season: number;
  label: string;
  href: string;
  logo: string | null;
  rows: StandingRow[];
}

export interface HomeLabels extends HomeFeaturedLabels {
  heading: string;
  featuredMatch: string;
  comingUp: string;
  todaysMatches: string;
  chooseDay: string;
  all: string;
  live: string;
  upcoming: string;
  finished: string;
  liveStandings: string;
  chooseLeague: string;
  playerStats: HomePlayerStatsLabels;
  yesterday: string;
  noMatchesDay: string;
  noMatchesFilter: string;
  showAll: string;
}

export interface HomePageProps {
  locale: Locale;
  todayKey: string;
  /** Snapshot time of the server data, used until the client clock takes over. */
  now: number;
  dayKeys: string[];
  fixtures: HomeFixture[];
  competitions: Record<number, HomeCompetitionMeta>;
  editorialOrder: number[];
  standings: HomeStandingsOption[];
  /** The best-ranked upcoming matches for the "Upcoming" box (see src/lib/top-matches). */
  topPool?: HomeTopCandidate[];
  labels: HomeLabels;
}

const INTL: Record<Locale, string> = { en: 'en-GB', fr: 'fr-FR', ar: 'ar-MA' };

function shortDate(key: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL[locale], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${key}T12:00:00Z`));
}

function featuredRound(fixture: HomeFixture, locale: Locale) {
  const round = localizeRound(fixture.round, locale);
  const matchweek =
    fixture.competitionId === 39 &&
    /^(?:Regular Season\s*-\s*|Matchweek\s+)(\d+)$/i.exec(fixture.round?.trim() ?? '');
  if (!matchweek) return round;
  const week = matchweek[1];
  if (locale === 'ar') return <abbr title={round}>الجولة {week}</abbr>;
  return (
    <abbr title={locale === 'fr' ? `Journée ${week}` : `Matchweek ${week}`}>
      {locale === 'fr' ? 'J' : 'MW'}
      {week}
    </abbr>
  );
}

export function HomePage({
  locale,
  todayKey,
  now: snapshot,
  dayKeys,
  fixtures,
  competitions,
  editorialOrder,
  standings,
  topPool,
  labels,
}: HomePageProps) {
  const { followedMatches, followedComps } = useFollows();
  const patches = useLiveFixtures();
  const [nowMs, setNowMs] = useState(snapshot);
  const [day, setDay] = useState(todayKey);
  const [filter, setFilter] = useState<HomeFilter>('all');
  const [leagueChoice, setLeagueChoice] = useState<number | null>(null);

  useEffect(() => {
    // After hydration: the live clock replaces the snapshot time, and a shared ?day= link opens
    // that day (the server always renders today, so the page stays static).
    const start = window.setTimeout(() => {
      setNowMs(Date.now());
      const wanted = new URLSearchParams(window.location.search).get('day');
      if (wanted && dayKeys.includes(wanted)) setDay(wanted);
    }, 0);
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
  }, [dayKeys]);

  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const rank = useMemo(() => rankFrom(editorialOrder), [editorialOrder]);
  const priority = (id: number) => competitions[id]?.priority ?? 100;

  const patched = useMemo(() => {
    if (patches.size === 0) return fixtures;
    return fixtures.map((f) => {
      const p = patches.get(f.id);
      if (!p || (p.liveRevision ?? 0) < (f.liveRevision ?? 0)) return f;
      return {
        ...f,
        ...p,
        competitionId: f.competitionId,
        seasonYear: f.seasonYear,
        awaitingUpdate: p.awaitingUpdate ?? (p.statusCode === f.statusCode && f.awaitingUpdate),
      };
    });
  }, [fixtures, patches]);

  const dayFixtures = useMemo(() => patched.filter((f) => homeDayKey(f) === day), [patched, day]);
  const prefs = useMemo(
    () => ({ starred: followedMatches, pinned: followedComps }),
    [followedMatches, followedComps],
  );
  const hero = useMemo(
    () => pickHero(dayFixtures, now, prefs, rank),
    [dayFixtures, now, prefs, rank],
  );
  const coming = useMemo(
    () =>
      pickTopComingUp(topPool, patched, day, hero?.id ?? null, now).sort(
        (a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime() || a.id - b.id,
      ),
    [topPool, patched, day, hero, now],
  );
  const groups = useMemo(
    () => groupByCompetition(filterHome(dayFixtures, filter, now), followedComps, rank, priority),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dayFixtures, filter, now, followedComps, rank, competitions],
  );

  const dayWord = (key: string) =>
    key === todayKey
      ? labels.today
      : dayKeys.indexOf(key) === dayKeys.indexOf(todayKey) - 1
        ? labels.yesterday
        : dayKeys.indexOf(key) === dayKeys.indexOf(todayKey) + 1
          ? labels.tomorrow
          : shortDate(key, locale);
  const standingIds = standings.map((s) => s.id);
  const leagueId = leagueChoice ?? pickStandingsLeague(standingIds, dayFixtures, now);
  const league = standings.find((s) => s.id === leagueId) ?? standings[0];
  const leagueFixtures = useMemo(
    () => (league ? patched.filter((f) => f.competitionId === league.id) : []),
    [patched, league],
  );

  const pickDay = (key: string) => {
    setDay(key);
    const url = key === todayKey ? window.location.pathname : `?day=${key}`;
    window.history.replaceState(null, '', url);
  };

  const filters: HomeFilter[] = ['all', 'live', 'upcoming', 'finished'];
  const filterLabel: Record<HomeFilter, string> = {
    all: labels.all,
    live: labels.live,
    upcoming: labels.upcoming,
    finished: labels.finished,
  };

  return (
    <div className="pl ds-home">
      <h1 className="ds-home-vh">{labels.heading}</h1>
      <div
        className={`overall ${hero ? 'has-feature' : 'no-feature'} ${coming.length ? 'has-coming' : 'no-coming'}`}
      >
        {hero ? (
          <section className="feature" aria-label={labels.featuredMatch}>
            <HomeFeaturedMatch
              fixture={hero}
              competitionName={competitions[hero.competitionId]?.name}
              roundLabel={featuredRound(hero, locale)}
              locale={locale}
              labels={labels}
              now={nowMs}
              homeLayout
            />
          </section>
        ) : null}
        {coming.length > 0 ? (
          <section className="soon" aria-label={labels.comingUp}>
            <div className="upgrid">
              {coming.map((f) => (
                <UpcomingCard
                  key={f.id}
                  fixture={f}
                  locale={locale}
                  kind={competitions[f.competitionId]?.name}
                  now={nowMs}
                  homeLayout
                />
              ))}
            </div>
          </section>
        ) : null}
        <section className="matches" aria-labelledby="home-matches-title">
          <div className="sectionhead">
            <h2 id="home-matches-title">{labels.todaysMatches}</h2>
            <StagePicker
              label={labels.chooseDay}
              current={day}
              options={dayKeys.map((k) => ({
                slug: k,
                label: shortDate(k, locale),
                detail: dayWord(k),
              }))}
              hrefFor={(k) => (k === todayKey ? `/${locale}` : `/${locale}?day=${k}`)}
              onSelect={pickDay}
            />
          </div>
          <div className="tabs" role="group" aria-label={labels.todaysMatches}>
            {filters.map((key) => (
              <button
                key={key}
                type="button"
                className="tab"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {filterLabel[key]}
              </button>
            ))}
          </div>
          {dayFixtures.length === 0 ? (
            <p className="empty">{labels.noMatchesDay}</p>
          ) : groups.length === 0 ? (
            <p className="empty">
              {labels.noMatchesFilter}{' '}
              <button type="button" className="link" onClick={() => setFilter('all')}>
                {labels.showAll}
              </button>
            </p>
          ) : (
            groups.map((g) => {
              const comp = competitions[g.competitionId];
              return (
                <section key={g.competitionId} className="leaguegroup">
                  <div className="ghead">
                    {comp?.href ? (
                      <IntentLink href={comp.href}>
                        <strong>{comp.name}</strong>
                      </IntentLink>
                    ) : (
                      <strong>{comp?.name}</strong>
                    )}
                    {comp?.country ? <span>· {comp.country}</span> : null}
                  </div>
                  {g.fixtures.map((f) => (
                    <CompetitionMatchRow key={f.id} fixture={f} locale={locale} minute={f.minute} />
                  ))}
                </section>
              );
            })
          )}
        </section>
        {league ? (
          <div className="standings">
            <section aria-labelledby="home-standings-title">
              <h2 id="home-standings-title">{labels.liveStandings}</h2>
              <div className="stand-controls">
                <StagePicker
                  label={labels.chooseLeague}
                  current={String(league.id)}
                  options={standings.map((s) => ({
                    slug: String(s.id),
                    label: s.label,
                    icon: (
                      <TeamMark
                        className="mark"
                        src={s.logo}
                        name={s.label}
                        variant="competition"
                      />
                    ),
                  }))}
                  hrefFor={(slug) => standings.find((s) => String(s.id) === slug)?.href ?? '#'}
                  onSelect={(slug) => setLeagueChoice(Number(slug))}
                />
              </div>
              <StandingsTable
                key={`${league.id}-${league.season}`}
                standings={league.rows}
                fixtures={leagueFixtures}
                locale={locale}
                split="overall"
                caption={`${labels.liveStandings} · ${league.label}`}
                plain
              />
            </section>
            <HomePlayerStats
              competitionId={league.id}
              competitionName={league.label}
              season={league.season}
              locale={locale}
              labels={labels.playerStats}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
