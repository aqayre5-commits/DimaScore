import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
const resolveCompetitionSeason = vi.fn();
vi.mock('@/lib/competitions/league-season-query', () => ({
  resolveCompetitionSeason: (...args: unknown[]) => resolveCompetitionSeason(...args),
}));
import { requirePublicEdition } from '@/lib/competitions/season-redirect';

describe('requirePublicEdition', () => {
  it('keeps an existing World Cup edition after rollover', async () => {
    const archive = { seasonYear: 2022, currentSeasonYear: 2026, requestedOutOfWindow: false };
    resolveCompetitionSeason.mockResolvedValueOnce(archive);
    await expect(requirePublicEdition(1, 2022)).resolves.toBe(archive);
    expect(resolveCompetitionSeason).toHaveBeenCalledWith(1, 2022);
  });
  it('refuses to substitute the current table for an unavailable edition', async () => {
    resolveCompetitionSeason.mockResolvedValueOnce({
      seasonYear: 2026,
      requestedOutOfWindow: true,
    });
    await expect(requirePublicEdition(2, 2031)).rejects.toThrow('NOT_FOUND');
  });
});
