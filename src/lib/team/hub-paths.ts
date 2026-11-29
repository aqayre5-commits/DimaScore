/**
 * Localised team-page paths: /{locale}/{club|national-team}/{slug}[/{tab}].
 * Pure helpers (no DB) shared by the pages, the middleware existence check and the client.
 * The Overview tab has no tab segment; `#hash` links of the earlier page map onto these paths.
 */
import { locales, type Locale } from '@/lib/i18n/config';

export type HubTab = 'overview' | 'matches' | 'squad' | 'stats' | 'transfers';
export type PathTab = Exclude<HubTab, 'overview'>;
export type HubKind = 'club' | 'national';

export const HUB_SEGMENTS: Record<Locale, Record<HubKind, string>> = {
  en: { club: 'club', national: 'national-team' },
  fr: { club: 'club', national: 'selection' },
  // Arabic keeps Latin entity segments (like /ar/equipe, /ar/joueur); a literal Arabic folder name
  // is not routed by Next, while the tab segment is a dynamic value and can be Arabic.
  ar: { club: 'club', national: 'national-team' },
};

export const TAB_SEGMENTS: Record<Locale, Record<PathTab, string>> = {
  en: { matches: 'matches', squad: 'squad', stats: 'player-stats', transfers: 'transfers' },
  fr: {
    matches: 'matchs',
    squad: 'effectif',
    stats: 'statistiques-joueurs',
    transfers: 'transferts',
  },
  ar: {
    matches: 'المباريات',
    squad: 'التشكيلة',
    stats: 'إحصاءات-اللاعبين',
    transfers: 'الانتقالات',
  },
};

/** Hash values of the earlier single-URL page (any locale), mapped to a tab. */
export const LEGACY_HASHES: Record<string, HubTab | 'table'> = {
  overview: 'overview',
  apercu: 'overview',
  'نظرة-عامة': 'overview',
  matches: 'matches',
  matchs: 'matches',
  المباريات: 'matches',
  squad: 'squad',
  effectif: 'squad',
  التشكيلة: 'squad',
  stats: 'stats',
  'player-stats': 'stats',
  statistiques: 'stats',
  الإحصاءات: 'stats',
  transfers: 'transfers',
  transferts: 'transfers',
  الانتقالات: 'transfers',
  table: 'table',
  classement: 'table',
  الترتيب: 'table',
};

export function legacyHashTab(hash: string): HubTab | 'table' | null {
  let h = hash.replace(/^#/, '');
  try {
    h = decodeURIComponent(h);
  } catch {
    /* raw */
  }
  return LEGACY_HASHES[h] ?? null;
}

export function hubPath(
  locale: Locale,
  kind: HubKind,
  slug: string,
  tab: HubTab = 'overview',
): string {
  const base = `/${locale}/${HUB_SEGMENTS[locale][kind]}/${encodeURIComponent(slug)}`;
  return tab === 'overview' ? base : `${base}/${encodeURIComponent(TAB_SEGMENTS[locale][tab])}`;
}

export function teamHref(locale: Locale, team: { slug: string; isNational?: boolean | null }) {
  return hubPath(locale, team.isNational ? 'national' : 'club', team.slug);
}

export function kindOfSegment(locale: Locale, segment: string): HubKind | null {
  const s = HUB_SEGMENTS[locale];
  return segment === s.club ? 'club' : segment === s.national ? 'national' : null;
}

/** The tab for a path segment in this locale; null when it is not a tab of that locale. */
export function tabOfSegment(locale: Locale, segment: string | undefined): HubTab | null {
  if (segment == null) return 'overview';
  const hit = (Object.entries(TAB_SEGMENTS[locale]) as [PathTab, string][]).find(
    ([, v]) => v === segment,
  );
  return hit ? hit[0] : null;
}

const LOCALES: readonly string[] = locales;

export interface TeamRequest {
  locale: Locale;
  kind: HubKind | 'legacy';
  slug: string;
  tab: HubTab | null;
  alias: boolean;
}

/** Recognize a team route family even when its subpath is invalid, before streaming begins. */
export function parseTeamRequest(pathname: string): TeamRequest | null {
  const match = /^\/(fr|en|ar)\/(club|national-team|selection|equipe)(?=\/|$)(.*)$/.exec(pathname);
  if (!match) return null;
  const locale = match[1] as Locale;
  const segment = match[2];
  const kind = segment === 'equipe' ? 'legacy' : segment === 'club' ? 'club' : 'national';
  const invalid: TeamRequest = { locale, kind, slug: '', tab: null, alias: false };
  const parts = match[3].replace(/^\//, '').replace(/\/$/, '').split('/');
  if (parts.length > (kind === 'legacy' ? 1 : 2)) return invalid;
  try {
    const [slug, section] = parts.map(decodeURIComponent);
    if (!slug || slug.length > 200 || /[\/\\]/.test(slug)) return invalid;
    const tab = tabOfSegment(locale, section);
    const translatedTab = tab ?? locales.map((loc) => tabOfSegment(loc, section)).find(Boolean);
    return {
      locale,
      kind,
      slug,
      tab: translatedTab ?? null,
      alias: kind === 'legacy' || !kindOfSegment(locale, segment) || tab === null,
    };
  } catch {
    return invalid;
  }
}

/** `/en/club/arsenal-42/squad` → locale, kind, slug and tab segment. Null for any other path. */
export function parseHubPath(
  pathname: string,
): { locale: Locale; kind: HubKind; slug: string; tab: HubTab | null } | null {
  const parts = pathname.split('/').filter((p, i) => i > 0 || p !== '');
  if (parts.length < 3 || parts.length > 4 || !LOCALES.includes(parts[0])) return null;
  let segs: string[];
  try {
    segs = parts.map(decodeURIComponent);
  } catch {
    return null;
  }
  const locale = segs[0] as Locale;
  const kind = kindOfSegment(locale, segs[1]);
  if (!kind || !segs[2]) return null;
  return { locale, kind, slug: segs[2], tab: tabOfSegment(locale, segs[3]) };
}
