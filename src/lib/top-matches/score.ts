/**
 * Top matches: how much a fixture is worth showing in the "Upcoming" box. Pure, no I/O, server
 * use only (the weights are not sent to the browser).
 *
 *   score = club + derby + table + morocco + competition/stage + proximity      (max 107)
 *
 * Every factor is capped. The tables behind it live in match-magnitude.ts (club tiers, derbies,
 * competition prestige); an unlisted club scores 0 and is never guessed. See
 * top-matches-2026-11/PROPOSAL.md sections 2 to 4.
 */
import {
  COMPETITION_PRESTIGE,
  COMPETITION_PRESTIGE_DEFAULT,
  clubTier,
  derbyLevel,
  nationTier,
} from '@/lib/constants/match-magnitude';
import { classifyNationalTeamName } from '@/lib/competitions/national-category';
import { LIVE_CODES_ARRAY } from '@/lib/match-status';
import { SITE_TZ, toSiteDateKey } from '@/lib/utils/date';
import { STRONG_MIN, type RankedItem } from './select';

export interface ScoreTeam {
  id: number;
  countryCode: string | null;
  isNational: boolean | null;
  /** English name: used only to tell youth and women's national sides from the senior team. */
  nameEn: string;
}

export interface ScoreInput {
  id: number;
  competitionId: number;
  /** competitions.type: only 'League' fixtures get table stakes. */
  competitionType: string | null;
  seasonYear: number;
  round: string | null;
  kickoffAt: Date;
  statusCode: string;
  home: ScoreTeam;
  away: ScoreTeam;
  /** fixtures.is_featured: the editor pin, slot 1. */
  isFeatured?: boolean;
}

export interface TeamStanding {
  group: string;
  rank: number;
  points: number;
  played: number;
  description: string | null;
  /** Teams in the group. */
  size: number;
}

export interface StandingRowLike {
  teamId: number | null;
  groupLabel: string;
  rank: number;
  points: number;
  played: number;
  description: string | null;
}

export interface ScoreContext {
  now: Date;
  /** `${competitionId}:${seasonYear}` → team id → standing (see indexStandings). */
  standings: ReadonlyMap<string, ReadonlyMap<number, TeamStanding>>;
  /** fixture id → Moroccan players at either club (Lions Abroad). */
  lions: ReadonlyMap<number, number>;
}

export interface ScoreParts {
  club: number;
  derby: number;
  table: number;
  morocco: number;
  comp: number;
  prox: number;
}

export interface Scored {
  id: number;
  competitionId: number;
  homeId: number;
  awayId: number;
  kickoffMs: number;
  live: boolean;
  featured: boolean;
  total: number;
  /** club + derby + table: significance without timing (first tie-break). */
  significance: number;
  parts: ScoreParts;
}

const TIER_POINTS = { S: 12, A: 8, B: 4 } as const;
const LIVE = new Set<string>(LIVE_CODES_ARRAY);
const NOT_SCORED = new Set(['FT', 'AET', 'PEN', 'WO', 'AWD', 'PST', 'CANC', 'ABD']);
/** CAF and international club competitions: a Moroccan club there is worth 10, not 4. */
const CLUB_INTERNATIONAL_IDS = new Set([12, 20, 533, 768, 15]);

export function stageBoost(round: string | null): number {
  if (!round) return 0;
  const l = round.toLowerCase();
  if (l.includes('qualif')) return 0;
  if (round === 'Final') return 8;
  if (l.includes('3rd')) return 5;
  if (l.includes('semi-final')) return 6;
  if (l.includes('quarter-final')) return 4;
  if (round === 'Round of 16') return 2;
  if (round === 'Round of 32') return 1;
  return 0;
}

function senior(t: ScoreTeam): boolean {
  const c = classifyNationalTeamName(t.nameEn);
  return c.category === 'men' && c.ageGroup == null;
}

function clubPoints(teams: ScoreTeam[]): number {
  let sum = 0;
  for (const t of teams) {
    // Senior national men's teams: FIFA rank tier. Youth and women's sides: 0.
    const tier = t.isNational ? (senior(t) ? nationTier(t.countryCode) : null) : clubTier(t.id);
    if (tier) sum += TIER_POINTS[tier];
  }
  return Math.min(sum, 24);
}

/** The table-stakes level of a league fixture: 20, 12, 12, 6 or 0. */
function tablePoints(f: ScoreInput, ctx: ScoreContext): number {
  if (f.competitionType !== 'League') return 0;
  const table = ctx.standings.get(`${f.competitionId}:${f.seasonYear}`);
  const h = table?.get(f.home.id);
  const a = table?.get(f.away.id);
  if (!h || !a || h.group !== a.group) return 0;
  if (Math.min(h.played, a.played) < 5) return 0;
  const lo = Math.min(h.rank, a.rank);
  const hi = Math.max(h.rank, a.rank);
  const zone = (s: TeamStanding) =>
    ((s.description ?? '').startsWith('Relegation') &&
      !(s.description ?? '').includes('Playoff')) ||
    s.rank >= s.size - 2;
  if (hi <= 3) return 20; // title race
  if (lo <= 2 && hi <= 6) return 12; // top of the table
  if (zone(h) && zone(a)) return 12; // relegation battle
  if (Math.abs(h.rank - a.rank) <= 2 && Math.abs(h.points - a.points) <= 3 && hi <= 6) return 6;
  return 0;
}

function moroccoPoints(f: ScoreInput, ctx: ScoreContext): number {
  const ma = [f.home, f.away].filter((t) => t.countryCode === 'MA');
  let pts = 0;
  if (ma.some((t) => t.isNational)) {
    pts = ma.every((t) => !t.isNational || senior(t)) ? 15 : 8;
  } else if (ma.length > 0) {
    pts = CLUB_INTERNATIONAL_IDS.has(f.competitionId) ? 10 : 4;
  }
  const lions = ctx.lions.get(f.id) ?? 0;
  if (lions) pts += Math.min(2 * lions, 8);
  return Math.min(pts, 15);
}

function dayNumber(d: Date): number {
  const [y, m, day] = toSiteDateKey(d, SITE_TZ).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, day) / 86_400_000);
}

function proximityPoints(f: ScoreInput, now: Date): number {
  if (LIVE.has(f.statusCode)) return 10;
  const hours = (f.kickoffAt.getTime() - now.getTime()) / 3_600_000;
  if (hours <= 3) return 9;
  const days = dayNumber(f.kickoffAt) - dayNumber(now);
  return ({ 0: 7, 1: 4, 2: 2, 3: 1 } as Record<number, number>)[days] ?? 0;
}

/**
 * Whether a fixture can appear at all: both sides known, not finished, postponed, cancelled or
 * abandoned, and not an `NS` row whose kick-off has already passed (the existing home rule).
 */
export function isScorable(f: ScoreInput, now: Date): boolean {
  if (!f.home || !f.away) return false;
  if (NOT_SCORED.has(f.statusCode)) return false;
  if (LIVE.has(f.statusCode)) return true;
  return f.kickoffAt.getTime() > now.getTime();
}

export function scoreFixture(f: ScoreInput, ctx: ScoreContext): Scored {
  const level = derbyLevel(f.home.id, f.away.id);
  const parts: ScoreParts = {
    club: clubPoints([f.home, f.away]),
    derby: level === 'derby' ? 20 : level === 'rivalry' ? 14 : 0,
    table: tablePoints(f, ctx),
    morocco: moroccoPoints(f, ctx),
    comp: Math.min(
      (COMPETITION_PRESTIGE[f.competitionId] ?? COMPETITION_PRESTIGE_DEFAULT) + stageBoost(f.round),
      18,
    ),
    prox: proximityPoints(f, ctx.now),
  };
  return {
    id: f.id,
    competitionId: f.competitionId,
    homeId: f.home.id,
    awayId: f.away.id,
    kickoffMs: f.kickoffAt.getTime(),
    live: LIVE.has(f.statusCode),
    featured: f.isFeatured === true,
    total: parts.club + parts.derby + parts.table + parts.morocco + parts.comp + parts.prox,
    significance: parts.club + parts.derby + parts.table,
    parts,
  };
}

/**
 * Best first: the editor pin, then score (a live match first at the same score), then
 * club + derby + table, then the earlier kick-off, then the lower fixture id, so the order is the
 * same on every request.
 */
export function compareScored(a: Scored, b: Scored): number {
  return (
    Number(b.featured) - Number(a.featured) ||
    b.total - a.total ||
    Number(b.live) - Number(a.live) ||
    b.significance - a.significance ||
    a.kickoffMs - b.kickoffMs ||
    a.id - b.id
  );
}

export function rankScored(list: readonly Scored[]): Scored[] {
  return list.slice().sort(compareScored);
}

/** One entry per fixture for the selection rules in select.ts. */
export function toRankedItem(s: Scored, nowMs: number): RankedItem {
  return {
    id: s.id,
    competitionId: s.competitionId,
    homeId: s.homeId,
    awayId: s.awayId,
    // The editor pin counts as strong: it is shown even when the match scores low.
    strong: s.total >= STRONG_MIN || s.featured,
    far: s.kickoffMs - nowMs > 72 * 3_600_000,
  };
}

/** Standings rows of one competition season → team id → standing (junk groups are ignored). */
export function indexStandings(rows: readonly StandingRowLike[]): Map<number, TeamStanding> {
  const sizes = new Map<string, number>();
  for (const r of rows) sizes.set(r.groupLabel, (sizes.get(r.groupLabel) ?? 0) + 1);
  const out = new Map<number, TeamStanding>();
  for (const r of rows) {
    if (r.teamId == null) continue;
    out.set(r.teamId, {
      group: r.groupLabel,
      rank: r.rank,
      points: r.points,
      played: r.played,
      description: r.description,
      size: sizes.get(r.groupLabel) ?? 0,
    });
  }
  return out;
}
