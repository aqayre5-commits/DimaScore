'use client';

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { MatchLineup, MatchTeamStats } from '@/lib/db/queries/match-detail';
import { useLiveFixtures } from '@/hooks/useLiveFixtures';
import { useLiveMatch } from '@/components/match/MatchLiveUpdater';
import { LocalTime } from '@/components/shared/LocalTime';
import { useFollows } from '@/hooks/useFollows';
import { isStandingsFixture } from '@/lib/standings/ranking';
import { isPendingFinal, overlayLiveStandings } from '@/lib/standings/overlay-live';
import {
  formatLiveMinute,
  isLive,
  matchDisplayPhase,
  presentMatchStatus,
} from '@/lib/match-status';
import {
  buildIncidents,
  incidentFilter,
  isGoal,
  keyMomentIncidents,
  KEY_METRICS,
  metric,
  METRIC_GROUPS,
  minuteText,
  formatHeroScorerMinutes,
  heroScorers,
  tableRows,
  type Incident,
  type IncidentFilter,
  type LiveFixture,
  type Metric,
  type MetricKey,
  type Phase,
  type Side,
  type TableScope,
} from '@/lib/match/match-centre';
import { EventIcon, NavIcon } from './icons';
import { Lineups } from './Lineups';
import { useCentreData } from './useCentreData';
import type { McMatch, McTable, McTeam, McUpcoming } from './types';
import { TeamMark } from '@/components/shared/TeamMark';
import type { LogoStatus } from '@/lib/logos/status';
import { keyLineups, playerDisplayName } from '@/lib/match/player-identity';
import { matchSummary, summaryStateForPhase, summaryTitleKey } from '@/lib/match/match-view';
import { lineupState as computeLineupState } from '@/lib/match/lineup-state';

export type TabId = 'overview' | 'events' | 'stats' | 'lineups' | 'table';

/** Old in-page anchors (#sec-…) still linked from elsewhere. */
const ALIASES: Record<string, TabId> = {
  'sec-lineups': 'lineups',
  'sec-events': 'events',
  'sec-statistics': 'stats',
  'sec-players': 'stats',
};

function phaseOf(code: string, home: number | null, away: number | null): Phase {
  return matchDisplayPhase(code, { home, away });
}

type T = ReturnType<typeof useTranslations<'matchCentre'>>;

const Mark = ({
  src,
  className = 'mark',
  size,
  name,
  code,
  primary,
  secondary,
  status,
  variant = 'team',
}: {
  src: string | null;
  className?: string;
  /** Intrinsic box (width/height attributes) for above-the-fold crests; CSS sets the shown size. */
  size?: number;
  name?: string | null;
  code?: string | null;
  primary?: string | null;
  secondary?: string | null;
  status?: LogoStatus | null;
  variant?: 'team' | 'competition';
}) => (
  <TeamMark
    className={className}
    src={src}
    status={status}
    size={size}
    name={name}
    code={code}
    primary={primary}
    secondary={secondary}
    variant={variant}
  />
);

const TeamName = ({ team }: { team: McTeam }) =>
  team.href ? <a href={team.href}>{team.name}</a> : <>{team.name}</>;

const pair = (h: number, a: number) => <bdi dir="ltr">{`${h}–${a}`}</bdi>;

// ── Header card ──────────────────────────────────────────────────────────────────────────

function Board({
  m,
  phase,
  live,
  incidents,
  t,
}: {
  m: McMatch;
  phase: Phase;
  live: {
    code: string;
    minute: number | null;
    extra: number | null;
    awaitingUpdate: boolean;
    homePenalties: number | null;
    awayPenalties: number | null;
    h: number | null;
    a: number | null;
  };
  incidents: Incident[];
  t: T;
}) {
  const { followedMatches, toggleMatch } = useFollows();
  const saved = followedMatches.has(m.id);
  const minute = formatLiveMinute(live.minute, live.extra, m.bcp);
  const presented = presentMatchStatus(live.code, { home: live.h, away: live.a });
  let status: string;
  const tStatus = useTranslations('matchDetail');
  if (live.awaitingUpdate) status = tStatus('awaitingUpdate');
  else if (phase === 'halftime') status = t('board.halfTime');
  else if (presented.kind === 'live')
    status =
      live.code === 'BT'
        ? t('board.breakTime')
        : live.code === 'P'
          ? t('board.penalties')
          : `${t('board.live')}${minute ? ` ${minute}` : ''}`;
  else if (presented.kind === 'scheduled') status = t('board.kickoff');
  else if (presented.labelKey === 'extraTime') status = t('board.afterExtraTime');
  else if (presented.labelKey === 'penalties')
    status =
      live.homePenalties != null && live.awayPenalties != null
        ? t('board.afterPenalties', { score: `${live.homePenalties}–${live.awayPenalties}` })
        : t('board.penalties');
  else if (presented.labelKey === 'fullTime') status = t('board.fullTime');
  else if (presented.labelKey === 'postponed') status = t('board.postponed');
  else if (presented.labelKey === 'cancelled') status = t('board.cancelled');
  else if (presented.labelKey === 'abandoned') status = t('board.abandoned');
  else if (presented.labelKey === 'suspended') status = t('board.suspended');
  else if (presented.labelKey === 'interrupted') status = t('board.interrupted');
  else if (presented.labelKey === 'awarded') status = t('board.awarded');
  else if (presented.labelKey === 'walkover') status = t('board.walkover');
  else status = t('board.tbd');
  const hasScore = phase !== 'upcoming' && live.h != null && live.a != null;
  const team = (side: Side) => {
    const tm = side === 0 ? m.home : m.away;
    const { shown, hidden } = heroScorers(incidents, side);
    return (
      <div className="mc-team">
        <Mark
          src={tm.logo}
          size={112}
          name={tm.name}
          code={tm.code}
          primary={tm.primary}
          secondary={tm.secondary}
          status={tm.logoStatus}
        />
        <strong>
          <TeamName team={tm} />
        </strong>
        <div className="mc-scorers">
          {shown.map((line) => {
            const tags = {
              penalty: t('board.penaltyShort'),
              ownGoal: t('board.ownGoalShort'),
            };
            return (
              <small key={line.key} dir="ltr">
                {`${playerDisplayName(line.player, null, t('events.unknownPlayer'))} `}
                <bdi dir="ltr">{formatHeroScorerMinutes(line, tags)}</bdi>
              </small>
            );
          })}
          {hidden > 0 && (
            <small>
              <a
                href="#events"
                className="mc-more-scorers"
                aria-label={t('board.moreScorersHint', { n: hidden })}
              >
                {t('board.moreScorers', { n: hidden })}
              </a>
            </small>
          )}
        </div>
      </div>
    );
  };
  return (
    <article className="mc-board">
      <div className="mc-kicker">
        {m.competition.href ? (
          <a href={m.competition.href} className="mc-league">
            <Mark src={m.competition.logo} name={m.competition.name} variant="competition" />
            <span>{m.competition.name}</span>
          </a>
        ) : (
          <span className="mc-league">
            <Mark src={m.competition.logo} name={m.competition.name} variant="competition" />
            <span>{m.competition.name}</span>
          </span>
        )}
        {m.roundLabel && <span className="mc-round">{m.roundLabel}</span>}
        <button
          type="button"
          className={`save mc-star${saved ? ' on' : ''}`}
          aria-label={t(saved ? 'board.remove' : 'board.save')}
          aria-pressed={saved}
          onClick={() => toggleMatch(m.id)}
        >
          <NavIcon name="star" />
        </button>
      </div>
      <div className="mc-scoreline">
        {team(0)}
        <div className="mc-score">
          <span className={`mc-phase${phase === 'live' && !live.awaitingUpdate ? ' playing' : ''}`}>
            {status}
          </span>
          <strong>
            {hasScore ? (
              pair(live.h!, live.a!)
            ) : (
              <LocalTime date={m.kickoffIso} locale={m.locale} format="time" />
            )}
          </strong>
        </div>
        {team(1)}
      </div>
      <div className="mc-meta">
        <span>
          <LocalTime date={m.kickoffIso} locale={m.locale} format="kickoff" />
        </span>
        {m.venue && <span>{m.venue}</span>}
      </div>
    </article>
  );
}

// ── Building blocks ──────────────────────────────────────────────────────────────────────

function Section({
  title,
  link,
  children,
}: {
  title: string;
  link?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="mc-section">
      <div className="pl-head">
        <h2>{title}</h2>
        {link && (
          <a href={link.href} className="link">
            {link.label} <NavIcon name="arrow" />
          </a>
        )}
      </div>
      {children}
    </section>
  );
}

function Choices<V extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: Array<[V, string]>;
  value: V;
  onChange: (v: V) => void;
  label: string;
}) {
  // A single option (today: "Match" on the stats tab) is not a useful control.
  // Keep the component for a future half/full split; render nothing until there
  // are at least two periods so the stats card sits flush under the tabs.
  if (items.length < 2) return null;
  return (
    <div className="mc-choices" role="group" aria-label={label}>
      {items.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Upcoming({
  cards,
  label,
  locale,
  today,
  tomorrow,
}: {
  cards: McUpcoming[];
  label: string;
  locale: McMatch['locale'];
  today: string;
  tomorrow: string;
}) {
  if (cards.length === 0) return null;
  return (
    <section className="soon pl-coming" aria-label={label}>
      <div className="upgrid">
        {cards.map((c) => (
          <a key={c.id} href={c.href} className="sooncard">
            <div className="cardtop">
              <LocalTime
                date={c.iso}
                locale={locale}
                format="date"
                todayLabel={today}
                tomorrowLabel={tomorrow}
              />
            </div>
            <div className="upcoming-match">
              <div className="pair">
                {[c.home, c.away].map((tm, i) => (
                  <div key={i} className="teamline">
                    <Mark
                      src={tm.logo}
                      name={tm.name}
                      code={tm.code}
                      primary={tm.primary}
                      secondary={tm.secondary}
                      status={tm.logoStatus}
                    />
                    <bdi>{tm.name}</bdi>
                  </div>
                ))}
              </div>
              <LocalTime date={c.iso} locale={locale} format="time" className="when" />
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

// ── Events ───────────────────────────────────────────────────────────────────────────────

type FeedItem =
  | { type: 'incident'; inc: Incident }
  | { type: 'break'; key: string; label: string; score: [number, number] | null };

function incidentLabel(i: Incident, t: T, teamName: string): { label: string; extra: string } {
  switch (i.kind) {
    case 'goal':
      return i.assist
        ? { label: t('events.goal'), extra: `${t('events.assist')} · ${i.assist}` }
        : { label: t('events.goal'), extra: teamName };
    case 'penaltyGoal':
      return { label: t('events.penaltyGoal'), extra: teamName };
    case 'ownGoal':
      return { label: t('events.ownGoal'), extra: teamName };
    case 'missedPenalty':
      return { label: t('events.missedPenalty'), extra: teamName };
    case 'yellow':
      return { label: t('events.yellow'), extra: teamName };
    case 'secondYellow':
      return { label: t('events.secondYellow'), extra: teamName };
    case 'red':
      return { label: t('events.red'), extra: teamName };
    case 'var':
      return { label: 'VAR', extra: i.detail ?? t('events.var') };
    default:
      return { label: t('events.sub'), extra: teamName };
  }
}

function IncidentRow({ i, m, t }: { i: Incident; m: McMatch; t: T }) {
  const team = i.side === 0 ? m.home : m.away;
  const min = <bdi>{minuteText(i)}</bdi>;
  const who = (name: string | null) => playerDisplayName(name, null, t('events.unknownPlayer'));
  if (i.kind === 'sub') {
    return (
      <li className="mc-incident">
        {min}
        <span className="mc-symbol" aria-hidden="true" />
        <span className="mc-event-name mc-sub-pair">
          <strong>
            <EventIcon kind="on" className="mc-incident-icon" />
            <span className="sr">{t('events.on')} </span>
            {who(i.inName)}
          </strong>
          <small>
            <EventIcon kind="off" className="mc-incident-icon" />
            <span className="sr">{t('events.off')} </span>
            {`${who(i.outName)} · ${t('events.sub')}`}
          </small>
        </span>
        <b />
        <Mark
          src={team.logo}
          size={36}
          name={team.name}
          code={'code' in team ? team.code : undefined}
          primary={'primary' in team ? team.primary : undefined}
          secondary={'secondary' in team ? team.secondary : undefined}
        />
      </li>
    );
  }
  const { label, extra } = incidentLabel(i, t, team.name);
  const symbol =
    i.kind === 'var' ? (
      <span className="mc-var">VAR</span>
    ) : isGoal(i.kind) ? (
      <EventIcon kind="goal" className="mc-incident-icon" />
    ) : i.kind === 'yellow' ? (
      <EventIcon kind="yellow" className="mc-incident-icon" />
    ) : i.kind === 'red' || i.kind === 'secondYellow' ? (
      <EventIcon kind="red" className="mc-incident-icon" />
    ) : null;
  return (
    <li className="mc-incident">
      {min}
      <span className="mc-symbol" aria-hidden="true">
        {symbol}
      </span>
      <span className="mc-event-name">
        <strong>{who(i.player)}</strong>
        <small>{`${label} · ${extra}`}</small>
      </span>
      <b className="mc-miniscore">{i.score ? pair(i.score[0], i.score[1]) : null}</b>
      <Mark
        src={team.logo}
        size={36}
        name={team.name}
        code={'code' in team ? team.code : undefined}
        primary={'primary' in team ? team.primary : undefined}
        secondary={'secondary' in team ? team.secondary : undefined}
      />
    </li>
  );
}

function Feed({ items, m, t, empty }: { items: FeedItem[]; m: McMatch; t: T; empty: string }) {
  return (
    <ol className="mc-feed">
      {items.length === 0 ? (
        <li className="mc-empty">{empty}</li>
      ) : (
        items.map((it) =>
          it.type === 'break' ? (
            <li key={it.key} className="mc-break">
              {it.label}
              {it.score ? <> · {pair(it.score[0], it.score[1])}</> : null}
            </li>
          ) : (
            <IncidentRow key={it.inc.key} i={it.inc} m={m} t={t} />
          ),
        )
      )}
    </ol>
  );
}

/** Newest first, with the template's Half-time / Full-time rows and Kick-off at the bottom. */
function fullFeed(
  incidents: Incident[],
  m: McMatch,
  phase: Phase,
  code: string,
  score: [number, number] | null,
  t: T,
): FeedItem[] {
  const items: FeedItem[] = [];
  const pastHalf =
    phase === 'halftime' ||
    phase === 'finished' ||
    (phase === 'live' && code !== '1H') ||
    (phase === 'interrupted' && incidents.some((i) => i.minute > 45));
  let htAdded = false;
  const htScore = (): [number, number] | null => {
    if (m.homeScoreHt != null && m.awayScoreHt != null) return [m.homeScoreHt, m.awayScoreHt];
    const first = incidents.filter((i) => isGoal(i.kind) && i.minute <= 45);
    return [first.filter((i) => i.side === 0).length, first.filter((i) => i.side === 1).length];
  };
  for (const inc of incidents) {
    if (pastHalf && !htAdded && inc.minute > 45) {
      items.push({ type: 'break', key: 'ht', label: t('events.halfTime'), score: htScore() });
      htAdded = true;
    }
    items.push({ type: 'incident', inc });
  }
  if (pastHalf && !htAdded)
    items.push({ type: 'break', key: 'ht', label: t('events.halfTime'), score: htScore() });
  if (phase === 'finished')
    items.push({ type: 'break', key: 'ft', label: t('events.fullTime'), score });
  items.reverse();
  if (phase !== 'upcoming')
    items.push({ type: 'break', key: 'ko', label: t('events.kickOff'), score: null });
  return items;
}

// ── Stats ────────────────────────────────────────────────────────────────────────────────

/**
 * Comparison bar: the side with the higher value is green, the other grey; a tie is grey on both
 * sides (no leader). Home is the first segment, so it sits on the right in Arabic.
 */
function Bar({ share }: { share: number }) {
  const lead = share > 50 ? 'home' : share < 50 ? 'away' : 'tie';
  return (
    <div className="mc-bar" data-lead={lead} aria-hidden="true">
      {share > 0 && <i className="mc-bar-home" style={{ width: `${share}%` }} />}
      {share < 100 && <i className="mc-bar-away" />}
    </div>
  );
}

function MetricRow({ row, t, label }: { row: Metric; t: T; label?: string }) {
  return (
    <div className="mc-metric">
      <div>
        <bdi>{row.homeText}</bdi>
        <span>{label ?? t(`stats.${row.key}`)}</span>
        <bdi>{row.awayText}</bdi>
      </div>
      {row.share != null && <Bar share={row.share} />}
    </div>
  );
}

function StatCard({
  m,
  rows,
  grouped,
  t,
}: {
  m: McMatch;
  rows: Map<MetricKey, Metric>;
  grouped: boolean;
  t: T;
}) {
  return (
    <div className="mc-statcard">
      <div className="mc-cols">
        {[m.home, m.away].map((tm) => (
          <span key={tm.id}>
            <Mark
              src={tm.logo}
              size={36}
              name={tm.name}
              code={tm.code}
              primary={tm.primary}
              secondary={tm.secondary}
              status={tm.logoStatus}
            />
            <bdi>{tm.name}</bdi>
          </span>
        ))}
      </div>
      {grouped
        ? METRIC_GROUPS.map((g) => {
            const list = g.keys.map((k) => rows.get(k)).filter((r): r is Metric => !!r);
            if (list.length === 0) return null;
            return (
              <div key={g.id}>
                <h3>{t(`stats.${g.id}`)}</h3>
                {list.map((r) => (
                  <MetricRow key={r.key} row={r} t={t} />
                ))}
              </div>
            );
          })
        : KEY_METRICS.map((k) => rows.get(k))
            .filter((r): r is Metric => !!r)
            .map((r) => (
              <MetricRow
                key={r.key}
                row={r}
                t={t}
                label={r.key === 'shots' ? t('overview.totalShots') : undefined}
              />
            ))}
    </div>
  );
}

// ── Overview: summary and match details ──────────────────────────────────────────────────

/**
 * Two fixed single lines, one per team: goals from shots (and on target). The CSS keeps the card
 * at exactly two lines (see .mc-summary): the team name ellipsises, the clause never wraps.
 */
function Summary({
  lines,
  title,
}: {
  lines: NonNullable<ReturnType<typeof matchSummary>>;
  title: string;
}) {
  return (
    <Section title={title}>
      <div className="mc-sumcard">
        <ul className="mc-summary">
          {lines.map((l, i) => (
            <li key={i} className="mc-sum-line">
              <span className="mc-sum-team">
                <bdi>{l.team}</bdi>
              </span>
              <span className="mc-sum-stat">{l.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

/** Desktop-only card in the right-hand column (hidden on phones, where the board has these). */
function MatchDetails({ m, t }: { m: McMatch; t: T }) {
  const rows: Array<[string, ReactNode]> = [
    [t('details.competition'), m.competition.name],
    ...(m.roundLabel ? ([[t('details.round'), m.roundLabel]] as Array<[string, ReactNode]>) : []),
    [
      t('details.date'),
      <LocalTime
        key="date"
        date={m.kickoffIso}
        locale={m.locale}
        format="date"
        dateOptions={{ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }}
      />,
    ],
    ...(m.venue ? ([[t('details.venue'), m.venue]] as Array<[string, ReactNode]>) : []),
  ];
  return (
    <section className="mc-section mc-details">
      <div className="pl-head">
        <h2>{t('details.title')}</h2>
      </div>
      <dl className="mc-detailcard">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// ── Table ────────────────────────────────────────────────────────────────────────────────

function Standings({
  m,
  table,
  live,
  scope,
  t,
}: {
  m: McMatch;
  table: McTable;
  live: LiveFixture[];
  scope: TableScope;
  t: T;
}) {
  const tLeague = useTranslations('leaguePage');
  const provisional =
    scope === 'overall' && table.standings
      ? overlayLiveStandings(
          table.standings,
          live.map((f) => ({
            ...f,
            id: f.fixtureId,
            statusCode: f.statusCode ?? 'LIVE',
          })),
        ).rows
      : null;
  const byTeam = new Map(table.base.map((team) => [team.teamId, team]));
  const liveScores = new Map<number, [number, number]>();
  for (const f of live) {
    if (f.pendingFinal) continue;
    liveScores.set(f.homeTeamId, [f.homeScore, f.awayScore]);
    liveScores.set(f.awayTeamId, [f.awayScore, f.homeScore]);
  }
  const rows = provisional
    ? provisional.flatMap((row) => {
        const team = row.teamId == null ? undefined : byTeam.get(row.teamId);
        return team
          ? [
              {
                ...team,
                ...row,
                teamId: team.teamId,
                goalDiff: row.goalDiff ?? 0,
                live: liveScores.get(team.teamId) ?? null,
              },
            ]
          : [];
      })
    : tableRows(table.base, table.results, live, scope).map((row, i) => ({ ...row, rank: i + 1 }));
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  return (
    <div className="standings">
      <table
        className="stand-table"
        aria-label={`${t('table.standings')} · ${t(`table.${scope}`)}`}
      >
        {provisional?.some((row) => row.provisional) && (
          <caption>{tLeague('provisionalStandings')}</caption>
        )}
        <colgroup>
          <col className="rank-col" />
          <col />
          <col className="number-col" />
          <col className="goal-col" />
          <col className="pts-col" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">{t('table.club')}</th>
            <th scope="col">
              <abbr title={t('table.played')}>{t('table.shortP')}</abbr>
            </th>
            <th scope="col">
              <abbr title={t('table.gd')}>{t('table.shortGD')}</abbr>
            </th>
            <th scope="col">
              <abbr title={t('table.points')}>{t('table.shortPts')}</abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.teamId}
              aria-current={r.teamId === m.home.id || r.teamId === m.away.id ? 'true' : undefined}
            >
              <td>{r.rank}</td>
              <th scope="row">
                <span className="standing-team">
                  <Mark src={r.logo} name={r.name} />
                  <bdi className="standing-name">
                    {r.href ? <a href={r.href}>{r.name}</a> : r.name}
                  </bdi>
                  {r.live && (
                    <>
                      {' '}
                      <span className="standing-live">
                        {t('table.live')} <bdi dir="ltr">{r.live.join('-')}</bdi>
                      </span>
                    </>
                  )}
                </span>
              </th>
              <td>{r.played}</td>
              <td>
                <bdi>{sign(r.goalDiff)}</bdi>
              </td>
              <td className="standing-pts">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Tabs ─────────────────────────────────────────────────────────────────────────────────

function initScript(ids: TabId[]) {
  return `(function(){try{var r=document.currentScript.parentElement;var h=location.hash.slice(1);var a=${JSON.stringify(
    ALIASES,
  )};h=a[h]||h;if(${JSON.stringify(ids)}.indexOf(h)>0)r.setAttribute('data-tab',h);}catch(e){}})();`;
}

function Panel({ id, children }: { id: TabId; children: ReactNode }) {
  return (
    <section id={id} data-mc-panel={id} aria-labelledby={`mc-tab-${id}`} tabIndex={-1}>
      {children}
    </section>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────────────────

export interface MatchCentreProps {
  match: McMatch;
  upcoming: McUpcoming[];
  table: McTable | null;
}

export function MatchCentre({ match: m, upcoming, table }: MatchCentreProps) {
  const t = useTranslations('matchCentre');
  const liveCtx = useLiveMatch();
  const tStatus = useTranslations('matchDetail');
  const patches = useLiveFixtures(Boolean(table));
  const code = liveCtx?.statusCode ?? m.statusCode;
  const live = {
    code,
    awaitingUpdate: liveCtx?.awaitingUpdate ?? false,
    homePenalties: liveCtx ? liveCtx.homeScorePen : m.homeScorePen,
    awayPenalties: liveCtx ? liveCtx.awayScorePen : m.awayScorePen,
    minute: liveCtx ? liveCtx.minute : m.minute,
    extra: liveCtx ? liveCtx.extraMinute : m.extraMinute,
    h: liveCtx ? liveCtx.homeScore : m.homeScore,
    a: liveCtx ? liveCtx.awayScore : m.awayScore,
  };
  const phase = phaseOf(code, live.h, live.a);
  const started = phase !== 'upcoming';
  const data = useCentreData(String(m.id), m.coverage, started);
  // One id space for both teams, shared by the event list and the pitch.
  const lineups = useMemo(() => keyLineups(data.lineups), [data.lineups]);
  const incidents = useMemo(
    () => buildIncidents(data.events, m.home.id, lineups, m.locale),
    [data.events, lineups, m.home.id, m.locale],
  );
  const statsBy = (id: number): MatchTeamStats | null =>
    data.teamStats.find((s) => s.teamId === id) ?? null;
  const metrics = new Map<MetricKey, Metric>();
  for (const g of METRIC_GROUPS)
    for (const k of g.keys) {
      const r = metric(
        k,
        { home: statsBy(m.home.id), away: statsBy(m.away.id) },
        data.events.length > 0 ? incidents : null,
        m.bcp,
      );
      if (r) metrics.set(k, r);
    }
  const hasFeedStats = [...metrics.keys()].some((k) => k !== 'yellow' && k !== 'reds');
  const lineupFor = (id: number): MatchLineup | null =>
    lineups.find((l) => l.teamId === id) ?? null;
  const homeLineup = lineupFor(m.home.id);
  const awayLineup = lineupFor(m.away.id);
  const lineupState = computeLineupState(lineups);
  const hasLineups = lineupState !== 'none';
  const played =
    phase === 'live' ||
    phase === 'halftime' ||
    phase === 'finished' ||
    (phase === 'interrupted' && (incidents.length > 0 || live.h != null));

  const tabs: TabId[] = played
    ? [
        'overview',
        'events',
        ...(hasFeedStats ? (['stats'] as const) : []),
        ...(hasLineups ? (['lineups'] as const) : []),
        ...(table ? (['table'] as const) : []),
      ]
    : [
        'overview',
        ...(hasLineups ? (['lineups'] as const) : []),
        ...(table ? (['table'] as const) : []),
      ];

  const [active, setActive] = useState<TabId>('overview');
  const rootRef = useRef<HTMLDivElement>(null);
  const tabKey = tabs.join('|');
  const resolve = useCallback(
    (hash: string): TabId | null => {
      const h = (ALIASES[hash] ?? hash) as TabId;
      return tabKey.split('|').includes(h) ? h : null;
    },
    [tabKey],
  );
  useLayoutEffect(() => {
    const sync = () => {
      const id = resolve(window.location.hash.slice(1));
      setActive(id ?? 'overview');
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [resolve]);
  useLayoutEffect(() => {
    rootRef.current?.setAttribute('data-tab', active);
  }, [active]);
  const select = (id: TabId) => {
    setActive(id);
    if (window.location.hash.slice(1) !== id)
      window.history.replaceState(window.history.state, '', `#${id}`);
    const top = rootRef.current?.querySelector('.pl-tabs');
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' });
  };
  // Plain hash links: the hashchange listener above switches the panel.
  const tabLink = (id: TabId, label: string) => ({ href: `#${id}`, label });

  const [filter, setFilter] = useState<IncidentFilter>('all');
  const [scope, setScope] = useState<TableScope>('overall');

  const score: [number, number] | null = live.h != null && live.a != null ? [live.h, live.a] : null;
  const allItems = fullFeed(incidents, m, phase, code, score, t);
  const filtered =
    filter === 'all'
      ? allItems
      : allItems.filter((it) => it.type === 'incident' && incidentFilter(it.inc.kind) === filter);
  // Key moments: goals, reds, missed penalties and VAR overturns; newest first, at most 8.
  const momentIncidents = keyMomentIncidents(incidents);
  const moments: FeedItem[] = momentIncidents.map((inc) => ({ type: 'incident', inc }));
  // "All events" whenever the Events tab holds something the block does not list.
  const hasOtherEvents = incidents.length > momentIncidents.length;
  // Summary card only after a real finished result; hidden while upcoming, live, at HT or
  // interrupted (PST / SUSP / INT / CANC / ABD), and for a finish code without both scores.
  const summaryState = summaryStateForPhase(phase);
  const homeStats = statsBy(m.home.id);
  const awayStats = statsBy(m.away.id);
  const summaryLines = matchSummary({
    state: summaryState,
    locale: m.locale,
    home: m.home.name,
    away: m.away.name,
    homeGoals: live.h,
    awayGoals: live.a,
    stats: homeStats && awayStats ? { home: homeStats.stats, away: awayStats.stats } : null,
  });

  // Replace all fixtures in this competition/edition, including other matches in the group.
  const liveById = new Map(table?.live.map((f) => [f.fixtureId, f]));
  const tablePlayed = new Map(table?.base.map((row) => [row.teamId, row.played]));
  for (const patch of patches.values()) {
    if (
      patch.competitionId !== m.competitionId ||
      patch.seasonYear !== m.seasonYear ||
      patch.homeTeamId == null ||
      patch.awayTeamId == null ||
      !tablePlayed.has(patch.homeTeamId) ||
      !tablePlayed.has(patch.awayTeamId) ||
      !isStandingsFixture(m.competitionId, m.seasonYear, patch.round)
    )
      continue;
    const pendingFinal = isPendingFinal(
      patch,
      tablePlayed.get(patch.homeTeamId)!,
      tablePlayed.get(patch.awayTeamId)!,
    );
    if (
      (isLive(patch.statusCode) || pendingFinal) &&
      patch.homeScore != null &&
      patch.awayScore != null
    ) {
      liveById.set(patch.id, {
        fixtureId: patch.id,
        homeTeamId: patch.homeTeamId,
        awayTeamId: patch.awayTeamId,
        homeScore: patch.homeScore,
        awayScore: patch.awayScore,
        pendingFinal,
        round: patch.round,
        statusCode: patch.statusCode,
        standingHomePlayed: patch.standingHomePlayed,
        standingAwayPlayed: patch.standingAwayPlayed,
      });
    } else {
      liveById.delete(patch.id);
    }
  }
  const liveFixtures = [...liveById.values()];
  const tableState = liveFixtures.some((f) => !f.pendingFinal)
    ? t('overview.liveTable')
    : played
      ? t('overview.resultTable')
      : t('overview.preTable');

  const rail = (extra?: ReactNode) => (
    <aside className="mc-rail">
      <Upcoming
        cards={upcoming}
        label={t('upcoming.label')}
        locale={m.locale}
        today={t('upcoming.today')}
        tomorrow={t('upcoming.tomorrow')}
      />
      {extra}
    </aside>
  );
  const frame = (main: ReactNode, extra?: ReactNode) => (
    <div className="mc-grid">
      <div className="mc-main">{main}</div>
      {rail(extra)}
    </div>
  );
  const hasKeyRows = KEY_METRICS.some((k) => metrics.has(k));
  const keyStats = hasKeyRows ? (
    <Section
      title={t('overview.keyStats')}
      link={tabs.includes('stats') ? tabLink('stats', t('overview.allStats')) : undefined}
    >
      <StatCard m={m} rows={metrics} grouped={false} t={t} />
    </Section>
  ) : null;
  const standingsBlock = (title: string) =>
    table ? (
      <Section title={title}>
        <Standings m={m} table={table} live={liveFixtures} scope="overall" t={t} />
      </Section>
    ) : null;

  const labels: Record<TabId, string> = {
    overview: t('tabs.overview'),
    events: t('tabs.events'),
    stats: t('tabs.stats'),
    lineups: t('tabs.lineups'),
    table: t('tabs.table'),
  };

  return (
    <div
      ref={rootRef}
      className="pl-page pl-match mc-page"
      data-tab={active}
      data-lineup-state={lineupState}
      suppressHydrationWarning
    >
      <script dangerouslySetInnerHTML={{ __html: initScript(tabs) }} />
      <h1 className="sr">{m.h1}</h1>
      <Board m={m} phase={phase} live={live} incidents={incidents} t={t} />
      <nav className="pl-tabs" aria-label={m.competition.name}>
        {tabs.map((id) => (
          <a
            key={id}
            id={`mc-tab-${id}`}
            href={`#${id}`}
            className="pl-tab"
            data-mc-tab={id}
            aria-current={active === id ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              select(id);
            }}
          >
            {labels[id]}
          </a>
        ))}
      </nav>

      <Panel id="overview">
        {played
          ? frame(
              <>
                {summaryLines && (
                  <Summary
                    lines={summaryLines}
                    title={t(`overview.${summaryTitleKey(summaryState)}`)}
                  />
                )}
                {keyStats}
                <Section
                  title={t('overview.moments')}
                  link={
                    tabs.includes('events') && hasOtherEvents
                      ? tabLink('events', t('overview.allEvents'))
                      : undefined
                  }
                >
                  <Feed
                    items={moments}
                    m={m}
                    t={t}
                    empty={
                      incidents.length === 0 ? t('overview.noEvents') : t('overview.noMoments')
                    }
                  />
                </Section>
              </>,
              <MatchDetails m={m} t={t} />,
            )
          : frame(
              <>
                {hasLineups && homeLineup && awayLineup && (
                  <Section
                    title={t('overview.confirmed')}
                    link={tabLink('lineups', t('overview.lineups'))}
                  >
                    <div className="mc-lineup-link">
                      {[
                        [m.home, homeLineup],
                        [m.away, awayLineup],
                      ].map(([tm, l]) => (
                        <span key={(tm as McTeam).id}>
                          <Mark
                            src={(tm as McTeam).logo}
                            name={(tm as McTeam).name}
                            code={(tm as McTeam).code}
                            primary={(tm as McTeam).primary}
                            secondary={(tm as McTeam).secondary}
                            status={(tm as McTeam).logoStatus}
                          />
                          {(tm as McTeam).name} <bdi>{(l as MatchLineup).formation ?? ''}</bdi>
                        </span>
                      ))}
                    </div>
                  </Section>
                )}
                {lineupState === 'none' && (
                  <p className="mc-lineups-unavailable" dir="auto">
                    {t('overview.lineupsUnavailable')}
                  </p>
                )}
                {standingsBlock(t('overview.preTable'))}
              </>,
            )}
      </Panel>

      {tabs.includes('events') && (
        <Panel id="events">
          {frame(
            <>
              <Choices
                items={[
                  ['all', t('events.all')],
                  ['goals', t('events.goals')],
                  ['cards', t('events.cards')],
                  ['sub', t('events.sub')],
                ]}
                value={filter}
                onChange={setFilter}
                label={t('events.label')}
              />
              <Feed
                items={filtered}
                m={m}
                t={t}
                empty={
                  liveCtx?.scoreRevision !== liveCtx?.eventsRevision
                    ? tStatus('awaitingUpdate')
                    : t('events.neutral')
                }
              />
            </>,
            keyStats,
          )}
        </Panel>
      )}

      {tabs.includes('stats') && (
        <Panel id="stats">
          {frame(
            <>
              <Choices
                items={[['match', t('stats.match')]]}
                value="match"
                onChange={() => {}}
                label={t('stats.label')}
              />
              <StatCard m={m} rows={metrics} grouped t={t} />
            </>,
          )}
        </Panel>
      )}

      {tabs.includes('lineups') && homeLineup && awayLineup && (
        <Panel id="lineups">
          <section className="mc-lineups" data-lineup-state={lineupState}>
            <div className="mc-tactics">
              <div className="mc-linebody">
                <Lineups
                  m={m}
                  phase={phase}
                  lineups={[homeLineup, awayLineup]}
                  incidents={incidents}
                  state={lineupState}
                />
              </div>
              {rail()}
            </div>
          </section>
        </Panel>
      )}

      {tabs.includes('table') && table && (
        <Panel id="table">
          {frame(
            <section>
              <div className="mc-table-controls">
                <div className="pl-controls" role="group" aria-label={t('table.scope')}>
                  {(['overall', 'home', 'away'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={scope === s}
                      onClick={() => setScope(s)}
                    >
                      {t(`table.${s}`)}
                    </button>
                  ))}
                </div>
                <small className="mc-table-state">{tableState}</small>
              </div>
              <Standings m={m} table={table} live={liveFixtures} scope={scope} t={t} />
            </section>,
          )}
        </Panel>
      )}
    </div>
  );
}
