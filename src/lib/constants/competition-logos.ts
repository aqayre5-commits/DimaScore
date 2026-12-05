import { usableLogoUrl, type LogoStatus } from '@/lib/logos/status';

export const AFCON_2027_LOGO = '/competitions/afcon-2027.svg';

/**
 * Competition logo overrides. api-sports serves a generic placeholder shield for some competitions
 * (e.g. World Cup id 1), so we ship custom trophy assets under /public/competitions and prefer them
 * everywhere a competition logo is shown.
 */
/** Full-resolution senior World Cup emblem — only for the big WC page header. */
export const COMPETITION_LOGO_FULL: Record<number, string> = {
  1: '/competitions/wc-2026.svg',
};

export const COMPETITION_LOGO_OVERRIDES: Record<number, string> = {
  1: '/competitions/wc-2026-128.webp', // Senior WC light copy (sidebar, ticker, rails, etc.)
  6: '/competitions/afcon-trophy.svg', // AFCON
  200: '/competitions/rail/200.svg', // Botola Pro Inwi
  233: '/competitions/egyptian-premier-league.svg', // ORA League
  922: '/competitions/wafcon-trophy.png', // WAFCON
};

/** Verified competition artwork sized for the shared navigation rail. */
const RAIL_VECTOR_LOGOS = new Set([
  39, 140, 307, 12, 2, 186, 202, 61, 78, 135, 201, 203, 45, 143, 3, 848, 15, 4, 9, 5, 525,
]);

const RAIL_THEMED_LOGOS: Partial<Record<number, { logo: string; darkLogo: string }>> = {
  20: {
    logo: '/competitions/rail/20-light.png',
    darkLogo: '/competitions/rail/20-dark.png',
  },
};

/** The custom logo for a competition if one exists, otherwise the provided DB logo url. */
export function resolveCompetitionLogo(
  competitionId: number | null | undefined,
  dbLogoUrl: string | null,
  logoStatus?: LogoStatus | null,
  seasonYear?: number | null,
): string | null {
  // Navigation without an edition points to the current qualifying campaign.
  if (
    (competitionId === 6 && seasonYear === 2027) ||
    (competitionId === 36 && (seasonYear == null || seasonYear === 2027))
  ) {
    return AFCON_2027_LOGO;
  }
  if (competitionId != null && COMPETITION_LOGO_OVERRIDES[competitionId]) {
    return COMPETITION_LOGO_OVERRIDES[competitionId];
  }
  return usableLogoUrl(dbLogoUrl, logoStatus);
}

/** The compact rails may favor the crest over a horizontal wordmark. */
export function resolveCompetitionRailLogos(
  competitionId: number,
  dbLogoUrl: string | null,
  logoStatus?: LogoStatus | null,
): { logo: string | null; darkLogo?: string } {
  const themed = RAIL_THEMED_LOGOS[competitionId];
  if (themed) return themed;
  if (RAIL_VECTOR_LOGOS.has(competitionId))
    return { logo: `/competitions/rail/${competitionId}.svg` };
  return { logo: resolveCompetitionLogo(competitionId, dbLogoUrl, logoStatus) };
}

/**
 * Big competition-page header only. Prefers the full-resolution emblem when one
 * is registered (senior World Cup SVG); compact surfaces keep resolveCompetitionLogo.
 */
export function resolveCompetitionHeaderLogo(
  competitionId: number | null | undefined,
  dbLogoUrl: string | null,
  logoStatus?: LogoStatus | null,
  seasonYear?: number | null,
): string | null {
  if (competitionId != null && COMPETITION_LOGO_FULL[competitionId]) {
    return COMPETITION_LOGO_FULL[competitionId];
  }
  return resolveCompetitionLogo(competitionId, dbLogoUrl, logoStatus, seasonYear);
}
