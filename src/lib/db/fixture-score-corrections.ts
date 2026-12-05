interface FixtureScore {
  id: number;
  competitionId: number | null;
  seasonYear: number;
  statusCode: string;
  homeTeamId: number | null;
  awayTeamId: number | null;
  homeScore: number | null;
  awayScore: number | null;
  awayScoreFt?: number | null;
}

export function applyFixtureScoreCorrection<T extends FixtureScore>(fixture: T): T {
  // FRMF, Botola Pro D2 Matchday 4: Wydad Fès 4–0 USM Oujda on 18 October 2026.
  // https://botolapro.gestfootball.com/fr/p4765/
  if (
    fixture.id !== 1641186 ||
    fixture.competitionId !== 201 ||
    fixture.seasonYear !== 2026 ||
    fixture.statusCode !== 'FT' ||
    fixture.homeTeamId !== 3459 ||
    fixture.awayTeamId !== 17716 ||
    fixture.homeScore !== 4 ||
    fixture.awayScore !== 1
  ) {
    return fixture;
  }

  return { ...fixture, awayScore: 0, ...('awayScoreFt' in fixture ? { awayScoreFt: 0 } : {}) };
}
