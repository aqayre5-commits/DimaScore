import { useTranslations } from 'next-intl';
import { CompetitionMatchRow } from '@/components/league/template/CompetitionBits';
import { LocalTime } from '@/components/shared/LocalTime';
import { competitionDisplayName } from '@/lib/competitions/display-name';
import { findEntryByCompetitionId } from '@/lib/constants/competitions-mega-menu';
import type { PlayerRecentMatch } from '@/lib/db/queries/player';
import type { Locale } from '@/lib/i18n/config';
import { playerEditionLabel } from './player-stat-labels';

export function PlayerRecentMatches({
  matches,
  locale,
}: {
  matches: PlayerRecentMatch[];
  locale: Locale;
}) {
  const t = useTranslations('playerPage');
  const tTournament = useTranslations('tournament');
  const tMenu = useTranslations('megaMenu');

  if (matches.length === 0) return <p className="player-empty">{tTournament('noMatches')}</p>;

  return (
    <div className="player-fixtures">
      {matches.map(
        ({
          fixture,
          competitionId,
          competitionName,
          seasonYear,
          minutes,
          rating,
          goals,
          assists,
        }) => {
          const entry = competitionId == null ? null : findEntryByCompetitionId(competitionId);
          const validRating = rating != null && rating > 0 ? rating : null;
          const competition = competitionDisplayName(
            competitionName,
            locale,
            entry && tMenu.has(entry.labelKey) ? tMenu(entry.labelKey) : null,
          );
          return (
            <article className="player-fixture" key={fixture.id}>
              <div className="player-fixture-context">
                {competition ? (
                  <span>
                    <bdi>{competition}</bdi>
                    {' · '}
                    <bdi>{playerEditionLabel(competitionId, seasonYear)}</bdi>
                  </span>
                ) : null}
                <LocalTime
                  date={fixture.kickoffAt}
                  locale={locale}
                  format="date"
                  dateOptions={{ weekday: 'short', day: 'numeric', month: 'short' }}
                />
              </div>
              <CompetitionMatchRow fixture={fixture} locale={locale} />
              {(minutes != null ||
                validRating != null ||
                (goals ?? 0) > 0 ||
                (assists ?? 0) > 0) && (
                <dl className="player-appearance-stats">
                  {[
                    { label: t('minutes'), value: minutes },
                    { label: t('rating'), value: validRating?.toFixed(1) },
                    { label: t('goals'), value: goals && goals > 0 ? goals : null },
                    { label: t('assists'), value: assists && assists > 0 ? assists : null },
                  ].map(({ label, value }) =>
                    value == null ? null : (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>
                          <bdi>{value}</bdi>
                        </dd>
                      </div>
                    ),
                  )}
                </dl>
              )}
            </article>
          );
        },
      )}
    </div>
  );
}
