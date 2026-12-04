'use client';

import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState, type CSSProperties } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { PitchField, PitchGraphics, PitchShirt } from '@/components/match/centre/PitchGraphics';
import { IntentLink } from '@/components/shared/IntentLink';
import { TeamMark } from '@/components/shared/TeamMark';
import type { FixtureWithTeams } from '@/lib/db/queries';
import type {
  MatchweekLeader,
  MatchweekRatedPlayer,
  PremierLeagueMatchweek,
  PremierLeagueXIView,
} from '@/lib/db/queries/premier-league-matchweek';
import type { Locale } from '@/lib/i18n/config';
import { teamLabel } from '@/lib/i18n/localized-names';
import { kitCssVars } from '@/lib/match/kit-colours';
import { shortName, slotPosition } from '@/lib/match/match-centre';
import { matchHref } from '@/lib/seo/match-slug';
import { PeriodSelect } from './CompetitionBits';

const POSITIONS = { G: 'goalkeeper', D: 'defender', M: 'midfielder', F: 'forward' } as const;
const FORMATION = [1, 4, 3, 3];
const FORMATION_LABEL = FORMATION.slice(1).join('–');
const RATING_FORMAT = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const METRICS = ['goals', 'assists', 'redCards'] as const;
type Metric = (typeof METRICS)[number];
type XIPeriod = number | 'season';

type MatchweekCrestSource = Pick<MatchweekLeader, 'teamId' | 'teamName' | 'teamLogo'>;

function ClubMark({
  player,
  decorative = false,
  size = 22,
}: {
  player: MatchweekCrestSource;
  decorative?: boolean;
  size?: number;
}) {
  return (
    <TeamMark
      src={player.teamLogo}
      teamId={player.teamId}
      name={player.teamName}
      alt={decorative ? '' : player.teamName}
      size={size}
    />
  );
}

function FixtureResult({ fixture, locale }: { fixture: FixtureWithTeams; locale: Locale }) {
  const format = useFormatter();
  const club = (team: FixtureWithTeams['homeTeam']) => {
    const name = teamLabel(team, locale, '—');
    return (
      <span className="pl-matchweek-result-team">
        {team && <TeamMark src={team.logoUrl} teamId={team.id} name={name} size={18} />}
        <bdi>{name}</bdi>
      </span>
    );
  };
  return (
    <span className="pl-matchweek-result">
      {club(fixture.homeTeam)}
      <bdi dir="ltr">
        <strong>
          {fixture.homeScore == null || fixture.awayScore == null
            ? '—'
            : `${format.number(fixture.homeScore)}–${format.number(fixture.awayScore)}`}
        </strong>
      </bdi>
      {club(fixture.awayTeam)}
    </span>
  );
}

export function PremierLeagueRecap({
  week,
  locale,
}: {
  week: PremierLeagueMatchweek;
  locale: Locale;
}) {
  const t = useTranslations('premierLeagueMatchweek');
  const tLineups = useTranslations('matchCentre.lineups');
  const format = useFormatter();
  const titleId = useId();
  const detailId = useId();
  const [metric, setMetric] = useState<Metric>('goals');
  const totals = {
    goals: week.totalGoals,
    assists: week.totalAssists,
    redCards: week.totalDismissals,
  };
  const leaders = metric === 'goals' ? week.topScorers : week.topAssisters;
  const highlight = week.highestScoringMatch;

  return (
    <section className="pl-matchweek-recap" aria-labelledby={titleId}>
      <div className="pl-head">
        <h2 id={titleId}>{t('recap', { round: week.roundNumber })}</h2>
        <span className="pl-matchweek-meta">
          {t('played', { played: week.completedMatches, total: week.totalMatches })}
        </span>
      </div>
      <div className="pl-matchweek-card">
        <div className="pl-matchweek-metrics" role="group" aria-label={t('events')}>
          {METRICS.map((key) => (
            <button
              key={key}
              type="button"
              aria-controls={detailId}
              aria-pressed={key === metric}
              data-recap-metric={key}
              onClick={() => setMetric(key)}
            >
              <strong>{totals[key] == null ? '—' : format.number(totals[key])}</strong>
              <span>{t(key)}</span>
            </button>
          ))}
        </div>
        <div id={detailId} aria-live="polite">
          {metric === 'redCards' && week.dismissals.length > 0 ? (
            <ul className="pl-matchweek-list" aria-label={t('redCards')}>
              {week.dismissals.map((event, index) => (
                <li key={`${event.fixtureId}-${event.playerId}-${event.minute}-${index}`}>
                  <IntentLink className="pl-matchweek-event" href={event.fixtureHref}>
                    <ClubMark player={event} />
                    <span>
                      <bdi>{event.playerName || tLineups('unknownPlayer')}</bdi>
                      <small>{t(event.kind)}</small>
                    </span>
                    <bdi dir="ltr" className="pl-matchweek-minute">
                      {event.minute == null
                        ? '—'
                        : `${format.number(event.minute)}${event.extraMinute ? `+${format.number(event.extraMinute)}` : ''}′`}
                    </bdi>
                  </IntentLink>
                </li>
              ))}
            </ul>
          ) : metric !== 'redCards' && leaders.length > 0 ? (
            <ul
              className="pl-matchweek-list"
              aria-label={t(metric === 'goals' ? 'scoringLeaders' : 'assistLeaders')}
            >
              {leaders.map((player) => (
                <li
                  className="pl-matchweek-event"
                  key={`${player.playerId}-${player.playerName}-${player.teamId}`}
                >
                  <ClubMark player={player} />
                  <bdi>{player.playerName}</bdi>
                  <strong>{format.number(player.total)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pl-matchweek-coverage">
              {t(totals[metric] === 0 ? 'noEvents' : 'eventDetailsUnavailable')}
            </p>
          )}
          {week.eventsMatches > 0 && week.eventsMatches < week.completedMatches && (
            <p className="pl-matchweek-coverage">
              {t('eventsCoverage', { covered: week.eventsMatches, total: week.completedMatches })}
            </p>
          )}
        </div>
        {highlight && (
          <IntentLink
            className="pl-matchweek-highlight"
            href={matchHref(locale, {
              id: highlight.id,
              homeSlug: highlight.homeTeam?.slug,
              awaySlug: highlight.awayTeam?.slug,
            })}
          >
            <span className="pl-matchweek-meta">{t('highestScoringMatch')}</span>
            <FixtureResult fixture={highlight} locale={locale} />
          </IntentLink>
        )}
      </div>
    </section>
  );
}

export function PremierLeagueXI({
  week,
  fixtures,
  locale,
  seasonYear,
  periods,
}: {
  week: PremierLeagueMatchweek;
  fixtures: FixtureWithTeams[];
  locale: Locale;
  seasonYear: number;
  periods: { matchweeks: number[]; seasonComplete: boolean };
}) {
  const t = useTranslations('premierLeagueMatchweek');
  const tMatch = useTranslations('matchDetail');
  const titleId = useId();
  const selectionId = useId();
  const [period, setPeriod] = useState<XIPeriod>(week.roundNumber);
  const isDefault = period === week.roundNumber;
  const fullSeason = period === 'season';
  const matchweeks = [...new Set([week.roundNumber, ...periods.matchweeks])].sort((a, b) => b - a);
  const query = useQuery({
    queryKey: ['premier-league-xi', seasonYear, locale, period],
    enabled: !isDefault,
    retry: false,
    queryFn: async ({ signal }): Promise<PremierLeagueXIView> => {
      const params = new URLSearchParams({
        season: String(seasonYear),
        period: String(period),
        locale,
      });
      const response = await fetch(`/api/v1/premier-league/xi?${params}`, { signal });
      if (!response.ok) throw new Error('Unable to load Premier League XI');
      return response.json();
    },
  });
  const view = isDefault ? week : query.data;
  const formation =
    !fullSeason && view?.eleven
      ? (view.eleven.formation?.replaceAll('-', '–') ?? FORMATION_LABEL)
      : null;
  const label = fullSeason ? t('fullSeason') : t('shortMatchweekOption', { round: period });

  function selectPeriod(value: string) {
    if (value === 'season' && periods.seasonComplete) {
      setPeriod('season');
    } else {
      const round = Number(value);
      if (matchweeks.includes(round)) setPeriod(round);
    }
  }

  return (
    <section className="pl-matchweek-xi" aria-labelledby={titleId} data-xi-period={period}>
      <div className="pl-head pl-matchweek-xi-head">
        <div className="pl-matchweek-xi-title">
          <h2 id={titleId}>{t(fullSeason ? 'seasonXI' : 'teamOfTheWeek')}</h2>
          <div className="pl-matchweek-formation" aria-live="polite">
            {formation && (
              <>
                <span className="sr-only">{tMatch('formation')} </span>
                <bdi dir="ltr">{formation}</bdi>
              </>
            )}
          </div>
        </div>
        <span id={selectionId} className="sr-only">
          {t('selectXIPeriod')}
        </span>
        <PeriodSelect
          value={String(period)}
          onChange={selectPeriod}
          labelledBy={selectionId}
          display={label}
        >
          {periods.seasonComplete && <option value="season">{t('fullSeason')}</option>}
          {matchweeks.map((round) => (
            <option key={round} value={round} aria-label={t('matchweekOption', { round })}>
              {t('shortMatchweekOption', { round })}
            </option>
          ))}
        </PeriodSelect>
      </div>
      {view ? (
        <PremierLeagueXIPitch
          key={period}
          view={view}
          period={period}
          fixtures={fixtures}
          locale={locale}
        />
      ) : (
        <PitchGraphics>
          <div className="lu-pitch pl-matchweek-pitch pl-matchweek-pitch-placeholder">
            <div aria-busy={!query.isError}>
              <PitchField />
            </div>
            <p role="status" className="pl-matchweek-pitch-message">
              {t(query.isError ? 'xiLoadError' : 'xiLoading')}
            </p>
          </div>
        </PitchGraphics>
      )}
    </section>
  );
}

function PremierLeagueXIPitch({
  view,
  period,
  fixtures,
  locale,
}: {
  view: PremierLeagueXIView;
  period: XIPeriod;
  fixtures: FixtureWithTeams[];
  locale: Locale;
}) {
  const t = useTranslations('premierLeagueMatchweek');
  const tLineups = useTranslations('matchCentre.lineups');
  const tLeague = useTranslations('leaguePage');
  const format = useFormatter();
  const ratingsId = useId();
  const dialogTitleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [player, setPlayer] = useState<MatchweekRatedPlayer | null>(null);
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const isSeason = period === 'season';
  const hasRatings =
    !isSeason && Object.values(view.ratingLeaders).some((leaders) => leaders.length > 0);
  const eleven = view.eleven;
  const rows =
    eleven && !isSeason
      ? [1, eleven.defenders.length, eleven.midfielders.length, eleven.forwards.length]
      : FORMATION;
  const players = eleven
    ? [eleven.goalkeeper, ...eleven.defenders, ...eleven.midfielders, ...eleven.forwards]
    : [];
  const fixture = !isSeason && player && fixtures.find((match) => match.id === player.fixtureId);

  return (
    <>
      {eleven ? (
        <PitchGraphics>
          <div className="lu-pitch pl-matchweek-pitch" dir="ltr">
            <PitchField />
            {players.map((candidate, index) => {
              const { x, y, cell } = slotPosition(rows, index);
              const rating = format.number(candidate.rating, RATING_FORMAT);
              return (
                <button
                  key={candidate.playerId}
                  type="button"
                  className="lu-player"
                  data-xi-player={candidate.playerId}
                  style={
                    {
                      '--x': `${x}%`,
                      '--y': `${y}%`,
                      '--cell': `${cell}%`,
                      ...(candidate.kit ? kitCssVars(candidate.kit) : {}),
                    } as CSSProperties
                  }
                  aria-label={t('playerRating', {
                    name: candidate.playerName,
                    club: candidate.teamName,
                    rating,
                  })}
                  aria-haspopup="dialog"
                  onClick={() => {
                    setPlayer(candidate);
                    dialog.current?.showModal();
                  }}
                >
                  <span className="lu-kit-wrap" aria-hidden="true">
                    <PitchShirt
                      number={
                        candidate.shirtNumber == null ? null : format.number(candidate.shirtNumber)
                      }
                    />
                    <span className="pl-matchweek-rating">{rating}</span>
                  </span>
                  <span className="lu-name" dir="auto" aria-hidden="true">
                    {shortName(candidate.playerName)}
                  </span>
                </button>
              );
            })}
          </div>
        </PitchGraphics>
      ) : (
        <p className="pl-empty pl-matchweek-xi-status">
          {t(isSeason ? 'seasonXIUnavailable' : 'elevenUnavailable')}
        </p>
      )}
      {(!isSeason || eleven) && (
        <div className="pl-matchweek-footer">
          <span className="pl-matchweek-meta">
            {t('rated', { rated: view.ratedMatches, total: view.totalMatches })}
            {isSeason && eleven && (
              <>
                {' '}
                · <bdi dir="ltr">{FORMATION_LABEL}</bdi>
              </>
            )}
          </span>
          {hasRatings && (
            <button
              type="button"
              className="link"
              aria-controls={ratingsId}
              aria-expanded={ratingsOpen}
              onClick={() => setRatingsOpen((open) => !open)}
            >
              {t('allRatings')}
            </button>
          )}
        </div>
      )}
      {hasRatings && typeof period === 'number' && (
        <div id={ratingsId} hidden={!ratingsOpen}>
          {ratingsOpen && <PremierLeagueRatings view={view} round={period} locale={locale} />}
        </div>
      )}
      <dialog
        className="lu-dialog pl-matchweek-dialog"
        ref={dialog}
        aria-labelledby={dialogTitleId}
        onClose={() => setPlayer(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="lu-modal-top">
          <div className="pl-matchweek-player-heading">
            {player && <ClubMark player={player} decorative size={32} />}
            <div>
              <h2 id={dialogTitleId}>
                <bdi>{player?.playerName}</bdi>
              </h2>
              {player && (
                <p>
                  <bdi>{player.teamName}</bdi> · {t(POSITIONS[player.position])} ·{' '}
                  {t('minutes', { n: player.minutesPlayed })}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            className="lu-close"
            aria-label={tLineups('close')}
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        {player && (
          <div className="pl-matchweek-dialog-result">
            <strong>
              <bdi dir="ltr">
                {format.number(player.rating, RATING_FORMAT)} / {format.number(10)}
              </bdi>
            </strong>
            {isSeason ? (
              <span className="pl-matchweek-meta">{t('seasonRating')}</span>
            ) : (
              <IntentLink href={player.fixtureHref}>
                {fixture ? (
                  <FixtureResult fixture={fixture} locale={locale} />
                ) : (
                  tLeague('viewMatch')
                )}
              </IntentLink>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}

function PremierLeagueRatings({
  view,
  round,
  locale,
}: {
  view: PremierLeagueXIView;
  round: number;
  locale: Locale;
}) {
  const t = useTranslations('premierLeagueMatchweek');
  const tLeague = useTranslations('leaguePage');
  const format = useFormatter();
  const headingId = useId();
  return (
    <section className="pl-matchweek-ratings" aria-labelledby={headingId}>
      <div className="pl-head">
        <h2 id={headingId}>{t('ratings', { round })}</h2>
        <span className="pl-matchweek-meta">
          {t('rated', { rated: view.ratedMatches, total: view.totalMatches })}
        </span>
      </div>
      <table className="pl-ranking" aria-labelledby={headingId}>
        <colgroup>
          <col className="pl-matchweek-position-col" />
          <col />
          <col className="stand-num" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{t('position')}</th>
            <th scope="col">{tLeague('colPlayer')}</th>
            <th scope="col" className="stand-num">
              {t('rating')}
            </th>
          </tr>
        </thead>
        <tbody>
          {(Object.keys(POSITIONS) as (keyof typeof POSITIONS)[]).map((position) => {
            const leaders = view.ratingLeaders[position];
            return (
              <tr key={position}>
                <th scope="row">{t(POSITIONS[position])}</th>
                <td>
                  {leaders.length
                    ? leaders.map((candidate) => (
                        <IntentLink
                          key={candidate.playerId}
                          href={`/${locale}/joueur/${candidate.playerSlug}`}
                          className="pl-matchweek-leader"
                        >
                          <ClubMark player={candidate} />
                          <span>
                            <bdi>{candidate.playerName}</bdi>
                            <small>
                              <bdi>{candidate.teamName}</bdi> ·{' '}
                              {t('minutes', { n: candidate.minutesPlayed })}
                            </small>
                          </span>
                        </IntentLink>
                      ))
                    : '—'}
                </td>
                <td className="stand-num">
                  {leaders.length ? format.number(leaders[0].rating, RATING_FORMAT) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
