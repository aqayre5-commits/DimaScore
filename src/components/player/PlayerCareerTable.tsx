import { useTranslations } from 'next-intl';
import { IntentLink } from '@/components/shared/IntentLink';
import type { PlayerSeasonStat } from '@/lib/db/queries/player';
import type { Locale } from '@/lib/i18n/config';
import { teamHref } from '@/lib/team/hub-paths';
import {
  orderedPlayerStats,
  playerStatEdition,
  playerStatCompetition,
  playerStatKey,
  playerStatTeam,
} from './player-stat-labels';

interface PlayerCareerTableProps {
  stats: PlayerSeasonStat[];
  locale: Locale;
}

export function PlayerCareerTable({ stats, locale }: PlayerCareerTableProps) {
  const t = useTranslations('playerPage');

  if (stats.length === 0) return <p className="player-empty">{t('noSeasonData')}</p>;

  const rows = orderedPlayerStats(stats);
  return (
    <div className="player-data-card player-table-scroll">
      <table className="player-career-table">
        <thead>
          <tr>
            <th scope="col">{t('season')}</th>
            <th scope="col">{t('teamCol')}</th>
            <th scope="col">{t('competition')}</th>
            <th scope="col">{t('appearances')}</th>
            <th scope="col">{t('goals')}</th>
            <th scope="col">{t('assists')}</th>
            <th scope="col">{t('rating')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((record) => {
            const team = playerStatTeam(record, locale);
            return (
              <tr key={playerStatKey(record)}>
                <td>
                  <bdi>{playerStatEdition(record)}</bdi>
                </td>
                <td>
                  {record.teamSlug ? (
                    <IntentLink
                      href={teamHref(locale, {
                        slug: record.teamSlug,
                        isNational: record.teamIsNational,
                      })}
                    >
                      <bdi>{team ?? '—'}</bdi>
                    </IntentLink>
                  ) : (
                    <bdi>{team ?? '—'}</bdi>
                  )}
                </td>
                <td>
                  <bdi>{playerStatCompetition(record, locale) ?? '—'}</bdi>
                </td>
                <td>
                  <bdi>{record.metrics.appearances ?? '—'}</bdi>
                </td>
                <td>
                  <bdi>{record.metrics.goals ?? '—'}</bdi>
                </td>
                <td>
                  <bdi>{record.metrics.assists ?? '—'}</bdi>
                </td>
                <td>
                  <bdi>{record.metrics.rating?.toFixed(1) ?? '—'}</bdi>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
