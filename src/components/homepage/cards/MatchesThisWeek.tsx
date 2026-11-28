import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db/client';
import { asc, and, eq, gte, lt } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import * as schema from '@/lib/db/schema';
import { getTeamDisplayName } from '@/lib/utils/team-name';
import { LocalTime } from '@/components/shared/LocalTime';
import { getLocalizedCompetitionName } from '@/lib/constants/competition-names-i18n';
import { MatchLink } from '@/components/shared/MatchLink';
import { previewFromFixtureRow } from '@/lib/match-header-preview';
import type { Locale } from '@/lib/i18n/config';
import { matchHref } from '@/lib/seo/match-slug';

interface MatchesThisWeekProps {
  locale: Locale;
}

export async function MatchesThisWeek({ locale }: MatchesThisWeekProps) {
  const t = await getTranslations({ locale, namespace: 'editorialCards' });
  const now = new Date();
  const weekOut = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const rows = await db
    .select({
      id: schema.fixtures.id,
      kickoffAt: schema.fixtures.kickoffAt,
      homeTeamId: schema.fixtures.homeTeamId,
      awayTeamId: schema.fixtures.awayTeamId,
      compId: schema.competitions.id,
      compName: schema.competitions.name,
      compSlug: schema.competitions.slug,
    })
    .from(schema.fixtures)
    .innerJoin(schema.competitions, eq(schema.fixtures.competitionId, schema.competitions.id))
    .where(
      and(
        eq(schema.fixtures.statusCode, 'NS'),
        gte(schema.fixtures.kickoffAt, now),
        lt(schema.fixtures.kickoffAt, weekOut),
      ),
    )
    .orderBy(asc(schema.competitions.displayPriority), asc(schema.fixtures.kickoffAt))
    .limit(5);

  if (rows.length === 0) return null;

  // Hydrate teams
  const teamIds = new Set<number>();
  for (const r of rows) {
    if (r.homeTeamId != null) teamIds.add(r.homeTeamId);
    if (r.awayTeamId != null) teamIds.add(r.awayTeamId);
  }

  type TeamSnap = {
    id: number;
    slug: string;
    name: Record<string, string>;
    shortName: Record<string, string>;
    code: string | null;
  };
  const teamsMap = new Map<number, TeamSnap>();

  if (teamIds.size > 0) {
    const teams = await db
      .select({
        id: schema.teams.id,
        slug: schema.teams.slug,
        name: schema.teams.name,
        shortName: schema.teams.shortName,
        code: schema.teams.code,
      })
      .from(schema.teams)
      .where(
        sql`${schema.teams.id} IN (${sql.join(
          [...teamIds].map((id) => sql`${id}`),
          sql`, `,
        )})`,
      );

    for (const t of teams) {
      teamsMap.set(t.id, t);
    }
  }

  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-text-primary">{t('matchesThisWeek')}</h2>
      <ul className="space-y-1 rounded-lg border border-border-subtle bg-bg-surface">
        {rows.map((row) => {
          const home = teamsMap.get(row.homeTeamId ?? -1) ?? null;
          const away = teamsMap.get(row.awayTeamId ?? -1) ?? null;
          const compName = getLocalizedCompetitionName(
            { id: row.compId, name: row.compName, slug: row.compSlug },
            locale,
          );
          const dayLabel = (
            <LocalTime
              date={row.kickoffAt}
              locale={locale}
              format="date"
              dateOptions={{ weekday: 'short' }}
            />
          );
          const timeLabel = <LocalTime date={row.kickoffAt} locale={locale} format="time" />;
          const homeName = getTeamDisplayName(home, locale);
          const awayName = getTeamDisplayName(away, locale);
          const preview = previewFromFixtureRow({
            homeTeam: home,
            awayTeam: away,
            homeScore: null,
            awayScore: null,
            statusCode: 'NS',
            kickoffAt: row.kickoffAt,
            competition: { name: row.compName, slug: row.compSlug },
          });

          return (
            <li key={row.id}>
              <MatchLink
                matchId={String(row.id)}
                href={matchHref(locale, { id: row.id, homeSlug: home?.slug, awaySlug: away?.slug })}
                preview={preview}
                ariaLabel={`${homeName} vs ${awayName}`}
                className="block rounded-lg px-3 py-2 transition-colors hover:bg-bg-surface-2"
              >
                <p className="text-sm font-medium text-text-primary">
                  {homeName} vs {awayName}
                </p>
                <p className="mt-0.5 text-xs text-text-tertiary">
                  {compName} · {dayLabel} {timeLabel}
                </p>
              </MatchLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
