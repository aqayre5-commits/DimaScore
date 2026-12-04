import { describe, expect, it } from 'vitest';
import {
  matchweekLabelIndexes,
  positionBounds,
  positionHistoryWindow,
  positionSegments,
  smoothPositionPath,
} from '@/components/league/tracker/position-history-model';

describe('standings position history', () => {
  const weeks = [
    { number: 1, ranks: { 1: 11, 2: 19 } },
    { number: 2, ranks: { 1: null, 2: 14 } },
    { number: 3, ranks: { 1: 5, 2: 16 } },
  ];

  it('expands the eight-position chart in either direction for all selected clubs', () => {
    expect(positionBounds(weeks, [1], 20, 'top')).toEqual({ min: 1, max: 11 });
    expect(positionBounds(weeks, [1, 2], 20, 'bottom')).toEqual({ min: 5, max: 20 });
  });

  it('separates paths across a missing observation and preserves isolated ranks', () => {
    const segments = positionSegments([[0, 3], [3, 2], null, [9, 6], null, [15, 7], [18, 4]]);
    expect(segments).toEqual([
      [
        [0, 3],
        [3, 2],
      ],
      [[9, 6]],
      [
        [15, 7],
        [18, 4],
      ],
    ]);
    expect(smoothPositionPath(segments[1])).toEqual('M9.00 6.00');
  });

  it('gives a missing matchweek its own step and ends each range at the selected week', () => {
    const observations = [
      { number: 7, ranks: { 1: 8 } },
      { number: 9, ranks: { 1: 7 } },
      { number: 10, ranks: { 1: 5 } },
    ];
    const recent = positionHistoryWindow(observations, 1, 'recent');
    expect(recent.map(({ number }) => number)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(recent.slice(-3).map(({ ranks }) => ranks[1])).toEqual([8, undefined, 7]);
    expect(positionHistoryWindow(observations, 1, 'whole').map(({ number }) => number)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  it('labels every step when it fits and keeps the same label interval on narrow plots', () => {
    expect([...matchweekLabelIndexes(13, 320)]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect([...matchweekLabelIndexes(13, 240)]).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect([...matchweekLabelIndexes(38, 240)]).toEqual([0, 4, 8, 12, 16, 20, 24, 28, 32, 36]);
    expect([...matchweekLabelIndexes(1, 240)]).toEqual([0]);
  });

  it('uses solid cubic segments through every observation with level tangents at a reversal', () => {
    expect(
      smoothPositionPath([
        [0, 1],
        [3, 5],
        [6, 2],
      ]),
    ).toEqual('M0.00 1.00 C1.00 1.00 2.00 5.00 3.00 5.00 C4.00 5.00 5.00 2.00 6.00 2.00');
  });
});
