// Resolve archive availability and retired round aliases before streaming starts.
import { locales, type Locale } from '@/lib/i18n/config';
import { resolveCompetitionEntry } from '@/lib/competitions/resolve-competition';
import {
  allowedSeasons,
  publicEditionYears,
  seasonRetention,
  type SeasonWindow,
} from '@/lib/competitions/allowed-seasons';
import { resolveRedirectRoundSlug } from '@/lib/competitions/round-redirect';

export interface SeasonSnapshot {
  availableSeasons: (SeasonWindow & { isCurrent: boolean; fixtureCount: number })[];
  currentSeasonYear: number | null;
}

const PATH_RE =
  /^\/(fr|en|ar)\/competition\/([^/]+)\/([^/]+)(?:\/(\d{4}))?(?:\/round\/([^/]+))?\/?$/;

/** Redirect path, false for a missing edition, or null when no action is needed. */
export async function competitionSeasonRedirect(
  pathname: string,
  loadSeasons: (competitionId: number) => Promise<SeasonSnapshot>,
): Promise<string | false | null> {
  const match = PATH_RE.exec(pathname);
  if (!match) return null;
  const [, locale, rawCountry, rawTournament, season, rawRound] = match;
  if (!(locales as readonly string[]).includes(locale as Locale)) return null;
  if (!season && !rawRound) return null;

  let tournament: string;
  let round: string | null = null;
  try {
    tournament = decodeURIComponent(rawTournament);
    if (rawRound) round = decodeURIComponent(rawRound);
  } catch {
    return null;
  }
  const entry = resolveCompetitionEntry(tournament);
  if (!entry) return null;

  const base = `/${locale}/competition/${rawCountry}/${rawTournament}`;

  if (season) {
    try {
      const snapshot = await loadSeasons(entry.competitionId);
      const current =
        seasonRetention(entry.competitionId) === 'latest-only'
          ? (allowedSeasons(entry.competitionId, snapshot.availableSeasons)[0] ?? null)
          : snapshot.currentSeasonYear;
      const years = publicEditionYears(entry.competitionId, snapshot.availableSeasons, current);
      if (!years.includes(Number(season))) return false;
    } catch {
      // Fail open: a database error must not turn real pages into redirects.
    }
  }

  if (round) {
    const target = resolveRedirectRoundSlug(
      entry.competitionId,
      round,
      season ? Number(season) : undefined,
    );
    if (target) return `${base}${season ? `/${season}` : ''}/round/${target}`;
  }
  return null;
}
