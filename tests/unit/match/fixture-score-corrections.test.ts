import { describe, expect, it } from 'vitest';
import { applyFixtureScoreCorrection } from '@/lib/db/fixture-score-corrections';

const providerResult = {
  id: 1641186,
  competitionId: 201,
  seasonYear: 2026,
  statusCode: 'FT',
  homeTeamId: 3459,
  awayTeamId: 17716,
  homeScore: 4,
  awayScore: 1,
};

describe('verified fixture scores', () => {
  it('shows the FRMF result in both standing and match-detail score records', () => {
    expect(applyFixtureScoreCorrection(providerResult)).toEqual({
      ...providerResult,
      awayScore: 0,
    });
    const detail = { ...providerResult, homeScoreFt: 4, awayScoreFt: 1, awayScoreHt: 0 };
    expect(applyFixtureScoreCorrection(detail)).toEqual({
      ...detail,
      awayScore: 0,
      awayScoreFt: 0,
    });
    expect(detail.awayScoreFt).toBe(1);
  });

  it.each([
    { id: 1641187 },
    { competitionId: 200 },
    { seasonYear: 2025 },
    { statusCode: '2H' },
    { homeTeamId: 17716, awayTeamId: 3459 },
    { homeScore: 3 },
    { awayScore: 0 },
    { awayScore: 2 },
  ])('preserves other fixture records (%o)', (overrides) => {
    const fixture = { ...providerResult, ...overrides };
    expect(applyFixtureScoreCorrection(fixture)).toBe(fixture);
  });
});
