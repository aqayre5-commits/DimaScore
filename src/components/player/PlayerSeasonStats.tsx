'use client';

import { useId, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PeriodSelect } from '@/components/league/template/CompetitionBits';
import { TeamMark } from '@/components/shared/TeamMark';
import type { PlayerSeasonStat } from '@/lib/db/queries/player';
import type { Locale } from '@/lib/i18n/config';
import {
  orderedPlayerStats,
  playerStatEdition,
  playerStatCompetition,
  playerStatKey,
  playerStatTeam,
} from './player-stat-labels';

interface PlayerSeasonStatsProps {
  stats: PlayerSeasonStat[];
  locale: Locale;
  currentTeamId?: number;
  goalkeeper: boolean;
}

type Scope = 'club' | 'national';

function statScope(stat: PlayerSeasonStat): Scope {
  return stat.teamIsNational ? 'national' : 'club';
}

function editionOption(stat: PlayerSeasonStat, locale: Locale) {
  return [
    playerStatCompetition(stat, locale),
    playerStatEdition(stat),
    playerStatTeam(stat, locale),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function PlayerStatSummary({
  stat,
  locale,
  goalkeeper,
  compact = false,
}: {
  stat: PlayerSeasonStat;
  locale: Locale;
  goalkeeper: boolean;
  compact?: boolean;
}) {
  const t = useTranslations('playerPage');
  const metrics = stat.metrics;
  const team = playerStatTeam(stat, locale);
  const competition = playerStatCompetition(stat, locale);
  const edition = playerStatEdition(stat);
  const headline = [
    { label: t('appearances'), value: metrics.appearances },
    ...(goalkeeper
      ? [
          { label: t('saves'), value: metrics.saves },
          { label: t('conceded'), value: metrics.conceded },
        ]
      : [
          { label: t('goals'), value: metrics.goals },
          { label: t('assists'), value: metrics.assists },
        ]),
  ];
  const hasHeadline = headline.some(({ value }) => value != null);
  const details = [
    { label: t('minutes'), value: metrics.minutes },
    { label: t('rating'), value: metrics.rating?.toFixed(1) },
    { label: t('passes'), value: metrics.passesTotal },
    { label: t('yellowCards'), value: metrics.yellowCards },
    { label: t('redCards'), value: metrics.redCards },
  ].filter(({ value }) => value != null);
  const primary = hasHeadline ? headline : compact ? details.slice(0, 3) : [];

  return (
    <div className="player-data-card player-stat-summary">
      <div className="player-stat-identity">
        {team && (
          <TeamMark
            teamId={stat.teamId}
            src={stat.teamLogoUrl}
            countryCode={stat.teamCountryCode}
            isNational={stat.teamIsNational}
            name={team}
            size={32}
            className="player-affiliation-mark"
          />
        )}
        <div>
          {team && (
            <strong>
              <bdi>{team}</bdi>
            </strong>
          )}
          <div className="player-muted">
            {competition && (
              <>
                <bdi>{competition}</bdi> ·{' '}
              </>
            )}
            <bdi>{edition}</bdi>
          </div>
        </div>
      </div>
      {primary.length > 0 && (
        <dl className="player-stat-metrics">
          {primary.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value != null ? (
                  <bdi>{value}</bdi>
                ) : (
                  <>
                    <span aria-hidden="true">—</span>
                    <span className="sr-only">{t('notReported')}</span>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!compact && details.length > 0 && (
        <dl className="player-info-list">
          {details.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <bdi>{value}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!hasHeadline && details.length === 0 && <p className="player-empty">{t('noSeasonData')}</p>}
    </div>
  );
}

export function PlayerSeasonStats({
  stats,
  locale,
  goalkeeper,
  currentTeamId,
}: PlayerSeasonStatsProps) {
  const t = useTranslations('playerPage');
  const tNavigation = useTranslations('topbar');
  const scopeLabel = useId();
  const editionLabel = useId();
  const ordered = useMemo(() => orderedPlayerStats(stats, currentTeamId), [stats, currentTeamId]);
  const scopes = [...new Set(ordered.map(statScope))];
  const [storedScope, setScope] = useState<Scope>(() =>
    scopes.includes('club') ? 'club' : 'national',
  );
  const [selectedKey, setSelection] = useState('');
  const scope = scopes.includes(storedScope) ? storedScope : (scopes[0] ?? storedScope);
  const editions = ordered.filter((record) => statScope(record) === scope);
  const current = editions.find((record) => playerStatKey(record) === selectedKey) ?? editions[0];
  const scopeText = { club: t('club'), national: tNavigation('nationalTeams') };

  if (!current) return <p className="player-empty">{t('noSeasonData')}</p>;

  return (
    <section className="player-section">
      <div className="player-stat-controls">
        {scopes.length > 1 && (
          <>
            <span className="sr-only" id={scopeLabel}>
              {t('teamCol')}
            </span>
            <PeriodSelect
              value={scope}
              display={scopeText[scope]}
              labelledBy={scopeLabel}
              onChange={(value) => {
                if (value !== 'club' && value !== 'national') return;
                setScope(value);
                setSelection('');
              }}
            >
              {scopes.map((item) => (
                <option key={item} value={item}>
                  {scopeText[item]}
                </option>
              ))}
            </PeriodSelect>
          </>
        )}
        {editions.length > 1 && (
          <>
            <span className="sr-only" id={editionLabel}>
              {t('competition')} · {t('season')}
            </span>
            <PeriodSelect
              value={playerStatKey(current)}
              onChange={setSelection}
              labelledBy={editionLabel}
              display={editionOption(current, locale)}
            >
              {editions.map((record) => (
                <option key={playerStatKey(record)} value={playerStatKey(record)}>
                  {editionOption(record, locale)}
                </option>
              ))}
            </PeriodSelect>
          </>
        )}
      </div>
      <PlayerStatSummary stat={current} locale={locale} goalkeeper={goalkeeper} />
    </section>
  );
}
