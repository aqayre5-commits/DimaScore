'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { editionYearLabel } from '@/lib/competitions/group-stage';
import { MatchLink } from '@/components/shared/MatchLink';
import { TeamMark } from '@/components/shared/TeamMark';
import { useLiveFixtures } from '@/hooks/useLiveFixtures';
import { useMounted } from '@/hooks/useMounted';
import { useRenderNow } from '@/hooks/useRenderNow';
import type { CountryDirectoryFixture, CountryDirectoryTeam } from '@/lib/directory/country';
import { countryFixturePhase, updatedCountryFixture } from '@/lib/directory/country-live';
import type { Locale } from '@/lib/i18n/config';
import { localizeRound } from '@/lib/i18n/feed-labels';
import { flagImageSrc } from '@/lib/logos/flag-src';
import { previewFromFixtureRow } from '@/lib/match-header-preview';
import { formatLiveMinute, presentMatchStatus, SCORED_STATUSES_ARRAY } from '@/lib/match-status';
import { matchHref } from '@/lib/seo/match-slug';
import {
  countryDirectoryHref,
  countryDirectorySelection,
  type CountryDirectorySelection,
  type CountryDirectoryStatus,
} from '@/lib/seo/country-directory-url';
import { getTeamDisplayName } from '@/lib/utils/team-name';
import './country-matches.css';

const TEXT = {
  en: {
    matches: 'Matches',
    upcoming: 'Upcoming',
    results: 'Results',
    live: 'Live',
    squads: 'All squads',
    dates: 'All dates',
    squadLabel: 'National squad',
    dateLabel: 'Match date',
    noUpcoming: 'No upcoming fixtures for this selection.',
    noResults: 'No results are available for this selection.',
    noLive: 'No national-team matches are reported live for this selection.',
    fullTime: 'FT',
    more: 'Show more matches',
    apply: 'Apply filters',
  },
  fr: {
    matches: 'Matchs',
    upcoming: 'À venir',
    results: 'Résultats',
    live: 'En direct',
    squads: 'Toutes les sélections',
    dates: 'Toutes les dates',
    squadLabel: 'Sélection nationale',
    dateLabel: 'Date du match',
    noUpcoming: 'Aucun match à venir pour cette sélection.',
    noResults: 'Aucun résultat disponible pour cette sélection.',
    noLive: 'Aucun match en direct signalé pour cette sélection.',
    fullTime: 'TER',
    more: 'Afficher plus de matchs',
    apply: 'Appliquer les filtres',
  },
  ar: {
    matches: 'المباريات',
    upcoming: 'القادمة',
    results: 'النتائج',
    live: 'مباشر',
    squads: 'كل المنتخبات',
    dates: 'كل التواريخ',
    squadLabel: 'المنتخب',
    dateLabel: 'تاريخ المباراة',
    noUpcoming: 'لا توجد مباريات قادمة لهذا الاختيار.',
    noResults: 'لا توجد نتائج متاحة لهذا الاختيار.',
    noLive: 'لا توجد مباريات منتخبات مباشرة مُبلّغ عنها لهذا الاختيار.',
    fullTime: 'نهاية',
    more: 'عرض المزيد من المباريات',
    apply: 'تطبيق الفلاتر',
  },
} as const;

const BCP = { en: 'en-GB', fr: 'fr-FR', ar: 'ar-MA' } satisfies Record<Locale, string>;
const STATUS: CountryDirectoryStatus[] = ['upcoming', 'results', 'live'];
const PAGE_SIZE = 18;
const SCORED = new Set<string>(SCORED_STATUSES_ARRAY);

function formatDay(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(BCP[locale], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${value}T12:00:00Z`));
}

function Chevron() {
  return (
    <svg className="country-match-chevron" viewBox="0 0 20 20" aria-hidden="true">
      <path d="m7 4 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

export function CountryCompetitionLine({
  fixture,
  locale,
  squadLabel,
}: {
  fixture: CountryDirectoryFixture;
  locale: Locale;
  squadLabel?: string;
}) {
  const round = fixture.round ? localizeRound(fixture.round, locale) : null;
  const edition = editionYearLabel(fixture.competitionId, fixture.seasonYear);

  return (
    <div className="country-comp-line">
      {fixture.competitionHref ? (
        <Link href={fixture.competitionHref} prefetch={false}>
          {fixture.competitionLabel}
        </Link>
      ) : (
        <strong>{fixture.competitionLabel}</strong>
      )}
      <bdi>{Number(edition).toLocaleString(BCP[locale], { useGrouping: false })}</bdi>
      {round && <span>{round}</span>}
      {squadLabel && <bdi className="country-match-squad">{squadLabel}</bdi>}
    </div>
  );
}

export function CountryDirectoryMatchCard({
  fixture,
  locale,
}: {
  fixture: CountryDirectoryFixture;
  locale: Locale;
}) {
  const text = TEXT[locale];
  const t = useTranslations('matchDetail');
  const score = { home: fixture.homeScore, away: fixture.awayScore };
  const statusCode = fixture.statusCode.toUpperCase();
  const display = presentMatchStatus(statusCode, score);
  const knownScore = score.home != null && score.away != null;
  const showShootout =
    knownScore &&
    statusCode === 'PEN' &&
    fixture.homeScorePen != null &&
    fixture.awayScorePen != null;
  const kickoff =
    statusCode === 'NS' && display.kind === 'scheduled' && !fixture.awaitingUpdate
      ? fixture.localKickoff
      : null;
  let status = kickoff ?? t('tbd');
  if (fixture.awaitingUpdate || (!knownScore && SCORED.has(statusCode))) {
    status = t('awaitingUpdate');
  } else if (display.kind === 'live') {
    status =
      statusCode === 'HT' || statusCode === 'BT'
        ? t('halfTime')
        : statusCode === 'P'
          ? t('penalties')
          : (formatLiveMinute(fixture.minute, fixture.extraMinute, BCP[locale]) ?? t('live'));
  } else if (display.kind === 'status') {
    status = display.labelKey === 'fullTime' ? text.fullTime : t(display.labelKey);
  }

  const teams = [
    { key: 'home', team: fixture.homeTeam, goals: score.home, pens: fixture.homeScorePen },
    { key: 'away', team: fixture.awayTeam, goals: score.away, pens: fixture.awayScorePen },
  ].map((side) => ({
    ...side,
    label: getTeamDisplayName(side.team, locale),
    mark:
      side.team?.countryCode === 'MA' && side.team.isNational
        ? '/flags/ma.svg'
        : flagImageSrc(side.team ?? {}),
  }));
  const accessibleStatus = display.kind === 'status' ? t(display.labelKey) : status;
  const accessibleScore = teams
    .map(({ label, goals, pens }) =>
      [label, knownScore ? goals : null, showShootout ? `(${pens})` : null]
        .filter((part) => part != null)
        .join(' '),
    )
    .join(' · ');

  return (
    <MatchLink
      href={matchHref(locale, {
        id: fixture.id,
        homeSlug: fixture.homeTeam?.slug,
        awaySlug: fixture.awayTeam?.slug,
      })}
      matchId={String(fixture.id)}
      preview={previewFromFixtureRow({
        ...fixture,
        competition: { name: fixture.competition.name, slug: fixture.competition.slug },
      })}
      className="country-match-card"
      ariaLabel={`${accessibleStatus} · ${accessibleScore}`}
    >
      <span
        className={`country-kick${display.kind === 'live' && !fixture.awaitingUpdate ? ' is-live' : ''}`}
      >
        {kickoff ? (
          <time dateTime={fixture.kickoffAt.toISOString()}>
            <bdi>{kickoff}</bdi>
          </time>
        ) : (
          <bdi>{status}</bdi>
        )}
      </span>
      <span className="country-game-teams">
        {teams.map(({ key, label, goals, pens, mark }) => (
          <span className="country-game-team" key={key}>
            <TeamMark
              className="country-team-mark"
              size={21}
              src={mark}
              status={mark ? 'ok' : 'missing'}
              isNational={false}
              name={label}
            />
            <bdi className="country-match-team-name">{label}</bdi>
            {knownScore && (
              <bdi className="country-score">
                {goals?.toLocaleString(BCP[locale])}
                {showShootout && <small> ({pens?.toLocaleString(BCP[locale])})</small>}
              </bdi>
            )}
          </span>
        ))}
      </span>
      <Chevron />
    </MatchLink>
  );
}

type CalendarGroup = { fixture: CountryDirectoryFixture; matches: CountryDirectoryFixture[] };

function groupDates(fixtures: CountryDirectoryFixture[]) {
  const dates = new Map<string, Map<string, CalendarGroup>>();
  for (const fixture of fixtures) {
    const day = fixture.localDay;
    const groups = dates.get(day) ?? new Map<string, CalendarGroup>();
    const key = `${fixture.competitionId}:${fixture.seasonYear}:${fixture.round ?? ''}`;
    const group = groups.get(key) ?? { fixture, matches: [] };
    group.matches.push(fixture);
    groups.set(key, group);
    dates.set(day, groups);
  }
  return dates;
}

function statusOrder(
  a: CountryDirectoryFixture,
  b: CountryDirectoryFixture,
  status: CountryDirectoryStatus,
) {
  const chronological = a.kickoffAt.getTime() - b.kickoffAt.getTime();
  return (status === 'results' ? -chronological : chronological) || a.id - b.id;
}

function selectionFromSearch(query: Pick<URLSearchParams, 'getAll'>): CountryDirectorySelection {
  function single(key: 'tab' | 'squad' | 'day') {
    const values = query.getAll(key);
    return values.length === 1 ? values[0] : undefined;
  }
  return countryDirectorySelection({ tab: single('tab'), squad: single('squad'), day: single('day') });
}

export function CountryMatches({
  locale,
  fixtures,
  squads,
  initialSelection,
  now: serverNow,
  basePath,
  timeZoneLabel,
}: {
  locale: Locale;
  fixtures: CountryDirectoryFixture[];
  squads: CountryDirectoryTeam[];
  initialSelection: CountryDirectorySelection;
  now: number;
  basePath: string;
  timeZoneLabel: string;
}) {
  const text = TEXT[locale];
  const query = useSearchParams();
  const router = useRouter();
  const { status, squad: requestedSquad, day } = query ? selectionFromSearch(query) : initialSelection;
  const squad = squads.some((team) => team.id === requestedSquad) ? requestedSquad : undefined;
  const selection = { status, squad, day };
  const nowMs = useRenderNow(serverNow);
  const patches = useLiveFixtures();
  const mounted = useMounted();
  const available = useMemo(() => {
    const rows = mounted
      ? fixtures.map((fixture) => updatedCountryFixture(fixture, patches.get(fixture.id)))
      : fixtures;
    return rows
      .filter(
        (fixture) =>
          (squad == null || fixture.squadIds.includes(squad)) &&
          countryFixturePhase(fixture, nowMs) === status,
      )
      .sort((a, b) => statusOrder(a, b, status));
  }, [fixtures, mounted, patches, nowMs, squad, status]);
  const dates = [...new Set(available.map((fixture) => fixture.localDay))];
  if (day && !dates.includes(day)) dates.push(day);
  const visible = day ? available.filter((fixture) => fixture.localDay === day) : available;
  const href = countryDirectoryHref(basePath, 'matches', selection);
  const [pages, setPages] = useState({ href, count: 1 });
  const limit = (pages.href === href ? pages.count : 1) * PAGE_SIZE;
  const byDate = groupDates(visible.slice(0, limit));
  const teams = new Map(squads.map((team) => [team.id, team.name]));

  function navigate(update: (current: CountryDirectorySelection) => CountryDirectorySelection) {
    // Native history commits the URL before React paints the corresponding controls.
    const current = selectionFromSearch(new URLSearchParams(window.location.search));
    const next = update(current);
    const nextHref = countryDirectoryHref(basePath, 'matches', next);
    if (nextHref === window.location.pathname + window.location.search) return;
    if (next.day !== current.day) {
      router.push(nextHref, { scroll: false });
    } else {
      window.history.pushState(null, '', nextHref);
    }
  }

  function squadLabel(group: CalendarGroup) {
    const ids = new Set(group.matches.flatMap((fixture) => fixture.squadIds));
    const id = ids.values().next().value;
    return ids.size === 1 && id != null ? teams.get(id) : undefined;
  }

  return (
    <section className="country-calendar" aria-labelledby="country-matches-title">
      <h2 id="country-matches-title">{text.matches}</h2>
      <p className="country-calendar-local">{timeZoneLabel}</p>

      <form className="country-calendar-filters" action={basePath} method="get">
        <input type="hidden" name="view" value="matches" />
        {status !== 'upcoming' && <input type="hidden" name="tab" value={status} />}
        <div className="country-status" role="group" aria-label={text.matches}>
          {STATUS.map((phase) => (
            <Link
              key={phase}
              href={countryDirectoryHref(
                basePath,
                'matches',
                phase === status ? selection : { status: phase, squad },
              )}
              prefetch={false}
              scroll={false}
              aria-current={phase === status ? 'true' : undefined}
              onNavigate={(event) => {
                event.preventDefault();
                navigate((current) =>
                  current.status === phase ? current : { ...current, status: phase, day: undefined },
                );
              }}
            >
              {text[phase]}
            </Link>
          ))}
        </div>
        <select
          className="country-select"
          id="country-squad-filter"
          name="squad"
          aria-label={text.squadLabel}
          value={squad ?? ''}
          onChange={(event) =>
            navigate((current) => ({
              ...current,
              day: undefined,
              squad: event.currentTarget.value ? Number(event.currentTarget.value) : undefined,
            }))
          }
        >
          <option value="">{text.squads}</option>
          {squads.map((team) => (
            <option value={team.id} key={team.id}>
              {team.name}
            </option>
          ))}
        </select>
        <select
          className="country-select"
          id="country-date-filter"
          name="day"
          aria-label={text.dateLabel}
          value={day ?? ''}
          onChange={(event) =>
            navigate((current) => ({ ...current, day: event.currentTarget.value || undefined }))
          }
        >
          <option value="">{text.dates}</option>
          {dates.map((value) => (
            <option value={value} key={value}>
              {formatDay(value, locale)}
            </option>
          ))}
        </select>
        <noscript>
          <button type="submit">{text.apply}</button>
        </noscript>
      </form>

      {byDate.size ? (
        [...byDate].map(([value, groups]) => (
          <section className="country-calendar-day" key={value}>
            <h3>
              <time dateTime={value}>{formatDay(value, locale)}</time>
            </h3>
            {[...groups].map(([key, group]) => (
              <div className="country-calendar-group" key={key}>
                <CountryCompetitionLine
                  fixture={group.fixture}
                  locale={locale}
                  squadLabel={squadLabel(group)}
                />
                {group.matches.map((fixture) => (
                  <CountryDirectoryMatchCard key={fixture.id} fixture={fixture} locale={locale} />
                ))}
              </div>
            ))}
          </section>
        ))
      ) : (
        <div className="country-calendar-empty">
          <p>
            {status === 'results'
              ? text.noResults
              : status === 'live'
                ? text.noLive
                : text.noUpcoming}
          </p>
          {status !== 'results' && (
            <Link
              href={countryDirectoryHref(basePath, 'matches', { status: 'results', squad })}
              prefetch={false}
              scroll={false}
            >
              {text.results} <Chevron />
            </Link>
          )}
        </div>
      )}
      {visible.length > limit && (
        <button
          className="country-more-matches"
          type="button"
          onClick={() => setPages({ href, count: limit / PAGE_SIZE + 1 })}
        >
          {text.more}
        </button>
      )}
    </section>
  );
}
