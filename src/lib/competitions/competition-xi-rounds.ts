import { getCompetitionFormat } from './formats';
import { isQualifyingRound, slugifyRound } from './paths';
import { canonicalRoundLabel } from './round-labels';

export type CupXIRoundKey = `round:${string}`;

export interface CupXIRoundOption {
  key: CupXIRoundKey;
  label: string;
  matchday?: number;
}

interface RoundFixture {
  round: string | null;
  roundNumber: number | null;
  kickoffAt: Date | string;
}

export function supportsCompetitionXI(competitionId: number, seasonYear?: number): boolean {
  return getCompetitionFormat(competitionId, seasonYear)?.kind !== 'qualifiers';
}

/** Keep a cup's published matchdays and named rounds separate, regardless of postponed dates. */
export function cupXIRounds<T extends RoundFixture>(
  competitionId: number,
  seasonYear: number,
  fixtures: readonly T[],
) {
  const format = getCompetitionFormat(competitionId, seasonYear);
  if (format?.kind === 'qualifiers') return [];
  const rounds = new Map<
    CupXIRoundKey,
    CupXIRoundOption & { fixtures: T[]; firstKickoff: number }
  >();
  for (const fixture of fixtures) {
    const raw = fixture.round?.trim().replace(/[–—]/g, '-');
    if (
      !raw ||
      (fixture.roundNumber ?? 0) < 0 ||
      isQualifyingRound(raw) ||
      /\bqualifications?\b/i.test(raw) ||
      // UEFA names the qualifying play-offs separately from the knockout round play-offs.
      (format?.leaguePhase != null && /^play[ -]?offs$/i.test(raw))
    ) {
      continue;
    }
    const day =
      /^(?:regular season|league[ -](?:stage|phase)|group stage(?:\s*-\s*group [a-z0-9]+)?|groups?(?:\s+[a-z])?|matchday)\s*(?:-\s*)?(\d+)$/i.exec(
        raw,
      );
    const matchday = day ? Number(day[1]) : undefined;
    // Scope like-numbered matchdays to their phase so a group day and a league day never merge.
    const label = day
      ? `${/^group/i.test(raw) ? 'Group Stage' : 'League Stage'} - ${matchday}`
      : canonicalRoundLabel(raw);
    const slug = slugifyRound(label);
    const kickoff = new Date(fixture.kickoffAt).getTime();
    if (!slug || !Number.isFinite(kickoff)) continue;
    const key: CupXIRoundKey = `round:${slug}`;
    const existing = rounds.get(key);
    if (existing) {
      existing.fixtures.push(fixture);
      existing.firstKickoff = Math.min(existing.firstKickoff, kickoff);
    } else {
      rounds.set(key, { key, label, matchday, fixtures: [fixture], firstKickoff: kickoff });
    }
  }
  return [...rounds.values()].sort(
    (first, second) =>
      second.firstKickoff - first.firstKickoff || first.key.localeCompare(second.key),
  );
}
