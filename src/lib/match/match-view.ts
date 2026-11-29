/**
 * Pure view helpers for the match page (header, Overview, Events, Stats, Line-ups, Table).
 * No React, no clock reads: everything is derived from the props passed in, so the same
 * output renders on the server and the client.
 */
import type {
  LineupPlayer,
  MatchEvent,
  MatchTeamStats,
  StatEntry,
} from '@/lib/db/queries/match-detail';
import type { MatchDisplayPhase } from '@/lib/match-status';

// ── Events ──────────────────────────────────────────────────────────────────

export type EventKind =
  | 'goal'
  | 'penaltyGoal'
  | 'ownGoal'
  | 'missedPenalty'
  | 'yellowCard'
  | 'secondYellow'
  | 'redCard'
  | 'substitution'
  | 'var'
  | 'other';

export type EventFilter = 'all' | 'goals' | 'cards' | 'subs';

export function eventKind(e: Pick<MatchEvent, 'type' | 'detail'>): EventKind {
  const type = (e.type ?? '').toLowerCase();
  const detail = (e.detail ?? '').toLowerCase();
  if (type === 'goal') {
    if (detail.includes('missed')) return 'missedPenalty';
    if (detail.includes('own goal')) return 'ownGoal';
    if (detail.includes('penalty')) return 'penaltyGoal';
    return 'goal';
  }
  if (type === 'card') {
    if (detail.includes('second yellow')) return 'secondYellow';
    if (detail.includes('red')) return 'redCard';
    return 'yellowCard';
  }
  if (type === 'subst') return 'substitution';
  if (type === 'var') return 'var';
  return 'other';
}

export const isGoalKind = (k: EventKind) => k === 'goal' || k === 'penaltyGoal' || k === 'ownGoal';
export const isCardKind = (k: EventKind) =>
  k === 'yellowCard' || k === 'secondYellow' || k === 'redCard';

/** Which filter chip(s) an event belongs to (besides "all"). */
export function eventGroup(k: EventKind): EventFilter | null {
  if (isGoalKind(k) || k === 'missedPenalty') return 'goals';
  if (isCardKind(k)) return 'cards';
  if (k === 'substitution') return 'subs';
  return null;
}

/** Shoot-out kicks are logged as goal events; they never change the match score. */
export const isShootout = (e: Pick<MatchEvent, 'comments'>) => /shoot-?out/i.test(e.comments ?? '');

/** Minute sort key: 45+2 sorts after 45 and before 46. */
export const minuteKey = (e: Pick<MatchEvent, 'minute' | 'extraMinute'>) =>
  e.minute * 100 + (e.extraMinute ?? 0);

export function minuteLabel(e: Pick<MatchEvent, 'minute' | 'extraMinute'>): string {
  return e.extraMinute ? `${e.minute}+${e.extraMinute}′` : `${e.minute}′`;
}

/** Events in chronological order (stable for equal minutes: feed order). */
export function chronological<T extends Pick<MatchEvent, 'minute' | 'extraMinute'>>(
  events: T[],
): T[] {
  return events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => minuteKey(a.e) - minuteKey(b.e) || a.i - b.i)
    .map((x) => x.e);
}

/**
 * Running score after each goal, keyed by event id. The feed puts an own goal on the team that
 * is credited with it (checked against final scores), so every goal counts for `event.teamId`.
 */
export function runningScores(
  events: MatchEvent[],
  homeTeamId: number,
): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  let h = 0;
  let a = 0;
  for (const e of chronological(events)) {
    if (!isGoalKind(eventKind(e)) || isShootout(e)) continue;
    if (e.teamId === homeTeamId) h++;
    else a++;
    out.set(e.id, [h, a]);
  }
  return out;
}

/**
 * VAR decisions that change what happened on the pitch (the feed's `detail`). Confirmations and
 * reviews that kept the on-pitch decision ("Goal confirmed", "Penalty confirmed", "Card reviewed",
 * "Card upgrade confirmed", "Red card confirmed") are noise on the Overview and stay on Events.
 */
export function isVarOverturn(detail: string | null | undefined): boolean {
  const d = (detail ?? '').trim().toLowerCase();
  if (!d || /confirmed|reviewed/.test(d)) return false;
  return /cancel|disallow|penalty awarded|card upgrade|original decision/.test(d);
}

/** Most key moments the Overview lists; "All events" covers the rest. */
export const KEY_MOMENT_CAP = 8;

/**
 * Key moments: goals (penalties and own goals included), red cards (a second yellow arrives from
 * the feed as a red), missed penalties and VAR overturns. No yellows, no substitutions.
 * Newest first, at most `cap`.
 */
export function isKeyMomentKind(kind: EventKind, detail?: string | null): boolean {
  if (isGoalKind(kind) || kind === 'missedPenalty') return true;
  if (kind === 'redCard' || kind === 'secondYellow') return true;
  return kind === 'var' && isVarOverturn(detail);
}

export function keyMoments(events: MatchEvent[], cap: number = KEY_MOMENT_CAP): MatchEvent[] {
  return chronological(events)
    .filter((e) => !isShootout(e) && isKeyMomentKind(eventKind(e), e.detail))
    .reverse()
    .slice(0, cap);
}

// ── Stats ───────────────────────────────────────────────────────────────────

export type StatKey =
  | 'xg'
  | 'totalShots'
  | 'shotsOnTarget'
  | 'shotsOffTarget'
  | 'blockedShots'
  | 'shotsInsideBox'
  | 'shotsOutsideBox'
  | 'corners'
  | 'possession'
  | 'totalPasses'
  | 'accuratePasses'
  | 'passAccuracy'
  | 'saves'
  | 'fouls'
  | 'offsides'
  | 'yellowCards'
  | 'redCards';

const FEED_TYPE: Record<StatKey, string[]> = {
  xg: ['expected_goals', 'Expected Goals', 'expected goals'],
  totalShots: ['Total Shots'],
  shotsOnTarget: ['Shots on Goal'],
  shotsOffTarget: ['Shots off Goal'],
  blockedShots: ['Blocked Shots'],
  shotsInsideBox: ['Shots insidebox'],
  shotsOutsideBox: ['Shots outsidebox'],
  corners: ['Corner Kicks'],
  possession: ['Ball Possession'],
  totalPasses: ['Total passes'],
  accuratePasses: ['Passes accurate'],
  passAccuracy: ['Passes %'],
  saves: ['Goalkeeper Saves'],
  fouls: ['Fouls'],
  offsides: ['Offsides'],
  yellowCards: ['Yellow Cards'],
  redCards: ['Red Cards'],
};

/** Numeric value of a feed stat ("60%" → 60, "1.54" → 1.54); null when absent. */
export function statNumber(stats: StatEntry[], key: StatKey): number | null {
  for (const type of FEED_TYPE[key]) {
    const v = stats.find((s) => s.type === type)?.value;
    if (v == null || v === '') continue;
    const n = typeof v === 'number' ? v : parseFloat(String(v).replace('%', ''));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export interface StatRow {
  key: StatKey;
  home: number;
  away: number;
  /** Displayed values ("60%", "1.54", "12"). */
  homeText: string;
  awayText: string;
  /** Home share of the bar, 0..1 (0.5 when both are 0). */
  homeShare: number;
  bar: boolean;
}

function fmt(key: StatKey, n: number): string {
  if (key === 'possession' || key === 'passAccuracy') return `${Math.round(n)}%`;
  if (key === 'xg') return n.toFixed(2);
  return String(Math.round(n));
}

/**
 * A stat row for both teams. Hidden (null) when neither team has the value. Counting stats
 * that are missing for one side count as 0 (the feed omits zero values); xG and the ratios do
 * not, because a missing xG is not 0.
 */
export function statRow(
  home: StatEntry[],
  away: StatEntry[],
  key: StatKey,
  bar: boolean,
): StatRow | null {
  let h = statNumber(home, key);
  let a = statNumber(away, key);
  if (key === 'passAccuracy') {
    // Derive from accurate/total when the feed left the percentage out.
    const derive = (s: StatEntry[]) => {
      const acc = statNumber(s, 'accuratePasses');
      const tot = statNumber(s, 'totalPasses');
      return acc != null && tot ? (acc / tot) * 100 : null;
    };
    h ??= derive(home);
    a ??= derive(away);
  }
  if (h == null && a == null) return null;
  const strict = key === 'xg' || key === 'possession' || key === 'passAccuracy';
  if (strict && (h == null || a == null)) return null;
  const hv = h ?? 0;
  const av = a ?? 0;
  const total = hv + av;
  return {
    key,
    home: hv,
    away: av,
    homeText: fmt(key, hv),
    awayText: fmt(key, av),
    homeShare: total > 0 ? hv / total : 0.5,
    bar,
  };
}

export const KEY_STATS: StatKey[] = ['xg', 'totalShots', 'shotsOnTarget', 'possession'];

/** The mockup's Match statistics rows: Attack (bars) and Passing (plain), nothing else. */
export const STAT_GROUPS: Array<{
  id: 'attack' | 'passing';
  rows: Array<[StatKey, boolean]>;
}> = [
  {
    id: 'attack',
    rows: [
      ['xg', true],
      ['totalShots', true],
      ['shotsOnTarget', true],
      ['corners', true],
    ],
  },
  {
    id: 'passing',
    rows: [
      ['possession', false],
      ['totalPasses', false],
      ['accuratePasses', false],
    ],
  },
];

export function statGroups(home: MatchTeamStats, away: MatchTeamStats) {
  return STAT_GROUPS.map((g) => ({
    id: g.id,
    rows: g.rows
      .map(([key, bar]) => statRow(home.stats, away.stats, key, bar))
      .filter((r): r is StatRow => r != null),
  })).filter((g) => g.rows.length > 0);
}

export function keyStatRows(home: MatchTeamStats, away: MatchTeamStats): StatRow[] {
  return KEY_STATS.map((k) => statRow(home.stats, away.stats, k, true)).filter(
    (r): r is StatRow => r != null,
  );
}

// ── Line-ups ────────────────────────────────────────────────────────────────

export interface PitchSpot {
  player: LineupPlayer;
  /** 0..100 from the left edge. */
  x: number;
  /** 0..100 from the top edge; the goalkeeper is at the bottom, attackers at the top. */
  y: number;
  isKeeper: boolean;
}

function parseGrid(grid: string | null): { line: number; col: number } | null {
  const m = /^(\d+):(\d+)$/.exec(grid ?? '');
  return m ? { line: Number(m[1]), col: Number(m[2]) } : null;
}

export function parseFormation(formation: string | null): number[] {
  return (formation ?? '')
    .split('-')
    .map((s) => parseInt(s, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
}

/**
 * Vertical pitch positions for one team's starters. Uses the feed's "line:column" grid when every
 * starter has one (line 1 = goalkeeper), otherwise lays the XI out by the formation string in the
 * feed's player order. Returns [] when neither is usable.
 */
export function pitchSpots(starters: LineupPlayer[], formation: string | null): PitchSpot[] {
  const grids = starters.map((p) => parseGrid(p.grid));
  let placed: Array<{ p: LineupPlayer; line: number; col: number }>;
  if (starters.length > 0 && grids.every(Boolean)) {
    placed = starters.map((p, i) => ({ p, line: grids[i]!.line, col: grids[i]!.col }));
  } else {
    const rows = parseFormation(formation);
    if (rows.reduce((s, n) => s + n, 0) + 1 !== starters.length) return [];
    placed = [];
    let i = 0;
    placed.push({ p: starters[i++], line: 1, col: 1 });
    rows.forEach((count, r) => {
      for (let c = 1; c <= count; c++) placed.push({ p: starters[i++], line: r + 2, col: c });
    });
  }
  const lines = Math.max(...placed.map((s) => s.line));
  const colsIn = new Map<number, number>();
  for (const s of placed) colsIn.set(s.line, Math.max(colsIn.get(s.line) ?? 0, s.col));
  return placed.map(({ p, line, col }) => {
    const cols = colsIn.get(line) ?? 1;
    // As in the mockup: goalkeeper at 91% from the top (inside the box), the furthest line at 12%;
    // three or more players spread to the touchlines, a pair sits at the thirds.
    const y = lines > 1 ? 91 - ((line - 1) / (lines - 1)) * 79 : 50;
    const x = (cols <= 2 ? col / (cols + 1) : (col - 0.5) / cols) * 100;
    return { player: p, x, y, isKeeper: line === 1 };
  });
}

/** "A. Maitland-Niles" → "Maitland-Niles"; keeps one-word names. For the small pitch labels. */
export function shortPlayerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return name;
  const last = parts[parts.length - 1];
  return last.length <= 3 && parts.length > 1 ? parts.slice(-2).join(' ') : last;
}

// ── Header / Overview ───────────────────────────────────────────────────────

/** "Regular Season - 7" → 7 (a league matchweek); null for other rounds. */
export function matchweekNumber(round: string | null | undefined): number | null {
  const m = /^Regular Season\s*-\s*(\d+)$/i.exec((round ?? '').trim());
  return m ? Number(m[1]) : null;
}

export type SummaryState = 'upcoming' | 'live' | 'halfTime' | 'finished';

export interface SummaryInput {
  state: SummaryState;
  locale: string;
  home: string;
  away: string;
  /** Official score (penalties and own goals included), not an event tally. */
  homeGoals: number | null;
  awayGoals: number | null;
  stats: { home: StatEntry[]; away: StatEntry[] } | null;
}

/** One line of the summary card: the team name and its clause (": 3 goals from 21 shots …"). */
export interface SummaryLine {
  team: string;
  text: string;
}

/**
 * Match page gate for the Overview summary card: shown only once the match has a real finished
 * result (`matchDisplayPhase` 'finished' = scored FT / AET / PEN, or AWD / WO with both scores).
 * Every other phase (upcoming, live, half-time, interrupted / postponed / cancelled / abandoned)
 * maps to 'upcoming', for which `matchSummary` returns null, so no card renders.
 */
export function summaryStateForPhase(phase: MatchDisplayPhase): SummaryState {
  return phase === 'finished' ? 'finished' : 'upcoming';
}

/** Card title by state: First-half summary at HT, Match summary in play, Full-time summary at FT. */
export function summaryTitleKey(
  state: SummaryState,
): 'summaryHalf' | 'summaryLive' | 'summaryFull' {
  return state === 'halfTime'
    ? 'summaryHalf'
    : state === 'finished'
      ? 'summaryFull'
      : 'summaryLive';
}

// French puts a no-break space before the colon (a plain one would be collapsed at the start of
// the clause's flex item).
const FR_COLON = '\u00a0: ';

/** Arabic counted nouns, with Western digits like the rest of the site. */
function arGoals(n: number): string {
  if (n === 1) return 'هدف واحد';
  if (n === 2) return 'هدفان';
  return n >= 11 ? `${n} هدفًا` : `${n} أهداف`;
}
function arShots(n: number): string {
  if (n === 1) return '1 تسديدة';
  if (n === 2) return '2 تسديدتين';
  return n >= 3 && n <= 10 ? `${n} تسديدات` : n === 0 ? '0 تسديدات' : `${n} تسديدة`;
}

function clause(
  locale: string,
  live: boolean,
  goals: number,
  shots: number,
  onTarget: number | null,
): string {
  if (locale === 'ar') {
    const ot = onTarget != null ? ` (${onTarget} على المرمى)` : '';
    return live
      ? `: ${arGoals(goals)}، ${arShots(shots)}${ot} الآن`
      : `: ${arGoals(goals)} من ${arShots(shots)}${ot}`;
  }
  if (locale === 'fr') {
    const ot = onTarget != null ? ` (${onTarget} cadré${onTarget === 1 ? '' : 's'})` : '';
    const buts = `${goals} but${goals > 1 ? 's' : ''}`;
    const tirs = `${shots} tir${shots === 1 ? '' : 's'}`;
    const lead = live ? (goals === 0 ? 'encore ' : 'déjà ') : '';
    return `${FR_COLON}${lead}${buts} en ${tirs}${ot}`;
  }
  const ot = onTarget != null ? ` (${onTarget} on target)` : '';
  const g = `${goals} goal${goals === 1 ? '' : 's'}`;
  const s = `${shots} shot${shots === 1 ? '' : 's'}`;
  return live ? `: ${g}, ${s} so far${ot}` : `: ${g} from ${s}${ot}`;
}

/**
 * The Overview summary card: one line per team that ties its official goals to its shots (and
 * shots on target). Live and half-time lines say "so far" on each line. Null before kick-off,
 * without a score, or when either side's shot count is missing (the card is then hidden).
 * A side whose on-target count is missing while the other side has one counts 0 (the feed omits
 * zero values, as for the stat rows); when neither has one the parenthetical is dropped.
 */
export function matchSummary(input: SummaryInput): [SummaryLine, SummaryLine] | null {
  const { state, locale, home, away, homeGoals, awayGoals, stats } = input;
  if (state === 'upcoming' || !stats || homeGoals == null || awayGoals == null) return null;
  const sh = statNumber(stats.home, 'totalShots');
  const sa = statNumber(stats.away, 'totalShots');
  if (sh == null || sa == null) return null;
  let oh = statNumber(stats.home, 'shotsOnTarget');
  let oa = statNumber(stats.away, 'shotsOnTarget');
  if (oh == null && oa != null) oh = 0;
  if (oa == null && oh != null) oa = 0;
  const live = state !== 'finished';
  return [
    { team: home, text: clause(locale, live, homeGoals, sh, oh) },
    { team: away, text: clause(locale, live, awayGoals, sa, oa) },
  ];
}
