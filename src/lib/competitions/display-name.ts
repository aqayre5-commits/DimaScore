import type { Locale } from '@/lib/i18n/config';

/**
 * Locale display name for a competition.
 *
 * Provider names are stored mostly in English only (`{ en: 'Premier League' }`), which left Arabic
 * and French hubs with an English H1 and title. Order: a stored name for this exact locale, then the
 * site's own translated mega-menu label for the competition, then the stored English name.
 */
export function competitionDisplayName(
  storedName: Partial<Record<string, string>> | null | undefined,
  locale: Locale,
  menuLabel?: string | null,
  fallback = '',
): string {
  const own = storedName?.[locale]?.trim();
  if (own) return own;
  const label = menuLabel?.trim();
  if (label) return label;
  return storedName?.en?.trim() || fallback;
}

// Keep these hub names distinct from other competitions with the same provider name.
const PREFER_CATALOG_NAME = new Set([142, 186, 201, 202, 233, 301, 307]);

export function competitionHubDisplayName(
  competitionId: number,
  storedName: Partial<Record<string, string>> | null | undefined,
  locale: Locale,
  menuLabel?: string | null,
  fallback = '',
): string {
  if (competitionId === 822 && locale !== 'ar') return 'Coupe du Trône';
  if (PREFER_CATALOG_NAME.has(competitionId) && menuLabel?.trim()) return menuLabel.trim();
  return competitionDisplayName(storedName, locale, menuLabel, fallback);
}

/** H1 / CollectionPage name for a league hub: "Premier League 2026/27". */
export function competitionHeading(displayName: string, seasonLabel: string): string {
  return seasonLabel ? `${displayName} ${seasonLabel}` : displayName;
}
