/**
 * First-visit suggestions for an empty Favourites section. No tracking and nothing stored: the
 * inputs are the page locale and the country Cloudflare already puts on the request
 * (`cf-ipcountry`). Nothing is added until the visitor taps "+".
 */
import type { Locale } from '@/lib/i18n/config';

/** Botola Pro, CAF Champions League, World Cup. */
export const MOROCCO_SET = [200, 12, 1] as const;
/** Premier League, LaLiga, Champions League: the first three of the Leagues/Cups editorial order. */
export const DEFAULT_SET = [39, 140, 2] as const;

export function suggestedCompetitionIds(
  locale: Locale,
  country: string | null | undefined,
): number[] {
  const c = (country ?? '').trim().toUpperCase();
  if (c === 'MA' || locale === 'ar' || locale === 'fr') return [...MOROCCO_SET];
  return [...DEFAULT_SET];
}
