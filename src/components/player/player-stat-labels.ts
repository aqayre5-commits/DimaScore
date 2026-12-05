import { editionYearLabel, SINGLE_YEAR_EDITION_IDS } from '@/lib/competitions/group-stage';
import type { PlayerSeasonStat } from '@/lib/db/queries/player';
import type { Locale } from '@/lib/i18n/config';
import { formatSeason } from '@/lib/utils/date';

export function playerEditionLabel(competitionId: number | null, year: number): string {
  return competitionId != null && SINGLE_YEAR_EDITION_IDS.has(competitionId)
    ? editionYearLabel(competitionId, year)
    : formatSeason(year);
}

export function playerStatEdition(stat: PlayerSeasonStat): string {
  if (
    stat.seasonStartDate &&
    stat.seasonEndDate &&
    stat.seasonStartDate.slice(0, 4) === stat.seasonEndDate.slice(0, 4)
  ) {
    return editionYearLabel(stat.competitionId, stat.seasonYear);
  }
  return playerEditionLabel(stat.competitionId, stat.seasonYear);
}

export function playerStatTeam(stat: PlayerSeasonStat, locale: Locale) {
  return stat.teamName[locale] ?? stat.teamName.en;
}

export function playerStatCompetition(stat: PlayerSeasonStat, locale: Locale) {
  return stat.competitionName[locale] ?? stat.competitionName.en;
}

export function playerStatKey(stat: PlayerSeasonStat) {
  return `${stat.seasonYear}-${stat.competitionId}-${stat.teamId}`;
}

export function orderedPlayerStats(
  stats: readonly PlayerSeasonStat[],
  currentTeamId?: number,
): PlayerSeasonStat[] {
  return [...stats].sort(
    (first, second) =>
      second.seasonYear - first.seasonYear ||
      Number(second.teamId === currentTeamId) - Number(first.teamId === currentTeamId) ||
      (second.metrics.appearances ?? -1) - (first.metrics.appearances ?? -1) ||
      first.competitionId - second.competitionId ||
      first.teamId - second.teamId,
  );
}
