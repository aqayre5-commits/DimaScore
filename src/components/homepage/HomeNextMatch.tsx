'use client';

import { MatchLink } from '@/components/shared/MatchLink';
import { previewFromFixtureRow } from '@/lib/match-header-preview';
import { Play } from 'lucide-react';
import { getTeamDisplayName } from '@/lib/utils/team-name';
import { LocalTime } from '@/components/shared/LocalTime';
import { useTranslations } from 'next-intl';
import { formatLiveMinute } from '@/lib/match-status';
import { useLiveFixtures, useLiveFeedReady } from '@/hooks/useLiveFixtures';
import type { RightRailFixture, GoalEvent } from '@/lib/db/queries/right-rail';
import type { Locale } from '@/lib/i18n/config';
import { matchHref } from '@/lib/seo/match-slug';
import Image from 'next/image';
import { Flag } from '@/components/shared/Flag';
import { LIVE_CODES_ARRAY, FINISHED_CODES_ARRAY } from '@/lib/match-status';
import { arabicCompetitionName } from '@/lib/i18n/localized-names';
import { localizeContextLabel, localizeMatchStatus, versusUpper } from '@/lib/i18n/feed-labels';

interface Props {
  /** Server-ranked candidate list. Client picks first whose patched status isn't finished. */
  candidates: Array<{ match: RightRailFixture; goals: GoalEvent[] }>;
  locale: Locale;
  /**
   * Home page: show the card only while a match is live. The hero already shows the next
   * upcoming match, so repeating it as "Next match" right beside or below it is noise. Other
   * pages (e.g. the Morocco edition) keep the live-or-next behaviour.
   */
  liveOnly?: boolean;
  labels: {
    nextMatch: string;
    liveNow: string;
    viewMatch: string;
  };
}

const LIVE_CODES: string[] = [...LIVE_CODES_ARRAY];
const FINISHED_CODES = new Set<string>(FINISHED_CODES_ARRAY);

export function HomeNextMatch({ candidates, locale, liveOnly = false, labels }: Props) {
  const livePatches = useLiveFixtures();
  const t = useTranslations('matchDetail');
  const feedReady = useLiveFeedReady();

  // Only an explicit status from the shared feed can end the match.
  const effectiveStatus = (m: RightRailFixture) =>
    livePatches.get(m.id)?.statusCode ?? m.statusCode;

  // First candidate whose effective status is not finished (i.e. live or still-NS). When a
  // displayed match ends, the live patch flips it to FT and we auto-advance to the next.
  const selected = candidates.find(({ match: m }) => {
    const status = effectiveStatus(m);
    return liveOnly ? LIVE_CODES.includes(status) : !FINISHED_CODES.has(status);
  });
  if (!selected) return null;
  const { match, goals } = selected;

  const homeName = getTeamDisplayName(match.homeTeam, locale);
  const awayName = getTeamDisplayName(match.awayTeam, locale);
  const compName =
    arabicCompetitionName(match.competition, locale) ??
    match.competition.name[locale] ??
    match.competition.name['en'] ??
    '';
  const patch = livePatches.get(match.id);
  const statusCode = effectiveStatus(match);
  // Patch presence is authoritative: its minute is taken even when null (BT/HT/P phases),
  // otherwise a stale server-prop minute leaks into the badge (e.g. "122'" during the break).
  const minute = patch ? patch.minute : match.minute;
  const homeScore = patch ? patch.homeScore : match.homeScore;
  const awayScore = patch ? patch.awayScore : match.awayScore;
  const isLive = LIVE_CODES.includes(statusCode);
  const awaitingUpdate = patch?.awaitingUpdate ?? (!patch && feedReady && isLive);

  const preview = previewFromFixtureRow({
    homeTeam: match.homeTeam,
    awayTeam: match.awayTeam,
    homeScore,
    awayScore,
    statusCode,
    minute,
    kickoffAt: match.kickoffAt,
    competition: { name: match.competition.name, slug: match.competition.slug },
  });

  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-surface">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-tertiary">
          {isLive ? labels.liveNow : labels.nextMatch}
        </h2>
        {isLive && (
          <span className="flex items-center gap-1 rounded-full bg-score-live/10 px-2 py-0.5 text-[11px] font-bold text-score-live">
            {!awaitingUpdate && (
              <span className="size-1.5 animate-pulse rounded-full bg-score-live" />
            )}
            {awaitingUpdate
              ? t('awaitingUpdate')
              : statusCode === 'HT'
                ? localizeMatchStatus('HT', locale)
                : minute != null
                  ? formatLiveMinute(minute, patch?.extraMinute, locale)
                  : statusCode === 'P'
                    ? localizeMatchStatus('PEN', locale)
                    : localizeMatchStatus(statusCode, locale)}
          </span>
        )}
      </div>

      <div className="px-4 pb-4">
        {/* Competition + round */}
        <div className="flex items-center gap-1.5 text-[11px] text-text-tertiary">
          {match.competition.logoUrl && (
            <Image
              src={match.competition.logoUrl}
              alt=""
              className="size-3.5 object-contain"
              width={12}
              height={12}
            />
          )}
          <span className="truncate">{compName}</span>
          {match.contextLabel && <span> · {localizeContextLabel(match.contextLabel, locale)}</span>}
        </div>

        {/* Kickoff time for upcoming */}
        {!isLive && (
          <div className="mt-2 text-center text-xs text-text-secondary" suppressHydrationWarning>
            <LocalTime date={match.kickoffAt} locale={locale} format="kickoff" />
          </div>
        )}

        {/* Teams + score/VS */}
        <div className="mt-3 flex items-center justify-center gap-3">
          {/* Home */}
          <div className="flex flex-1 flex-col items-center gap-1.5 min-w-0">
            <Flag
              countryCode={match.homeTeam?.countryCode}
              logoUrl={match.homeTeam?.logoUrl}
              teamId={match.homeTeam?.id}
              isNational={match.homeTeam?.isNational}
              size={36}
              label={homeName}
            />
            <span className="w-full truncate text-center text-[11px] font-medium text-text-primary">
              {homeName}
            </span>
          </div>

          {/* Score or VS */}
          <div className="shrink-0 text-center">
            {isLive ? (
              <p className="text-2xl font-bold tabular-nums text-text-primary">
                {homeScore ?? 0} - {awayScore ?? 0}
              </p>
            ) : (
              <p className="text-lg font-semibold text-text-tertiary">{versusUpper(locale)}</p>
            )}
          </div>

          {/* Away */}
          <div className="flex flex-1 flex-col items-center gap-1.5 min-w-0">
            <Flag
              countryCode={match.awayTeam?.countryCode}
              logoUrl={match.awayTeam?.logoUrl}
              teamId={match.awayTeam?.id}
              isNational={match.awayTeam?.isNational}
              size={36}
              label={awayName}
            />
            <span className="w-full truncate text-center text-[11px] font-medium text-text-primary">
              {awayName}
            </span>
          </div>
        </div>

        {/* Venue for upcoming */}
        {!isLive && match.venueName && (
          <div className="mt-2 text-center text-[11px] text-text-tertiary">
            {match.venueName}
            {match.venueCity ? `, ${match.venueCity}` : ''}
          </div>
        )}

        {/* Goal scorers for live */}
        {isLive && goals.length > 0 && (
          <div className="mt-3 space-y-0.5">
            {goals.map((g, i) => (
              <div key={i} className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                <span className="size-1 rounded-full bg-text-tertiary" />
                <span className="tabular-nums text-text-tertiary">{g.minute}&apos;</span>
                <span>{g.playerName}</span>
              </div>
            ))}
          </div>
        )}

        {/* CTA */}
        <MatchLink
          matchId={String(match.id)}
          href={matchHref(locale, {
            id: match.id,
            homeSlug: match.homeTeam?.slug,
            awaySlug: match.awayTeam?.slug,
          })}
          preview={preview}
          prefetchIntent
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors sm:mx-auto sm:max-w-sm ${
            isLive
              ? 'bg-accent-green text-white hover:bg-accent-green-deep'
              : 'border border-accent-azure/30 bg-accent-azure/10 text-accent-azure hover:bg-accent-azure/20'
          }`}
        >
          {isLive && <Play className="size-3.5 fill-current" />}
          {labels.viewMatch}
        </MatchLink>
      </div>
    </div>
  );
}
