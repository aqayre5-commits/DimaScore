import type { HomeCompetition, HomeFixture } from './model';

export interface HomeFeaturedMatch {
  fixture: Omit<HomeFixture, 'kickoffAt' | 'updatedAt'> & { kickoffAt: string };
  competition: HomeCompetition;
}

export interface HomeFeaturedSnapshot {
  observedAt: number;
  refreshAt: number;
  hero: HomeFeaturedMatch | null;
  upcoming: HomeFeaturedMatch[];
}
