import { describe, expect, it } from 'vitest';
import type { MatchEvent } from '@/lib/db/queries/match-detail';
import {
  isVarOverturn,
  KEY_MOMENT_CAP,
  keyMoments,
  matchSummary,
  summaryStateForPhase,
  summaryTitleKey,
  type SummaryState,
} from '@/lib/match/match-view';
import { matchDisplayPhase } from '@/lib/match-status';
import { buildIncidents, keyMomentIncidents, KEY_METRICS } from '@/lib/match/match-centre';

const HOME = 10;
const AWAY = 20;
let nextId = 1;
function ev(p: Partial<MatchEvent> & { minute: number; type: string }): MatchEvent {
  return {
    id: nextId++,
    extraMinute: null,
    detail: null,
    comments: null,
    teamId: HOME,
    player: { id: 1, name: { en: 'Player' } },
    assist: null,
    ...p,
  };
}

describe('VAR overturns', () => {
  it('keeps decisions that change play and drops confirmations', () => {
    for (const d of [
      'Goal cancelled',
      'Goal Disallowed - offside',
      'Goal Disallowed - Foul',
      'Goal Disallowed',
      'Penalty cancelled',
      'Penalty awarded',
      'Red card cancelled',
      'Card upgrade',
      'Card upgrade cancelled',
      'Original decision changed',
    ])
      expect(isVarOverturn(d), d).toBe(true);
    for (const d of [
      'Goal confirmed',
      'Penalty confirmed',
      'Red card confirmed',
      'Card reviewed',
      'Card upgrade confirmed',
      null,
      '',
    ])
      expect(isVarOverturn(d), String(d)).toBe(false);
  });
});

describe('key moments (Overview option A)', () => {
  const feed = [
    ev({ minute: 5, type: 'Goal', detail: 'Normal Goal' }),
    ev({ minute: 12, type: 'Goal', detail: 'Penalty' }),
    ev({ minute: 20, type: 'Goal', detail: 'Own Goal', teamId: AWAY }),
    ev({ minute: 25, type: 'Goal', detail: 'Missed Penalty', teamId: AWAY }),
    ev({ minute: 30, type: 'Card', detail: 'Yellow Card' }),
    ev({ minute: 44, type: 'Card', detail: 'Red Card', teamId: AWAY }),
    ev({ minute: 50, type: 'subst', detail: 'Substitution 1' }),
    ev({ minute: 55, type: 'Var', detail: 'Goal cancelled' }),
    ev({ minute: 56, type: 'Var', detail: 'Goal confirmed' }),
    ev({ minute: 90, type: 'Goal', detail: 'Penalty', comments: 'Penalty Shootout' }),
  ];

  it('lists goals, pens, own goals, reds, missed pens and VAR overturns newest first', () => {
    const ids = keyMoments(feed).map((e) => `${e.minute}`);
    expect(ids).toEqual(['55', '44', '25', '20', '12', '5']);
  });

  it('works on incidents, with no yellows, subs, confirmations or shoot-out kicks', () => {
    const incidents = buildIncidents(feed, HOME, [], 'en');
    const moments = keyMomentIncidents(incidents);
    expect(moments.map((i) => `${i.minute}:${i.kind}`)).toEqual([
      '55:var',
      '44:red',
      '25:missedPenalty',
      '20:ownGoal',
      '12:penaltyGoal',
      '5:goal',
    ]);
    // Something else is stored (yellow, sub, VAR confirmation), so "All events" is shown.
    expect(incidents.length).toBeGreaterThan(moments.length);
  });

  it('treats a stored second yellow as a red-card moment', () => {
    const e = ev({ minute: 70, type: 'Card', detail: 'Second Yellow card' });
    expect(keyMoments([e])).toHaveLength(1);
    const m = keyMomentIncidents(buildIncidents([e], HOME, [], 'en'));
    expect(m.map((i) => i.kind)).toEqual(['secondYellow']);
  });

  it('caps at 8, keeping the most recent', () => {
    const many = Array.from({ length: 11 }, (_, i) =>
      ev({ minute: i + 1, type: 'Goal', detail: 'Normal Goal' }),
    );
    const out = keyMomentIncidents(buildIncidents(many, HOME, [], 'en'));
    expect(out).toHaveLength(KEY_MOMENT_CAP);
    expect(out[0].minute).toBe(11);
    expect(out[7].minute).toBe(4);
    expect(keyMoments(many)).toHaveLength(8);
  });

  it('has four key stats: xG, shots, on target, possession', () => {
    expect(KEY_METRICS).toEqual(['xg', 'shots', 'onTarget', 'possession']);
  });
});

describe('summary card', () => {
  const stats = (sh: number, sa: number, oh: number | null, oa: number | null) => ({
    home: [
      { type: 'Total Shots', value: sh },
      ...(oh != null ? [{ type: 'Shots on Goal', value: oh }] : []),
    ],
    away: [
      { type: 'Total Shots', value: sa },
      ...(oa != null ? [{ type: 'Shots on Goal', value: oa }] : []),
    ],
  });
  const line = (l: { team: string; text: string }) => `${l.team}${l.text}`;
  const run = (
    state: SummaryState,
    locale: string,
    hg: number,
    ag: number,
    st = stats(21, 8, 6, 3),
    home = 'Leeds',
    away = 'Coventry',
  ) =>
    matchSummary({ state, locale, home, away, homeGoals: hg, awayGoals: ag, stats: st })!.map(line);

  it('Leeds 3–0 Coventry at full-time, en / fr / ar (PROPOSAL.md)', () => {
    expect(run('finished', 'en', 3, 0)).toEqual([
      'Leeds: 3 goals from 21 shots (6 on target)',
      'Coventry: 0 goals from 8 shots (3 on target)',
    ]);
    expect(run('finished', 'fr', 3, 0)).toEqual([
      'Leeds\u00a0: 3 buts en 21 tirs (6 cadrés)',
      'Coventry\u00a0: 0 but en 8 tirs (3 cadrés)',
    ]);
    expect(run('finished', 'ar', 3, 0, stats(21, 8, 6, 3), 'ليدز', 'كوفنتري')).toEqual([
      'ليدز: 3 أهداف من 21 تسديدة (6 على المرمى)',
      'كوفنتري: 0 أهداف من 8 تسديدات (3 على المرمى)',
    ]);
  });

  it('English 0 / 1 / n goals and 1 / n shots', () => {
    expect(run('finished', 'en', 0, 1, stats(1, 1, 0, 1))).toEqual([
      'Leeds: 0 goals from 1 shot (0 on target)',
      'Coventry: 1 goal from 1 shot (1 on target)',
    ]);
    expect(run('finished', 'en', 12, 2, stats(28, 3, 14, 1))[0]).toBe(
      'Leeds: 12 goals from 28 shots (14 on target)',
    );
  });

  it('French 0 / 1 / n: but, tir and cadré agree', () => {
    expect(run('finished', 'fr', 1, 2, stats(1, 3, 1, 2))).toEqual([
      'Leeds\u00a0: 1 but en 1 tir (1 cadré)',
      'Coventry\u00a0: 2 buts en 3 tirs (2 cadrés)',
    ]);
    expect(run('finished', 'fr', 0, 0, stats(4, 0, 0, 0))[1]).toBe(
      'Coventry\u00a0: 0 but en 0 tirs (0 cadrés)',
    );
  });

  it('Arabic counted nouns for goals: 0 / 1 / 2 / 3–10 / 11+', () => {
    const goals = (n: number) => run('finished', 'ar', n, 0, stats(21, 8, 6, 3))[0];
    expect(goals(0)).toBe('Leeds: 0 أهداف من 21 تسديدة (6 على المرمى)');
    expect(goals(1)).toBe('Leeds: هدف واحد من 21 تسديدة (6 على المرمى)');
    expect(goals(2)).toBe('Leeds: هدفان من 21 تسديدة (6 على المرمى)');
    expect(goals(3)).toContain(': 3 أهداف من');
    expect(goals(10)).toContain(': 10 أهداف من');
    expect(goals(11)).toContain(': 11 هدفًا من');
    expect(goals(12)).toContain(': 12 هدفًا من');
  });

  it('Arabic counted nouns for shots: 0 / 1 / 2 / 3–10 / 11–99 / 100+', () => {
    const shots = (n: number) => run('finished', 'ar', 1, 0, stats(n, n, n, n))[0];
    expect(shots(0)).toContain('من 0 تسديدات (');
    expect(shots(1)).toContain('من 1 تسديدة (');
    expect(shots(2)).toContain('من 2 تسديدتين (');
    expect(shots(3)).toContain('من 3 تسديدات (');
    expect(shots(10)).toContain('من 10 تسديدات (');
    expect(shots(11)).toContain('من 11 تسديدة (');
    expect(shots(99)).toContain('من 99 تسديدة (');
    expect(shots(100)).toContain('من 100 تسديدة (');
  });

  it('live / half-time lines say "so far" on each line (en, fr, ar)', () => {
    for (const state of ['live', 'halfTime'] as const) {
      expect(run(state, 'en', 1, 0, stats(9, 2, 4, 1))).toEqual([
        'Leeds: 1 goal, 9 shots so far (4 on target)',
        'Coventry: 0 goals, 2 shots so far (1 on target)',
      ]);
    }
    expect(run('live', 'fr', 1, 0, stats(9, 2, 4, 1))).toEqual([
      'Leeds\u00a0: déjà 1 but en 9 tirs (4 cadrés)',
      'Coventry\u00a0: encore 0 but en 2 tirs (1 cadré)',
    ]);
    expect(run('live', 'fr', 2, 3, stats(9, 12, 4, 6))[1]).toBe(
      'Coventry\u00a0: déjà 3 buts en 12 tirs (6 cadrés)',
    );
    expect(run('halfTime', 'ar', 2, 0, stats(9, 2, 4, 1), 'ليدز', 'كوفنتري')).toEqual([
      'ليدز: هدفان، 9 تسديدات (4 على المرمى) الآن',
      'كوفنتري: 0 أهداف، 2 تسديدتين (1 على المرمى) الآن',
    ]);
    expect(run('live', 'ar', 12, 1, stats(28, 1, 14, 0))).toEqual([
      'Leeds: 12 هدفًا، 28 تسديدة (14 على المرمى) الآن',
      'Coventry: هدف واحد، 1 تسديدة (0 على المرمى) الآن',
    ]);
  });

  it('drops the parenthetical when on-target is missing, counts a side with none as 0', () => {
    expect(run('finished', 'en', 1, 0, stats(5, 2, null, null))).toEqual([
      'Leeds: 1 goal from 5 shots',
      'Coventry: 0 goals from 2 shots',
    ]);
    expect(run('live', 'ar', 1, 0, stats(5, 2, null, null))[0]).toBe(
      'Leeds: هدف واحد، 5 تسديدات الآن',
    );
    expect(run('finished', 'en', 1, 0, stats(5, 2, 3, null))[1]).toBe(
      'Coventry: 0 goals from 2 shots (0 on target)',
    );
  });

  it('uses the official score, so draws are two plain lines', () => {
    expect(run('finished', 'en', 0, 0, stats(3, 4, 0, 1))).toEqual([
      'Leeds: 0 goals from 3 shots (0 on target)',
      'Coventry: 0 goals from 4 shots (1 on target)',
    ]);
  });

  it('is hidden before kick-off, without a score, or when a shot count is missing', () => {
    const base = { locale: 'en', home: 'A', away: 'B', homeGoals: 1, awayGoals: 0 };
    expect(matchSummary({ ...base, state: 'upcoming', stats: stats(1, 1, 1, 1) })).toBeNull();
    expect(matchSummary({ ...base, state: 'live', stats: null })).toBeNull();
    expect(matchSummary({ ...base, state: 'live', stats: { home: [], away: [] } })).toBeNull();
    expect(
      matchSummary({
        ...base,
        state: 'finished',
        stats: { home: [{ type: 'Total Shots', value: 3 }], away: [] },
      }),
    ).toBeNull();
    expect(
      matchSummary({ ...base, homeGoals: null, state: 'live', stats: stats(1, 1, 1, 1) }),
    ).toBeNull();
  });

  it('titles by state: First-half at HT, Match in play, Full-time at FT', () => {
    expect(summaryTitleKey('halfTime')).toBe('summaryHalf');
    expect(summaryTitleKey('live')).toBe('summaryLive');
    expect(summaryTitleKey('finished')).toBe('summaryFull');
  });
});

describe('Overview summary card gate (match page)', () => {
  const stats = {
    home: [
      { type: 'Total Shots', value: 9 },
      { type: 'Shots on Goal', value: 4 },
    ],
    away: [
      { type: 'Total Shots', value: 5 },
      { type: 'Shots on Goal', value: 1 },
    ],
  };
  const card = (code: string, h: number | null, a: number | null) =>
    matchSummary({
      state: summaryStateForPhase(matchDisplayPhase(code, { home: h, away: a })),
      locale: 'en',
      home: 'Everton',
      away: 'Liverpool',
      homeGoals: h,
      awayGoals: a,
      stats,
    });

  it('shows only for a real finished result (FT / AET / PEN, AWD / WO with both scores)', () => {
    for (const code of ['FT', 'AET', 'PEN', 'AWD', 'WO']) {
      expect(card(code, 1, 0), code).not.toBeNull();
      expect(summaryStateForPhase(matchDisplayPhase(code, { home: 1, away: 0 }))).toBe('finished');
    }
  });

  it('is hidden while upcoming, live, at half-time or interrupted, even with a score and stats', () => {
    for (const code of [
      'NS',
      'TBD',
      '1H',
      'HT',
      '2H',
      'ET',
      'BT',
      'P',
      'LIVE',
      'PST',
      'SUSP',
      'INT',
      'CANC',
      'ABD',
    ]) {
      expect(card(code, 0, 0), code).toBeNull();
    }
  });

  it('is hidden for a finish code without both scores', () => {
    for (const code of ['FT', 'AET', 'PEN', 'AWD', 'WO']) {
      expect(card(code, null, null), code).toBeNull();
      expect(card(code, 1, null), code).toBeNull();
    }
  });
});
