'use client';

import { useMemo } from 'react';
import { MatchLink } from '@/components/shared/MatchLink';
import { previewFromFixtureRow } from '@/lib/match-header-preview';
import { getTeamDisplayName } from '@/lib/utils/team-name';
import { LocalTime, useViewerTimeZone } from '@/components/shared/LocalTime';
import { kickoffDayKey } from '@/lib/utils/local-time';
import type { TopMatchDateGroup } from '@/lib/db/queries/right-rail';
import type { Locale } from '@/lib/i18n/config';
import { matchHref } from '@/lib/seo/match-slug';
import { Flag } from '@/components/shared/Flag';
import { LIVE_CODES_ARRAY, FINISHED_CODES_ARRAY } from '@/lib/match-status';
import { useTranslations } from 'next-intl';
import { formatLiveMinute } from '@/lib/match-status';
import { useLiveFixtures } from '@/hooks/useLiveFixtures';
import { arabicCompetitionName } from '@/lib/i18n/localized-names';
import { localizeMatchStatus, localizeRound } from '@/lib/i18n/feed-labels';

interface Props {
  groups: TopMatchDateGroup[];
  locale: Locale;
  labels: {
    topMatches: string;
    seeAll: string;
    today: string;
  };
}

const LIVE_CODES: string[] = [...LIVE_CODES_ARRAY];
const FINISHED_CODES: string[] = [...FINISHED_CODES_ARRAY];

export function HomeTopMatches({ groups, locale, labels }: Props) {
  // Poll /api/v1/live so scores/minute/status reflect the current state instead of the
  // SSR snapshot. Shared react-query key dedupes with every other live-poll surface.
  const livePatches = useLiveFixtures();
  const t = useTranslations('matchDetail');
  const timeZone = useViewerTimeZone();
  const viewGroups = useMemo(() => {
    const fixtures = groups.flatMap((g) => g.fixtures);
    const map = new Map<string, typeof fixtures>();
    const order: string[] = [];
    for (const f of fixtures) {
      const key = kickoffDayKey(new Date(f.kickoffAt), timeZone);
      if (!map.has(key)) {
        map.set(key, []);
        order.push(key);
      }
      map.get(key)!.push(f);
    }
    return order.map((dateKey) => ({ dateKey, fixtures: map.get(dateKey)! }));
  }, [groups, timeZone]);

  if (viewGroups.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-surface">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary">
          {labels.topMatches}
        </h2>
      </div>

      <div className="divide-y divide-border-subtle">
        {viewGroups.map((group) => (
          <div key={group.dateKey}>
            {/* Date header */}
            <div className="bg-bg-surface-2 px-4 py-1.5">
              <span className="text-[11px] font-semibold text-text-secondary">
                {group.fixtures[0] ? (
                  <LocalTime
                    date={group.fixtures[0].kickoffAt}
                    locale={locale}
                    format="date"
                    todayLabel={labels.today}
                  />
                ) : null}
              </span>
            </div>

            {/* Fixtures */}
            {group.fixtures.map((f) => {
              const patch = livePatches.get(f.id);
              const statusCode = patch?.statusCode ?? f.statusCode;
              // Patch presence is authoritative: take its minute even when null (BT/HT/P).
              const minute = patch ? patch.minute : f.minute;
              const homeScore = patch ? patch.homeScore : f.homeScore;
              const awayScore = patch ? patch.awayScore : f.awayScore;
              const isLive = LIVE_CODES.includes(statusCode);
              // Server data only contains live + upcoming rows, so a finished state (and its
              // pen scores) can only arrive via the live patch.
              const isFinished = FINISHED_CODES.includes(statusCode);
              const homeScorePen = patch?.homeScorePen ?? null;
              const awayScorePen = patch?.awayScorePen ?? null;
              const showPens = statusCode === 'PEN' && homeScorePen != null && awayScorePen != null;
              const homeName = getTeamDisplayName(f.homeTeam, locale);
              const awayName = getTeamDisplayName(f.awayTeam, locale);
              const compName =
                arabicCompetitionName(f.competition, locale) ??
                f.competition.name[locale] ??
                f.competition.name['en'] ??
                '';
              const preview = previewFromFixtureRow({
                homeTeam: f.homeTeam,
                awayTeam: f.awayTeam,
                homeScore,
                awayScore,
                statusCode,
                minute,
                kickoffAt: f.kickoffAt,
                competition: { name: f.competition.name, slug: f.competition.slug },
              });

              return (
                <MatchLink
                  key={f.id}
                  matchId={String(f.id)}
                  href={matchHref(locale, {
                    id: f.id,
                    homeSlug: f.homeTeam?.slug,
                    awaySlug: f.awayTeam?.slug,
                  })}
                  preview={preview}
                  ariaLabel={`${homeName} vs ${awayName}`}
                  className="flex items-center gap-2 px-4 py-2 transition-colors hover:bg-bg-surface-2"
                >
                  {/* Status */}
                  <div className="w-10 shrink-0 text-[11px] tabular-nums">
                    {isLive ? (
                      <span className="flex items-center gap-1 font-bold text-score-live">
                        <span className="size-1.5 animate-pulse rounded-full bg-score-live" />
                        {patch?.awaitingUpdate
                          ? t('awaitingUpdate')
                          : statusCode === 'HT'
                            ? localizeMatchStatus('HT', locale)
                            : minute != null
                              ? formatLiveMinute(minute, patch?.extraMinute, locale)
                              : statusCode === 'P'
                                ? localizeMatchStatus('PEN', locale)
                                : localizeMatchStatus(statusCode, locale)}
                      </span>
                    ) : isFinished ? (
                      <span className="flex flex-col leading-tight">
                        <span className="font-medium text-text-tertiary">
                          {localizeMatchStatus(statusCode === 'AET' ? 'AET' : 'FT', locale)}
                        </span>
                        {showPens && (
                          <span className="text-[9px] font-semibold text-text-tertiary">
                            {localizeMatchStatus('PEN', locale)}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-text-secondary" suppressHydrationWarning>
                        <LocalTime date={f.kickoffAt} locale={locale} format="time" />
                      </span>
                    )}
                  </div>

                  {/* Teams + competition badge */}
                  <div className="flex flex-1 min-w-0 flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <Flag
                        countryCode={f.homeTeam?.countryCode}
                        logoUrl={f.homeTeam?.logoUrl}
                        isNational={f.homeTeam?.isNational}
                        size={14}
                        label={homeName}
                        className="shrink-0"
                      />
                      <span className="truncate text-xs text-text-secondary">{homeName}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Flag
                        countryCode={f.awayTeam?.countryCode}
                        logoUrl={f.awayTeam?.logoUrl}
                        isNational={f.awayTeam?.isNational}
                        size={14}
                        label={awayName}
                        className="shrink-0"
                      />
                      <span className="truncate text-xs text-text-secondary">{awayName}</span>
                    </div>
                  </div>

                  {/* Competition + round badge */}
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="truncate text-[10px] text-text-tertiary max-w-[80px]">
                      {compName}
                    </span>
                    {(f.groupLabel ?? f.round) && (
                      <span className="truncate text-[10px] text-text-tertiary max-w-[80px]">
                        {localizeRound(f.groupLabel ?? f.round, locale)}
                      </span>
                    )}
                  </div>

                  {/* Live / final scores */}
                  {(isLive || isFinished) && (
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className="text-xs font-bold tabular-nums text-text-primary">
                        {homeScore ?? '-'}
                        {showPens && (
                          <span className="font-semibold text-text-tertiary">
                            {' '}
                            ({homeScorePen})
                          </span>
                        )}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-text-primary">
                        {awayScore ?? '-'}
                        {showPens && (
                          <span className="font-semibold text-text-tertiary">
                            {' '}
                            ({awayScorePen})
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                </MatchLink>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
