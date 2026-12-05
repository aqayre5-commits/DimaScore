'use client';

import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState, type CSSProperties } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { PitchField, PitchGraphics, PitchShirt } from '@/components/match/centre/PitchGraphics';
import { IntentLink } from '@/components/shared/IntentLink';
import { ScorePair } from '@/components/shared/ScorePair';
import { TeamMark } from '@/components/shared/TeamMark';
import type { CupXIRoundKey } from '@/lib/competitions/competition-xi-rounds';
import type { FixtureWithTeams } from '@/lib/db/queries';
import type {
  CupXIOverview,
  LeagueXIOverview,
  MatchweekRatedPlayer,
  PremierLeagueXIView,
} from '@/lib/db/queries/premier-league-matchweek';
import type { Locale } from '@/lib/i18n/config';
import { localizeRound } from '@/lib/i18n/feed-labels';
import { teamLabel } from '@/lib/i18n/localized-names';
import { kitCssVars } from '@/lib/match/kit-colours';
import { shortName, slotPosition } from '@/lib/match/match-centre';
import { PeriodSelect } from './CompetitionBits';
import '../premier-league-matchweek.css';

const POSITIONS = { G: 'goalkeeper', D: 'defender', M: 'midfielder', F: 'forward' } as const;
const DEFAULT_FORMATION = '4-3-3';
const SEASON_ROWS = [1, 4, 3, 3];
const RATING_FORMAT = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
type XIPeriod = number | 'season' | CupXIRoundKey;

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
      <strong>
        {fixture.homeScore == null || fixture.awayScore == null ? (
          '—'
        ) : (
          <ScorePair
            home={format.number(fixture.homeScore)}
            away={format.number(fixture.awayScore)}
          />
        )}
      </strong>
      {club(fixture.awayTeam)}
    </span>
  );
}

export function CompetitionXI({
  league,
  cup,
  isCup = false,
  refreshCurrentCup = false,
  competitionId,
  fixtures,
  locale,
  seasonYear,
}: {
  league?: LeagueXIOverview | null;
  cup?: CupXIOverview | null;
  isCup?: boolean;
  refreshCurrentCup?: boolean;
  competitionId: number;
  fixtures: FixtureWithTeams[];
  locale: Locale;
  seasonYear: number;
}) {
  const t = useTranslations('premierLeagueMatchweek');
  const tMatch = useTranslations('matchDetail');
  const titleId = useId();
  const selectionId = useId();
  const initialPeriod = league?.week.roundNumber ?? cup?.selected ?? null;
  const [period, setPeriod] = useState<XIPeriod | null>(initialPeriod);
  const isDefault = period === initialPeriod;
  const defaultView = league?.week ?? cup?.view;
  const refreshDefault = isCup && refreshCurrentCup && isDefault;
  const fullSeason = period === 'season';
  const options: { value: XIPeriod; label: string; accessibleLabel?: string }[] = [];
  if (league?.periods.seasonComplete) options.push({ value: 'season', label: t('fullSeason') });
  for (const round of league?.periods.matchweeks ?? []) {
    options.push({
      value: round,
      label: t('shortMatchweekOption', { round }),
      accessibleLabel: t('matchweekOption', { round }),
    });
  }
  for (const round of cup?.rounds ?? []) {
    options.push({
      value: round.key,
      label:
        round.matchday == null
          ? localizeRound(round.label, locale)
          : t('matchdayOption', { round: round.matchday }),
    });
  }
  const label = options.find((option) => option.value === period)?.label ?? '';
  const query = useQuery<PremierLeagueXIView | null>({
    queryKey: ['competition-xi', competitionId, seasonYear, locale, period],
    enabled: period != null && (!isDefault || refreshDefault),
    refetchOnMount: refreshDefault ? 'always' : undefined,
    refetchInterval: ({ state }) => {
      const current = state.data ?? defaultView;
      return refreshDefault && current?.eleven && current.ratedMatches < current.totalMatches
        ? 60_000
        : false;
    },
    refetchIntervalInBackground: false,
    retry: false,
    queryFn: async ({ signal }): Promise<PremierLeagueXIView | null> => {
      const params = new URLSearchParams({
        competition: String(competitionId),
        season: String(seasonYear),
        period: String(period),
        locale,
      });
      const response = await fetch(`/api/v1/league/xi?${params}`, { signal });
      if (isCup && response.status === 404) return null;
      if (!response.ok) throw new Error('Unable to load league XI');
      return response.json();
    },
  });
  const view = isDefault
    ? refreshDefault
      ? (query.data ?? defaultView)
      : defaultView
    : query.data;
  const formation =
    !fullSeason && view?.eleven ? (view.eleven.formation ?? DEFAULT_FORMATION) : null;
  function selectPeriod(value: string) {
    const option = options.find((option) => String(option.value) === value);
    if (option) setPeriod(option.value);
  }

  return (
    <section className="pl-matchweek-xi" aria-labelledby={titleId} data-xi-period={period}>
      <div className="pl-head pl-matchweek-xi-head">
        <div className="pl-matchweek-xi-title">
          <h2 id={titleId}>
            {t(fullSeason ? 'seasonXI' : isCup ? 'teamOfTheRound' : 'teamOfTheWeek')}
          </h2>
          <div className="pl-matchweek-formation" aria-live="polite">
            {formation && (
              <>
                <span className="sr-only">{tMatch('formation')} </span>
                <bdi dir="ltr">{formation.replaceAll('-', '–')}</bdi>
              </>
            )}
          </div>
        </div>
        {options.length > 0 && (
          <>
            <span id={selectionId} className="sr-only">
              {t('selectXIPeriod')}
            </span>
            <PeriodSelect
              value={String(period)}
              onChange={selectPeriod}
              labelledBy={selectionId}
              display={label}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value} aria-label={option.accessibleLabel}>
                  {option.label}
                </option>
              ))}
            </PeriodSelect>
          </>
        )}
      </div>
      {isCup && view?.eleven && view.ratedMatches < view.totalMatches && (
        <p className="pl-matchweek-xi-status pl-matchweek-formation">
          {t('roundRatingsCoverage', { rated: view.ratedMatches, total: view.totalMatches })}
        </p>
      )}
      {view && period != null ? (
        <PremierLeagueXIPitch
          key={period}
          view={view}
          period={period}
          fixtures={fixtures}
          locale={locale}
        />
      ) : !isDefault && query.isPending ? (
        <PitchGraphics>
          <div className="lu-pitch pl-matchweek-pitch pl-matchweek-pitch-placeholder">
            <div aria-busy="true">
              <PitchField />
            </div>
            <p role="status" className="pl-matchweek-pitch-message">
              {t('xiLoading')}
            </p>
          </div>
        </PitchGraphics>
      ) : (
        <p role="status" className="pl-empty pl-matchweek-xi-status">
          {t(
            query.isError
              ? 'xiLoadError'
              : period == null
                ? 'editionRatingsUnavailable'
                : 'roundXIUnavailable',
          )}
        </p>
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
