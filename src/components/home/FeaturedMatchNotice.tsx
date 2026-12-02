'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { EventIcon } from '@/components/match/centre/icons';
import { TeamMark } from '@/components/shared/TeamMark';
import { fetchMatchEvents } from '@/lib/api/match';
import type { MatchEvent } from '@/lib/db/queries/match-detail';
import type { FixtureWithTeams } from '@/lib/db/queries';
import type { Locale } from '@/lib/i18n/config';
import { goalMarker } from '@/lib/i18n/feed-labels';
import { formatLiveMinute, isLive } from '@/lib/match-status';
import { chronological, eventKind, isGoalKind, isShootout } from '@/lib/match/match-view';
import { qk } from '@/lib/query-keys';
import { getTeamDisplayName } from '@/lib/utils/team-name';

const NOTICE_MS = 30_000;
const EVENT_POLL_MS = 30_000;
const EVENT_DISPLAY = {
  goal: { icon: 'goal', label: 'goal' },
  penaltyGoal: { icon: 'goal', label: 'penaltyGoal', marker: 'penalty' },
  ownGoal: { icon: 'goal', label: 'ownGoal', marker: 'ownGoal' },
  missedPenalty: { icon: 'goal', label: 'missedPenalty' },
  yellowCard: { icon: 'yellow', label: 'yellow' },
  secondYellow: { icon: 'secondYellow', label: 'secondYellow' },
  redCard: { icon: 'red', label: 'red' },
} as const;

type NoticeKind = keyof typeof EVENT_DISPLAY | 'varGoalDisallowed' | 'varPenaltyAwarded';
type Notice = { key: string; event: MatchEvent; kind: NoticeKind };
type NoticeState = {
  snapshot?: MatchEvent[];
  seen: Set<string>;
  active: Notice | null;
};

function describeEvent(event: MatchEvent): NoticeKind | null {
  if (isShootout(event)) return null;
  const kind = eventKind(event);
  if (kind === 'substitution' || kind === 'other') return null;
  if (kind !== 'var') return kind;
  const detail = event.detail ?? '';
  if (/\bgoal\b.*(?:cancel|disallow|overturn)|(?:cancel|disallow|overturn).*\bgoal\b/i.test(detail))
    return 'varGoalDisallowed';
  if (/penalty awarded/i.test(detail)) return 'varPenaltyAwarded';
  return null;
}

function updateNotice(state: NoticeState, snapshot: MatchEvent[]): NoticeState {
  const incidents = chronological(snapshot)
    .reverse()
    .flatMap((event) => {
      const kind = describeEvent(event);
      if (!kind) return [];
      // Ingestion replaces the event rows. Equivalent incidents keep their identity across polls.
      const player = event.player;
      const key = JSON.stringify([
        kind,
        event.minute,
        event.extraMinute ?? 0,
        event.teamId,
        player?.id ?? player?.name.en ?? Object.values(player?.name ?? {})[0],
      ]);
      return [{ key, event, kind }];
    });
  const fresh = incidents.filter(({ key }) => !state.seen.has(key));
  const latest = fresh.find(({ kind }) => kind !== 'yellowCard') ?? fresh[0];
  const stillReported = incidents.some(({ key }) => key === state.active?.key);
  return {
    snapshot,
    seen: new Set([...state.seen, ...fresh.map(({ key }) => key)]),
    active: latest ?? (stillReported ? state.active : null),
  };
}

export function FeaturedMatchNotice({
  fixture,
  locale,
  enabled = true,
  homeLayout = false,
  showTeam = false,
}: {
  fixture: FixtureWithTeams;
  locale: Locale;
  enabled?: boolean;
  homeLayout?: boolean;
  showTeam?: boolean;
}) {
  const t = useTranslations('homepage.featuredMatchNotice');
  const tEvents = useTranslations('matchCentre.events');
  const id = String(fixture.id);
  const live = !fixture.awaitingUpdate && isLive(fixture.statusCode);
  const finished = ['FT', 'AET', 'PEN'].includes(fixture.statusCode);
  const scoreRevision = fixture.scoreRevision ?? 0;
  const eventsRevision = fixture.eventsRevision ?? 0;
  const { data: events } = useQuery({
    queryKey: qk.matchEvents(id, scoreRevision, eventsRevision),
    queryFn: () => fetchMatchEvents(id, scoreRevision, eventsRevision),
    enabled: enabled && (live || finished),
    refetchInterval: live ? EVENT_POLL_MS : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: live ? 'always' : false,
  });

  const [state, setState] = useState<NoticeState>(() => ({ seen: new Set(), active: null }));
  if (events && events !== state.snapshot) setState(updateNotice(state, events));
  const notice = state.active;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => {
      setState((current) => (current.active === notice ? { ...current, active: null } : current));
    }, NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!enabled || !notice || (!live && !finished)) return null;
  const { event, kind } = notice;
  // Hide a scorer while the feed reconciles a change or correction to the score.
  if (isGoalKind(eventKind(event)) && (!events || scoreRevision !== eventsRevision)) return null;
  const player = event.player?.name;
  const name = player?.[locale] || player?.en || Object.values(player ?? {})[0];
  const minute = formatLiveMinute(event.minute, event.extraMinute, locale);
  const varDecision = kind === 'varGoalDisallowed' || kind === 'varPenaltyAwarded';
  const display = varDecision ? null : EVENT_DISPLAY[kind];
  const label = tEvents(display?.label ?? 'var');
  const marker = display && 'marker' in display ? goalMarker(display.marker, locale) : null;
  const team = showTeam
    ? [fixture.homeTeam, fixture.awayTeam].find((side) => side?.id === event.teamId)
    : null;
  const icon = display ? (
    <EventIcon className="hero-event-icon mc-incident-icon" kind={display.icon} />
  ) : (
    <span className="hero-event-icon mc-var" aria-hidden="true" dir="ltr">
      VAR
    </span>
  );
  return (
    <div className="hero-events">
      {minute && (
        <bdi className="hero-event-minute" dir="ltr">
          {minute}
        </bdi>
      )}
      {!homeLayout && icon}
      {team && (
        <TeamMark
          key={team.id}
          className="hero-event-team"
          teamId={team.id}
          src={team.logoUrl}
          status={team.logoStatus}
          isNational={team.isNational}
          countryCode={team.countryCode}
          name={team.name}
          shortName={team.shortName}
          code={team.code}
          primary={team.primaryColor}
          secondary={team.secondaryColor}
          size={18}
        />
      )}
      {homeLayout && icon}
      <span className="hero-event-label sr-only">{label} </span>
      <span className="hero-event-detail">
        {varDecision ? t(kind) : <bdi>{name ?? tEvents('unknownPlayer')}</bdi>}
        {varDecision && homeLayout && name && (
          <>
            {' · '}
            <bdi>{name}</bdi>
          </>
        )}
        {marker && (
          <>
            {' '}
            <bdi aria-hidden="true">{marker}</bdi>
          </>
        )}
        {kind === 'missedPenalty' && <span aria-hidden="true"> · {label}</span>}
      </span>
      {team && <span className="sr-only">{` · ${getTeamDisplayName(team, locale)}`}</span>}
    </div>
  );
}
