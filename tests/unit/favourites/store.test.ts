import { describe, expect, it } from 'vitest';
import {
  EMPTY,
  LIMITS,
  addComp,
  addMatch,
  addPlayer,
  addTeam,
  indexOf,
  migrate,
  move,
  parseStored,
  remove,
  restore,
  setCollapsed,
  serialise,
  type Favourites,
} from '@/lib/favourites/store';

const base = (over: Partial<Favourites> = {}): Favourites => ({ ...EMPTY, ...over });

describe('favourites store: migration', () => {
  it('reads the earlier id-array shape, keeping the stored order', () => {
    const f = migrate({ teams: [962, 31], comps: [200, 12], matches: [5] });
    expect(f.v).toBe(2);
    expect(f.comps).toEqual([
      { id: 200, t: 0 },
      { id: 12, t: 0 },
    ]);
    expect(f.teams.map((t) => t.id)).toEqual([962, 31]);
    expect(f.teams[0].n).toBeUndefined();
    expect(f.matches).toEqual([{ id: 5, t: 0 }]);
  });

  it('drops invalid ids and duplicates from the earlier shape', () => {
    const f = migrate({ comps: [200, 200, -1, 'x', 0, 1.5, 12], teams: null });
    expect(f.comps.map((c) => c.id)).toEqual([200, 12]);
    expect(f.teams).toEqual([]);
  });

  it('keeps v2 entries, snapshots and times, and trims junk', () => {
    const raw = {
      v: 2,
      comps: [{ id: 200, t: 1700 }, { id: 'bad' }],
      teams: [
        {
          id: 962,
          t: 5,
          n: 'Renaissance Berkane',
          h: '/en/equipe/renaissance-berkane-962',
          l: 'https://x/y.png',
          extra: 1,
        },
      ],
      matches: [{ id: 9, t: 8 }],
    };
    const f = migrate(raw);
    expect(f.comps).toEqual([{ id: 200, t: 1700 }]);
    expect(f.teams[0]).toEqual({
      id: 962,
      t: 5,
      n: 'Renaissance Berkane',
      h: '/en/equipe/renaissance-berkane-962',
      l: 'https://x/y.png',
    });
    expect(f.matches).toEqual([{ id: 9, t: 8 }]);
  });

  it('defaults existing stores to no players and round-trips a followed player', () => {
    const existing = migrate({ v: 2, teams: [{ id: 85, t: 1 }] });
    const profile = { n: 'Achraf Hakimi', slug: 'a-hakimi-9' };
    const followed = addPlayer(existing, 9, 20, profile).state;
    expect(existing.players).toEqual([]);
    expect(parseStored(serialise(followed))).toEqual({
      ...existing,
      players: [{ id: 9, t: 20, ...profile }],
    });
    expect(restore(remove(followed, 'players', 9), 'players', followed.players[0], 0)).toEqual(
      followed,
    );
  });

  it('keeps an ID-only favourite if its saved profile slug is invalid', () => {
    expect(migrate({ v: 2, players: [{ id: 9, t: 20, slug: '..' }] }).players).toEqual([
      { id: 9, t: 20 },
    ]);
  });

  it('never throws on junk and returns an empty store', () => {
    expect(parseStored(null)).toEqual(EMPTY);
    expect(parseStored('{not json')).toEqual(EMPTY);
    expect(parseStored('"str"')).toEqual(EMPTY);
    expect(parseStored('[1,2]')).toEqual(EMPTY);
  });

  it('round-trips through serialise and parseStored', () => {
    const f = base({ comps: [{ id: 1, t: 2 }], teams: [{ id: 3, t: 4, n: 'A' }] });
    expect(parseStored(serialise(f))).toEqual(f);
  });
});

describe('favourites store: limits', () => {
  it('refuses a 51st competition and a 101st team', () => {
    let f = EMPTY;
    for (let i = 1; i <= LIMITS.comps; i++) f = addComp(f, i, i).state;
    expect(f.comps).toHaveLength(LIMITS.comps);
    const over = addComp(f, 999, 1);
    expect(over.ok).toBe(false);
    expect(over.state).toBe(f);

    let g = EMPTY;
    for (let i = 1; i <= LIMITS.teams; i++) g = addTeam(g, i, i).state;
    expect(addTeam(g, 999, 1).ok).toBe(false);
  });

  it('adding something already there is a no-op that succeeds', () => {
    const f = addComp(EMPTY, 7, 1).state;
    const again = addComp(f, 7, 2);
    expect(again.ok).toBe(true);
    expect(again.state).toBe(f);
  });

  it('prunes the oldest starred matches past 200, never refusing', () => {
    let f = EMPTY;
    for (let i = 1; i <= LIMITS.matches; i++) f = addMatch(f, i, i * 10).state;
    const res = addMatch(f, 5000, 99999);
    expect(res.ok).toBe(true);
    expect(res.state.matches).toHaveLength(LIMITS.matches);
    expect(res.state.matches.some((m) => m.id === 1)).toBe(false);
    expect(res.state.matches.some((m) => m.id === 5000)).toBe(true);
  });

  it('applies the limits when migrating an oversized store', () => {
    const ids = Array.from({ length: 80 }, (_, i) => i + 1);
    expect(migrate({ comps: ids }).comps).toHaveLength(LIMITS.comps);
  });
});

describe('favourites store: ordering', () => {
  const f = base({
    comps: [200, 12, 1, 39].map((id, i) => ({ id, t: i })),
    teams: [
      { id: 962, t: 0, n: 'A' },
      { id: 31, t: 0, n: 'B' },
    ],
  });

  it('new favourites go to the end (order of adding)', () => {
    const next = addComp(f, 140, 9).state;
    expect(next.comps.map((c) => c.id)).toEqual([200, 12, 1, 39, 140]);
  });

  it('move reorders inside the list and clamps the target', () => {
    expect(move(f, 'comps', 1, 0).comps.map((c) => c.id)).toEqual([1, 200, 12, 39]);
    expect(move(f, 'comps', 200, 99).comps.map((c) => c.id)).toEqual([12, 1, 39, 200]);
    expect(move(f, 'comps', 12, -5).comps.map((c) => c.id)).toEqual([12, 200, 1, 39]);
  });

  it('move to the same place or an unknown id returns the same object', () => {
    expect(move(f, 'comps', 200, 0)).toBe(f);
    expect(move(f, 'comps', 12345, 0)).toBe(f);
  });

  it('competitions and teams are ordered separately', () => {
    const next = move(f, 'teams', 31, 0);
    expect(next.teams.map((t) => t.id)).toEqual([31, 962]);
    expect(next.comps).toBe(f.comps);
  });

  it('remove then restore puts the entry back where it was (Undo)', () => {
    const idx = indexOf(f, 'comps', 1);
    const entry = f.comps[idx];
    const removed = remove(f, 'comps', 1);
    expect(removed.comps.map((c) => c.id)).toEqual([200, 12, 39]);
    expect(restore(removed, 'comps', entry, idx)).toEqual(f);
  });

  it('a team starred again later gets its snapshot filled in once', () => {
    const migrated = migrate({ teams: [962] });
    const next = addTeam(migrated, 962, 5, { n: 'Renaissance Berkane', h: '/en/equipe/x-962' });
    expect(next.state.teams[0]).toMatchObject({
      id: 962,
      n: 'Renaissance Berkane',
      h: '/en/equipe/x-962',
    });
    expect(next.state.teams).toHaveLength(1);
  });
});

describe('favourites store: collapsed rail groups', () => {
  it('remembers collapsed groups inside the same stored value and ignores junk', () => {
    const closed = setCollapsed(EMPTY, 'cups', true);
    expect(closed.collapsed).toEqual(['cups']);
    expect(setCollapsed(closed, 'cups', true)).toBe(closed);
    expect(setCollapsed(closed, 'cups', false).collapsed).toEqual([]);
    expect(parseStored(serialise(closed)).collapsed).toEqual(['cups']);
    expect(migrate({ v: 2, collapsed: ['cups', 3, 'cups', null] }).collapsed).toEqual(['cups']);
    expect(migrate({ comps: [1] }).collapsed).toEqual([]);
  });
});
