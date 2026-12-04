import { describe, expect, it } from 'vitest';
import { selectPopularEdition, type PopularEdition } from '@/lib/competitions/popular-edition';

function edition(
  year: number,
  startDate: string | null,
  endDate: string | null,
  overrides: Partial<PopularEdition> = {},
): PopularEdition {
  return {
    year,
    startDate,
    endDate,
    isCurrent: true,
    fixtureCount: 3,
    firstFixtureDate: null,
    lastFixtureDate: null,
    ...overrides,
  };
}

const on = (date: string) => new Date(`${date}T12:00:00Z`);

describe('Popular edition window', () => {
  it('opens on the first day and includes the last day one calendar month after the finish', () => {
    const rows = [edition(2026, '2026-04-01', '2026-05-31')];
    expect(selectPopularEdition(29, undefined, rows, on('2026-03-31'))).toBeNull();
    expect(selectPopularEdition(29, undefined, rows, on('2026-04-01'))?.year).toBe(2026);
    expect(selectPopularEdition(29, undefined, rows, on('2026-06-30'))?.year).toBe(2026);
    expect(selectPopularEdition(29, undefined, rows, on('2026-07-01'))).toBeNull();
  });

  it('starts the edition at the start of the Casablanca calendar day', () => {
    const rows = [edition(2026, '2026-07-03', '2026-07-13')];
    expect(selectPopularEdition(29, undefined, rows, new Date('2026-07-02T23:30:00Z'))?.year).toBe(
      2026,
    );
  });

  it('keeps a qualifying campaign in Popular between fixture windows', () => {
    const rows = [
      edition(2027, '2026-09-24', '2027-03-30', {
        firstFixtureDate: '2026-09-24',
        lastFixtureDate: '2026-11-19',
      }),
    ];
    expect(selectPopularEdition(36, undefined, rows, on('2026-12-04'))).toEqual({
      year: 2027,
      needsYearPath: false,
    });
  });

  it('uses scheduled fixtures to close an otherwise incomplete window', () => {
    const rows = [
      edition(2026, null, '2026-11-04', {
        firstFixtureDate: '2026-10-17',
        lastFixtureDate: '2026-11-07',
      }),
    ];
    expect(selectPopularEdition(29, undefined, rows, on('2026-12-07'))?.year).toBe(2026);
    expect(selectPopularEdition(29, undefined, rows, on('2026-12-08'))).toBeNull();
    expect(
      selectPopularEdition(29, undefined, [edition(2026, null, null)], on('2026-12-04')),
    ).toBeNull();
  });

  it('uses the published U17 World Cup end when the provider stops at the group stage', () => {
    const rows = [edition(2026, '2026-11-19', '2026-11-27', { lastFixtureDate: '2026-12-04' })];
    expect(selectPopularEdition(587, undefined, rows, on('2027-01-13'))?.year).toBe(2026);
    expect(selectPopularEdition(587, undefined, rows, on('2027-01-14'))).toBeNull();
  });

  it('keeps named competition links tied to their provider edition', () => {
    const seniorWorldCup = [
      edition(2026, '2026-06-11', '2026-07-19', { lastFixtureDate: '2026-12-03' }),
      edition(2030, '2026-12-03', '2026-12-10'),
    ];
    expect(selectPopularEdition(1, 2026, seniorWorldCup, on('2026-12-04'))).toBeNull();
    expect(selectPopularEdition(1, 2026, seniorWorldCup, on('2026-08-19'))?.year).toBe(2026);
    expect(
      selectPopularEdition(
        922,
        2025,
        [edition(2026, '2026-11-25', '2026-12-09')],
        on('2026-12-04'),
      ),
    ).toBeNull();
  });

  it('keeps the eligible generic hub when a later provider season is marked current', () => {
    const rows = [
      edition(2026, '2027-01-09', '2027-11-10'),
      edition(2025, '2025-10-16', '2026-11-20', { isCurrent: false }),
    ];
    expect(selectPopularEdition(29, undefined, rows, on('2026-12-04'))).toEqual({
      year: 2025,
      needsYearPath: false,
    });
  });

  it('selects an explicit year for a recent Nations League edition behind its current hub', () => {
    const rows = [
      edition(2026, '2026-12-14', '2027-11-10'),
      edition(2024, '2024-10-16', '2026-11-20', { isCurrent: false }),
    ];
    expect(selectPopularEdition(5, undefined, rows, on('2026-12-04'))).toEqual({
      year: 2024,
      needsYearPath: true,
    });
  });
});
