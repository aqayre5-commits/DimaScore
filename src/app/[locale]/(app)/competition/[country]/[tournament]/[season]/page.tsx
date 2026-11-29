import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { locales, defaultLocale, type Locale } from '@/lib/i18n/config';
import { getCachedCompetition } from '@/lib/competitions/cached-competition';
import { resolveCompetitionSeason } from '@/lib/competitions/league-season-query';
import { BASE_URL } from '@/lib/constants/site';
import { buildLeagueMeta } from '@/lib/seo/hub-metadata';
import { competitionDisplayName } from '@/lib/competitions/display-name';
import { getCountrySlug } from '@/lib/constants/country-slugs';
import {
  BOTOLA_2_COMPETITION_ID,
  botola2CompetitionMetaDescription,
  botola2CompetitionPageTitle,
} from '@/lib/seo/botola-2-classement';
import {
  BOTOLA_PRO_COMPETITION_ID,
  botolaProCompetitionHreflang,
  botolaProCompetitionMetaDescription,
  botolaProCompetitionPageTitle,
} from '@/lib/seo/botola-classement';
import { editionYearLabel, SINGLE_YEAR_EDITION_IDS } from '@/lib/competitions/group-stage';
import { formatSeasonLabel } from '@/lib/competitions/league-season';
import { isSeasonSegment } from '@/lib/seo/competition-tab-redirects';
import { requirePublicEdition } from '@/lib/competitions/season-redirect';
import { CompetitionContent, resolveEntry } from '../competition-content';

interface PageProps {
  params: Promise<{ locale: string; country: string; tournament: string; season: string }>;
}

// ── Metadata ──
// Historical-season pages need their own season-specific title + a canonical, else every season of
// every competition ships the generic root-layout title ("DimaScore") with no canonical — hundreds
// of near-duplicate pages. The current-season URL (…/{currentYear}) duplicates the base page, so it
// canonicalises there; past seasons canonicalise to themselves.
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, country: rawCountry, tournament: rawTournament, season } = await params;
  const typedLocale = locale as Locale;
  const country = decodeURIComponent(rawCountry);
  const tournament = decodeURIComponent(rawTournament);
  // Only a four-digit season year is a page. Other words (the old /fixtures, /standings, /stats
  // tab paths are 301'd in next.config.ts) get a real 404 here, in the blocking metadata phase.
  if (!isSeasonSegment(season)) notFound();
  const seasonYear = Number(season);

  const entry = resolveEntry(tournament, typedLocale);
  if (!entry) notFound();

  // Verify the archive before deriving edition-specific metadata.
  await requirePublicEdition(entry.competitionId, seasonYear);

  const [competition, tMenu] = await Promise.all([
    getCachedCompetition(entry.competitionId),
    getTranslations({ locale, namespace: 'megaMenu' }),
  ]);
  const displayName = competitionDisplayName(
    competition?.name,
    typedLocale,
    tMenu.has(entry.labelKey) ? tMenu(entry.labelKey) : null,
    tournament.replace(/-/g, ' '),
  );
  const seasonLabel = SINGLE_YEAR_EDITION_IDS.has(entry.competitionId)
    ? editionYearLabel(entry.competitionId, seasonYear)
    : formatSeasonLabel(seasonYear);
  const fullName = seasonLabel ? `${displayName} ${seasonLabel}` : displayName;
  const botola2Title =
    entry.competitionId === BOTOLA_2_COMPETITION_ID
      ? botola2CompetitionPageTitle(typedLocale, seasonLabel || null)
      : null;
  const botolaProTitle =
    entry.competitionId === BOTOLA_PRO_COMPETITION_ID
      ? botolaProCompetitionPageTitle(typedLocale, seasonLabel || null)
      : null;
  // Same localized, standings-first copy as the hub, for the season shown (was English-only).
  const leagueMeta =
    seasonLabel && competition?.type === 'League'
      ? buildLeagueMeta({ competition: displayName, seasonLabel, locale })
      : null;
  const title = botola2Title ?? botolaProTitle ?? leagueMeta?.title ?? fullName;
  const description =
    entry.competitionId === BOTOLA_2_COMPETITION_ID
      ? botola2CompetitionMetaDescription(typedLocale, fullName)
      : entry.competitionId === BOTOLA_PRO_COMPETITION_ID
        ? botolaProCompetitionMetaDescription(typedLocale, fullName)
        : (leagueMeta?.description ?? fullName);

  const seasonUrl = `${BASE_URL}/${locale}/competition/${country}/${tournament}/${season}`;
  const baseUrlNoSeason = `${BASE_URL}/${locale}/competition/${country}/${tournament}`;
  const currentYear = competition
    ? (await resolveCompetitionSeason(competition.id, null)).currentSeasonYear
    : null;
  const hubLanguages =
    entry.competitionId === BOTOLA_PRO_COMPETITION_ID
      ? botolaProCompetitionHreflang(BASE_URL)
      : null;
  const canonical =
    currentYear && seasonYear === currentYear
      ? (hubLanguages?.[typedLocale] ?? baseUrlNoSeason)
      : seasonUrl;

  const languages: Record<string, string> = {};
  for (const loc of locales) {
    const locEntry = resolveEntry(tournament, loc as Locale) ?? entry;
    const locSlug = locEntry?.slugs[loc as Locale] ?? tournament;
    const locCountry = locEntry?.countryKey
      ? getCountrySlug(locEntry.countryKey, loc as Locale)
      : country;
    languages[loc] = `${BASE_URL}/${loc}/competition/${locCountry}/${locSlug}/${season}`;
  }
  languages['x-default'] = languages[defaultLocale];

  return {
    title,
    description,
    alternates: { canonical, languages },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: seasonUrl,
      siteName: 'DimaScore',
      locale: typedLocale === 'fr' ? 'fr_FR' : typedLocale === 'ar' ? 'ar_MA' : 'en_US',
      type: 'website',
    },
  };
}

// Historical-season view (e.g. /competition/morocco/botola-pro/2024). Dynamic
// on demand — the default (current-season) page is the static one. The season
// segment is dynamic, so the static `/bracket` segment still takes precedence.
export default async function CompetitionSeasonPage({ params }: PageProps) {
  const { locale, country: rawCountry, tournament: rawTournament, season } = await params;
  setRequestLocale(locale);
  const seasonYear = Number(season);
  return (
    <CompetitionContent
      rawLocale={locale}
      rawCountry={rawCountry}
      rawTournament={rawTournament}
      season={Number.isFinite(seasonYear) ? seasonYear : undefined}
    />
  );
}
