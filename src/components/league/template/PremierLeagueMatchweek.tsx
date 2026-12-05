'use client';

import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState, type CSSProperties } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { PitchField, PitchGraphics, PitchShirt } from '@/components/match/centre/PitchGraphics';
import { IntentLink } from '@/components/shared/IntentLink';
import { TeamMark } from '@/components/shared/TeamMark';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import type { FixtureWithTeams } from '@/lib/db/queries';
import type {
  LeagueXIPeriods,
  MatchweekRatedPlayer,
  PremierLeagueMatchweek,
  PremierLeagueXIView,
} from '@/lib/db/queries/premier-league-matchweek';
import type { Locale } from '@/lib/i18n/config';
import { teamLabel } from '@/lib/i18n/localized-names';
import { kitCssVars } from '@/lib/match/kit-colours';
import { shortName, slotPosition } from '@/lib/match/match-centre';
import { PeriodSelect } from './CompetitionBits';

const POSITIONS = { G: 'goalkeeper', D: 'defender', M: 'midfielder', F: 'forward' } as const;
const DEFAULT_FORMATION = '4-3-3';
const SEASON_ROWS = [1, 4, 3, 3];
const RATING_FORMAT = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
type XIPeriod = number | 'season';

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

export function PremierLeagueXI({
  week,
  competitionId = PREMIER_LEAGUE_ID,
  fixtures,
  locale,
  seasonYear,
  periods,
}: {
  week: PremierLeagueMatchweek;
  competitionId?: number;
  fixtures: FixtureWithTeams[];
  locale: Locale;
  seasonYear: number;
  periods: LeagueXIPeriods;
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
    queryKey: ['league-xi', competitionId, seasonYear, locale, period],
    enabled: !isDefault,
    retry: false,
    queryFn: async ({ signal }): Promise<PremierLeagueXIView> => {
      const params = new URLSearchParams({
        competition: String(competitionId),
        season: String(seasonYear),
        period: String(period),
        locale,
      });
      const response = await fetch(`/api/v1/league/xi?${params}`, { signal });
      if (!response.ok) throw new Error('Unable to load league XI');
      return response.json();
    },
  });
  const view = isDefault ? week : query.data;
  const formation =
    !fullSeason && view?.eleven ? (view.eleven.formation ?? DEFAULT_FORMATION) : null;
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
                <bdi dir="ltr">{formation.replaceAll('-', '–')}</bdi>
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
  const dialogTitleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [player, setPlayer] = useState<MatchweekRatedPlayer | null>(null);
  const isSeason = period === 'season';
  const eleven = view.eleven;
  const rows =
    eleven && !isSeason
      ? [1, eleven.defenders.length, eleven.midfielders.length, eleven.forwards.length]
      : SEASON_ROWS;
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
            {player && (
              <TeamMark
                src={player.teamLogo}
                teamId={player.teamId}
                name={player.teamName}
                alt=""
                size={32}
              />
            )}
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
