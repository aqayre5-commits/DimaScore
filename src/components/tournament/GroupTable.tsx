import { teamHref } from '@/lib/team/hub-paths';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Flag } from '@/components/shared/Flag';
import { stripWomenSuffix } from '@/lib/team-display';
import { FormPills } from '@/components/shared/FormPills';
import type { StandingRow } from '@/lib/db/queries';
import type { Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import { arabicTeamName } from '@/lib/i18n/localized-names';

interface QualificationZone {
  positions: number[];
  type: string;
  color: string;
}

interface GroupTableProps {
  groupLabel: string;
  rows: StandingRow[];
  locale: Locale;
  isMoroccoGroup: boolean;
  qualificationZones: QualificationZone[];
  /** Team ids whose match is in progress — flags the header + rows as live. */
  liveTeamIds?: Set<number>;
}

/**
 * Single group standings table with qualification zone color bands.
 * Per competition-cup.md Section 7 Tab 2.
 * 13-column layout: zone · # · team · P · W · D · L · GF · GA · GD · Pts · Form
 */
export function GroupTable({
  groupLabel,
  rows,
  locale,
  isMoroccoGroup,
  qualificationZones,
  liveTeamIds,
}: GroupTableProps) {
  const t = useTranslations('tournament');

  const groupHasLive =
    !!liveTeamIds && rows.some((r) => r.teamId != null && liveTeamIds.has(r.teamId));

  function getZoneColor(rank: number): string | null {
    for (const zone of qualificationZones) {
      if (zone.positions.includes(rank)) return zone.color;
    }
    return null;
  }

  return (
    <div
      id={`group-${groupLabel.toLowerCase()}`}
      className="rounded-lg border border-border-subtle bg-bg-surface"
    >
      {/* Group header */}
      <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-2.5">
        <h3
          className={cn(
            'text-xs font-semibold',
            isMoroccoGroup ? 'text-accent-azure' : 'text-text-primary',
          )}
        >
          {/group/i.test(groupLabel) ? groupLabel : t('groupLabel', { label: groupLabel })}
        </h3>
        {groupHasLive && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-score-live/10 px-1.5 py-0.5 text-[10px] font-bold text-score-live">
            <span className="size-1.5 animate-pulse rounded-full bg-score-live" />
            {t('live')}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border-subtle text-text-tertiary">
              <th scope="col" className="w-1" />
              <th scope="col" className="w-7 py-2 pl-4 text-center font-medium md:pl-6">
                #
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {t('team')}
              </th>
              <th scope="col" className="w-8 py-2 text-center font-medium">
                {t('colPlayed')}
              </th>
              <th scope="col" className="w-8 py-2 text-center font-medium">
                {t('colWon')}
              </th>
              <th scope="col" className="w-8 py-2 text-center font-medium">
                {t('colDrawn')}
              </th>
              <th scope="col" className="w-8 py-2 text-center font-medium">
                {t('colLost')}
              </th>
              <th scope="col" className="w-6 py-2 text-center font-medium">
                {t('colGoalsFor')}
              </th>
              <th scope="col" className="w-6 py-2 text-center font-medium">
                {t('colGoalsAgainst')}
              </th>
              <th scope="col" className="w-7 py-2 text-center font-medium">
                {t('colGoalDiff')}
              </th>
              <th scope="col" className="w-7 py-2 text-center font-semibold">
                {t('colPoints')}
              </th>
              <th scope="col" className="w-16 py-2 text-center font-medium">
                {t('colForm')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const teamName = stripWomenSuffix(
                arabicTeamName(row.team, locale) ??
                  row.team?.name[locale] ??
                  row.team?.name['en'] ??
                  row.team?.shortName[locale] ??
                  row.team?.code ??
                  '\u2014',
              );
              const isMorocco = row.team?.code === 'MA';
              const isLiveRow = !!liveTeamIds && row.teamId != null && liveTeamIds.has(row.teamId);
              const firstZone = getZoneColor(row.rank);
              const zoneColor =
                firstZone === getZoneColor(row.rankEnd ?? row.rank) ? firstZone : null;

              return (
                <tr
                  key={row.teamId}
                  className={cn(
                    'border-b border-border-subtle last:border-b-0',
                    isMorocco && 'font-semibold',
                  )}
                >
                  {/* Zone color indicator */}
                  <td className="w-1 p-0">
                    {zoneColor && (
                      <div className="h-full w-1" style={{ backgroundColor: zoneColor }} />
                    )}
                  </td>
                  <td className="py-2 pl-4 pr-2 text-center tabular-nums text-text-secondary md:pl-6">
                    {index + 1}
                  </td>
                  <td className="py-2">
                    <span className="flex items-center gap-2">
                      <Flag
                        countryCode={row.team?.countryCode}
                        logoUrl={row.team?.logoUrl}
                        isNational={row.team?.isNational}
                        size={16}
                        label={row.team?.code}
                        className="shrink-0"
                      />
                      {row.team?.slug ? (
                        <Link
                          href={teamHref(locale, row.team)}
                          className={cn(
                            'overflow-hidden text-ellipsis whitespace-nowrap text-sm hover:underline',
                            isMorocco
                              ? 'text-accent-azure'
                              : 'text-text-secondary hover:text-accent',
                          )}
                        >
                          {teamName}
                        </Link>
                      ) : (
                        <span
                          className={cn(
                            'overflow-hidden text-ellipsis whitespace-nowrap text-sm',
                            isMorocco ? 'text-accent-azure' : 'text-text-secondary',
                          )}
                        >
                          {teamName}
                        </span>
                      )}
                      {isLiveRow && (
                        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-score-live" />
                      )}
                    </span>
                  </td>
                  <td className="py-2 text-center tabular-nums text-text-secondary">
                    {row.played}
                  </td>
                  <td className="py-2 text-center tabular-nums text-text-secondary">
                    {row.won ?? 0}
                  </td>
                  <td className="py-2 text-center tabular-nums text-text-secondary">
                    {row.drawn ?? 0}
                  </td>
                  <td className="py-2 text-center tabular-nums text-text-secondary">
                    {row.lost ?? 0}
                  </td>
                  <td className="py-2 text-center tabular-nums text-text-secondary">
                    {row.goalsFor ?? 0}
                  </td>
                  <td className="py-2 text-center tabular-nums text-text-secondary">
                    {row.goalsAgainst ?? 0}
                  </td>
                  <td className="py-2 text-center tabular-nums text-text-secondary">
                    {row.goalDiff ?? 0}
                  </td>
                  <td
                    className={cn(
                      'py-2 text-center tabular-nums font-semibold',
                      isLiveRow
                        ? 'text-score-live'
                        : isMorocco
                          ? 'text-accent-azure'
                          : 'text-text-primary',
                    )}
                  >
                    {row.points}
                  </td>
                  <td className="py-2 text-center">
                    <FormPills
                      form={row.form}
                      formLabels={{ W: t('formWin'), D: t('formDraw'), L: t('formLoss') }}
                      count={row.played ?? 5}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
