import { describe, expect, it } from 'vitest';
import {
  FINISHED_CODES_ARRAY,
  getMatchListBucket,
  getMatchState,
  getMatchStatusLabelKey,
  INTERRUPTED_CODES_ARRAY,
  isScoredResult,
  LIVE_CODES_ARRAY,
  matchDisplayPhase,
  presentMatchStatus,
  TERMINAL_NON_PLAYED_CODES_ARRAY,
  UPCOMING_CODES_ARRAY,
} from '@/lib/match-status';
import ar from '@/lib/i18n/messages/ar.json';
import en from '@/lib/i18n/messages/en.json';
import fr from '@/lib/i18n/messages/fr.json';

/** Frozen "now" so CANC fixtures with past/future kickoffs don't depend on wall clock. */
const NOW = new Date('2026-09-07T12:00:00.000Z');

function bucket(statusCode: string, kickoffIso: string) {
  return getMatchListBucket(statusCode, new Date(kickoffIso), NOW);
}

describe('match list status sets', () => {
  it('Upcoming codes are only NS and TBD', () => {
    expect([...UPCOMING_CODES_ARRAY]).toEqual(['NS', 'TBD']);
  });

  it('terminal non-played statuses are excluded from Upcoming', () => {
    expect([...TERMINAL_NON_PLAYED_CODES_ARRAY]).toEqual(['CANC', 'ABD', 'PST', 'WO', 'AWD']);
    for (const code of TERMINAL_NON_PLAYED_CODES_ARRAY) {
      expect(bucket(code, '2026-10-08T19:00:00.000Z')).toBe('finished');
      expect(bucket(code, '2023-11-16T19:00:00.000Z')).toBe('finished');
    }
  });

  it('interrupted codes overlap CANC/ABD/PST and never bucket as upcoming', () => {
    expect([...INTERRUPTED_CODES_ARRAY]).toEqual(['PST', 'SUSP', 'CANC', 'ABD']);
    for (const code of INTERRUPTED_CODES_ARRAY) {
      expect(bucket(code, '2026-12-01T18:00:00.000Z')).toBe('finished');
    }
  });

  it('NS/TBD with future kickoff are upcoming; live codes are live; scored finishes are finished', () => {
    expect(bucket('NS', '2026-09-10T19:00:00.000Z')).toBe('upcoming');
    expect(bucket('TBD', '2026-09-10T19:00:00.000Z')).toBe('upcoming');
    for (const code of LIVE_CODES_ARRAY) {
      expect(bucket(code, '2026-09-07T11:00:00.000Z')).toBe('live');
    }
    for (const code of ['FT', 'AET', 'PEN'] as const) {
      expect(FINISHED_CODES_ARRAY).toContain(code);
      expect(bucket(code, '2026-09-06T19:00:00.000Z')).toBe('finished');
    }
  });
});

describe('BUG-014 / DATA-004 Morocco–Eritrea cancelled fixtures', () => {
  const moroccoEritreaCanc = [
    {
      id: 1125859,
      kickoffAt: '2023-11-16T19:00:00.000Z',
      statusCode: 'CANC',
      note: 'Morocco–Eritrea (FIFA/CAF withdrawal)',
    },
    {
      id: 1126074,
      kickoffAt: '2025-10-08T19:00:00.000Z',
      statusCode: 'CANC',
      note: 'Eritrea–Morocco (FIFA/CAF withdrawal)',
    },
  ];

  it('does not place either cancelled fixture in Upcoming', () => {
    const upcoming = moroccoEritreaCanc.filter(
      (f) => bucket(f.statusCode, f.kickoffAt) === 'upcoming',
    );
    expect(upcoming.map((f) => f.id)).toEqual([]);
  });

  it('buckets both cancelled fixtures into Completed/Results with a Cancelled label', () => {
    for (const f of moroccoEritreaCanc) {
      expect(bucket(f.statusCode, f.kickoffAt)).toBe('finished');
      expect(getMatchState(f.statusCode, new Date(f.kickoffAt), NOW)).toBe('interrupted');
      expect(getMatchStatusLabelKey(f.statusCode)).toBe('cancelled');
    }
  });

  it('a 6-NS + 2-CANC team list yields upcoming count 6, not 8', () => {
    const fixtures = [
      ...moroccoEritreaCanc,
      ...[1, 2, 3, 4, 5, 6].map((n) => ({
        id: n,
        kickoffAt: `2026-09-${10 + n}T19:00:00.000Z`,
        statusCode: 'NS',
      })),
    ];
    const counts = { upcoming: 0, live: 0, finished: 0 };
    for (const f of fixtures) {
      counts[bucket(f.statusCode, f.kickoffAt)] += 1;
    }
    expect(counts).toEqual({ upcoming: 6, live: 0, finished: 2 });
  });
});

const NONE = { home: null, away: null };
const SCORED = { home: 2, away: 1 };

describe('presentMatchStatus', () => {
  it('gives postponed, cancelled, abandoned, suspended, interrupted and TBD their own labels', () => {
    expect(presentMatchStatus('PST', NONE)).toEqual({
      kind: 'status',
      labelKey: 'postponed',
      showScore: false,
    });
    expect(presentMatchStatus('CANC', NONE)).toEqual({
      kind: 'status',
      labelKey: 'cancelled',
      showScore: false,
    });
    expect(presentMatchStatus('Canc', NONE)).toEqual({
      kind: 'status',
      labelKey: 'cancelled',
      showScore: false,
    });
    expect(presentMatchStatus('ABD', { home: 0, away: 0 })).toEqual({
      kind: 'status',
      labelKey: 'abandoned',
      showScore: true,
    });
    expect(presentMatchStatus('SUSP', NONE)).toEqual({
      kind: 'status',
      labelKey: 'suspended',
      showScore: false,
    });
    expect(presentMatchStatus('INT', SCORED)).toEqual({
      kind: 'status',
      labelKey: 'interrupted',
      showScore: true,
    });
    expect(presentMatchStatus('TBD', NONE)).toEqual({
      kind: 'status',
      labelKey: 'tbd',
      showScore: false,
    });
    for (const code of ['PST', 'CANC', 'ABD', 'SUSP', 'INT', 'TBD', 'Canc'] as const) {
      const label = presentMatchStatus(code, NONE);
      expect(label.kind === 'status' && label.labelKey === 'fullTime').toBe(false);
    }
  });

  it('does not render Raja Casablanca v ASC Kara (fixture 1647724, stored NS, null goals) as FT', () => {
    const kickoff = new Date('2026-11-28T19:00:00.000Z');
    const now = new Date('2026-11-28T21:00:00.000Z');
    // The list bucket still treats a past NS as finished. The label must not.
    expect(getMatchState('NS', kickoff, now)).toBe('finished');
    expect(presentMatchStatus('NS', NONE)).toEqual({ kind: 'scheduled' });
    expect(matchDisplayPhase('NS', NONE)).toBe('upcoming');
    expect(isScoredResult(presentMatchStatus('NS', NONE))).toBe(false);
  });

  it('shows FT, AET and PEN only when both goals are stored', () => {
    expect(presentMatchStatus('FT', SCORED)).toEqual({
      kind: 'status',
      labelKey: 'fullTime',
      showScore: true,
    });
    expect(presentMatchStatus('AET', SCORED)).toEqual({
      kind: 'status',
      labelKey: 'extraTime',
      showScore: true,
    });
    expect(presentMatchStatus('PEN', SCORED)).toEqual({
      kind: 'status',
      labelKey: 'penalties',
      showScore: true,
    });
    expect(isScoredResult(presentMatchStatus('FT', SCORED))).toBe(true);
    expect(presentMatchStatus('FT', NONE)).toEqual({ kind: 'scheduled' });
    expect(presentMatchStatus('AET', { home: 1, away: null })).toEqual({ kind: 'scheduled' });
    expect(presentMatchStatus('PEN', NONE)).toEqual({ kind: 'scheduled' });
    expect(matchDisplayPhase('FT', NONE)).toBe('upcoming');
    expect(matchDisplayPhase('FT', SCORED)).toBe('finished');
    expect(matchDisplayPhase('AET', SCORED)).toBe('finished');
    expect(matchDisplayPhase('2H', SCORED)).toBe('live');
    expect(matchDisplayPhase('HT', SCORED)).toBe('halftime');
  });

  it('shows awarded and walkover with a score, and not as FT when goals are null', () => {
    expect(presentMatchStatus('AWD', SCORED)).toEqual({
      kind: 'status',
      labelKey: 'awarded',
      showScore: true,
    });
    expect(presentMatchStatus('WO', SCORED)).toEqual({
      kind: 'status',
      labelKey: 'walkover',
      showScore: true,
    });
    expect(presentMatchStatus('AWD', NONE)).toEqual({
      kind: 'status',
      labelKey: 'awarded',
      showScore: false,
    });
    expect(presentMatchStatus('WO', NONE)).toEqual({
      kind: 'status',
      labelKey: 'walkover',
      showScore: false,
    });
    expect(matchDisplayPhase('AWD', SCORED)).toBe('finished');
    expect(matchDisplayPhase('WO', NONE)).toBe('interrupted');
    expect(matchDisplayPhase('PST', NONE)).toBe('interrupted');
  });

  it('has en, fr and ar strings for every status label', () => {
    const keys = [
      'fullTime',
      'extraTime',
      'penalties',
      'postponed',
      'cancelled',
      'abandoned',
      'suspended',
      'interrupted',
      'awarded',
      'walkover',
      'tbd',
    ] as const;
    for (const messages of [en, fr, ar]) {
      for (const key of keys) {
        expect(messages.matchDetail[key].length).toBeGreaterThan(0);
      }
      for (const key of ['walkover', 'tbd'] as const) {
        expect(messages.matchCentre.board[key].length).toBeGreaterThan(0);
      }
    }
    expect(en.matchDetail.fullTime).toBe('FT');
    expect(en.matchDetail.postponed).toBe('Postponed');
    expect(fr.matchDetail.fullTime).toBe('FIN');
    expect(fr.matchDetail.postponed).toBe('Reporté');
    expect(ar.matchDetail.postponed).toBe('مؤجلة');
    expect(en.matchCentre.board.fullTime).toBe('Full-time');
    expect(en.matchCentre.board.kickoff).toBe('Kick-off');
  });
});
