import type { LogoStatus } from '@/lib/logos/status';
import { flagImageSrc } from '@/lib/logos/flag-src';
/**
 * Strip the trailing women's-team marker that marks women's teams. We adopt Sofascore's
 * convention: on compact/standings/match-row surfaces, "Morocco Women" is redundant — the page
 * context (a women's tournament) implies it. Handles every localized form we store: EN "W"/"(W)"/
 * "Women", FR "F"/"(F)", AR "سيدات"/"للسيدات".
 *
 * Source-of-truth names in the DB are left alone so the API-Football sync still works;
 * stripping happens at display time only. Surfaces that SHOULD show the label (team page, search,
 * favourites, H2H) render the full localized name and don't call this.
 */
export function stripWomenSuffix(name: string | null | undefined): string {
  if (!name) return '';
  return name
    .replace(/\s+Women$/i, '')
    .replace(/\s+\(?W\)?$/i, '')
    .replace(/\s+\(?F\)?$/i, '')
    .replace(/\s+\(?(لل)?سيدات\)?$/, '');
}

/**
 * Resolve the country flag for a national team or the crest for a club.
 * The caller renders a fallback mark when no artwork is available.
 */
export function getTeamFlagUrl(
  team: {
    id?: number | null;
    logoUrl?: string | null;
    logoStatus?: LogoStatus | null;
    isNational?: boolean | null;
    countryCode?: string | null;
  } | null,
): string | null {
  if (!team) return null;
  return flagImageSrc({ ...team, teamId: team.id, isNational: team.isNational ?? false });
}

export const getNationalFlagUrl = getTeamFlagUrl;
