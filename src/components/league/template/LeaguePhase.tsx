'use client';

import { useLiveFixtures } from '@/hooks/useLiveFixtures';
import { overlayLiveStandings } from '@/lib/standings/overlay-live';
import { useTranslations } from 'next-intl';
import type { StandingRow } from '@/lib/db/queries';
import type { ZoneBand } from '@/lib/competitions/formats';
import type { Locale } from '@/lib/i18n/config';
import { getTeamDisplayName } from '@/lib/utils/team-name';
import { teamHref } from '@/lib/team/hub-paths';
import { dedupeStandingsByTeam } from '@/lib/standings/dedupe';
import { TeamMark } from '@/components/shared/TeamMark';
import { IntentLink } from '@/components/shared/IntentLink';

/** Reference band colours (competition.js ruleRows): direct, play-off, out. */
const BAND: Record<string, string> = {
  r16: '#6089ad',
  playoff: '#a48bac',
  eliminated: '#9da5a1',
  /** Nations League relegation band (reference ruleRows `down`). */
  relegation: '#b38a70',
};

function bandFor(rank: number, zones: ZoneBand[]): ZoneBand | undefined {
  return zones.find((z) => rank >= z.from && rank <= z.to);
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

/** Single ranked league-phase table (UEFA CL / EL / ECL reference). */
export function LeaguePhaseTable({
  standings,
  zones,
  locale,
  caption,
  observeLive = true,
  rowLimit,
}: {
  standings: StandingRow[];
  zones: ZoneBand[];
  locale: Locale;
  caption?: string;
  observeLive?: boolean;
  rowLimit?: number;
}) {
  const t = useTranslations('leaguePage');
  const live = useLiveFixtures(observeLive);
  const table = observeLive ? overlayLiveStandings(standings, live.values()).rows : standings;
  const rows = dedupeStandingsByTeam(table)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, rowLimit);
  if (rows.length === 0) return <p className="pl-empty">{t('comingSoon')}</p>;
  return (
    <table className="cup-table" aria-label={caption || undefined}>
      {rows.some((row) => row.provisional) && <caption>{t('provisionalStandings')}</caption>}
      <thead>
        <tr>
          <th scope="col">
            <abbr title={t('colRankFull')}>#</abbr>
          </th>
          <th scope="col">{t('team')}</th>
          <th scope="col">
            <abbr title={t('colPlayedFull')}>{t('colPlayed')}</abbr>
          </th>
          <th scope="col">
            <abbr title={t('colGoalDiffFull')}>{t('colGoalDiff')}</abbr>
          </th>
          <th scope="col">
            <abbr title={t('colPointsFull')}>{t('colPoints')}</abbr>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const first = bandFor(row.rank, zones);
          const last = bandFor(row.rankEnd ?? row.rank, zones);
          const band = first?.key === last?.key ? first : undefined;
          const name = row.team ? getTeamDisplayName(row.team, locale) : '—';
          const crest = (
            <TeamMark
              className="mark cup-mark"
              src={row.team?.logoUrl}
              status={row.team?.logoStatus}
              name={row.team?.name}
              shortName={row.team?.shortName}
              code={row.team?.code}
              primary={row.team?.primaryColor}
              secondary={row.team?.secondaryColor}
              isNational={row.team?.isNational}
              countryCode={row.team?.countryCode}
              sizeVar="21px"
            />
          );
          return (
            <tr key={`${row.teamId}-${row.rank}`}>
              <td
                className="cup-pos"
                style={
                  band
                    ? ({ ['--band' as string]: BAND[band.key] } as React.CSSProperties)
                    : undefined
                }
              >
                {index + 1}
              </td>
              <td>
                {row.team?.slug ? (
                  <IntentLink className="cup-teamlink" href={teamHref(locale, row.team)}>
                    {crest}
                    <bdi>{name}</bdi>
                  </IntentLink>
                ) : (
                  <span className="cup-teamlink">
                    {crest}
                    <bdi>{name}</bdi>
                  </span>
                )}
              </td>
              <td>{row.played}</td>
              <td>{signed(row.goalDiff ?? 0)}</td>
              <td>{row.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** "What happens next" key, one row per zone band. */
export function LeaguePhaseRules({ zones, title }: { zones: ZoneBand[]; title: string }) {
  const tCup = useTranslations('domesticCup');
  const label = (key: string) =>
    key === 'r16' ? tCup('zoneR16') : key === 'playoff' ? tCup('zonePlayoff') : tCup('zoneOut');
  return (
    <section className="pl-summary cup-rules-panel">
      <div className="pl-head">
        <h2>{title}</h2>
      </div>
      <div className="cup-rules">
        {zones.map((z) => (
          <div
            key={z.key}
            className="cup-rule"
            style={{ ['--band' as string]: BAND[z.key] } as React.CSSProperties}
          >
            <span className="cup-rank">
              {z.from}–{z.to}
            </span>
            <span>{label(z.key)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
