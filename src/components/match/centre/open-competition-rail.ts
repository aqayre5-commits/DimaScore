import { resolveCompetitionRailLogos } from '@/lib/constants/competition-logos';
import {
  ALL_ENTRIES,
  buildCompetitionHref,
  type MegaMenuEntry,
} from '@/lib/constants/competitions-mega-menu';
import { getCountryLabel, getCountrySlug } from '@/lib/constants/country-slugs';
import { locales, type Locale } from '@/lib/i18n/config';
import type { LogoStatus } from '@/lib/logos/status';

export interface RailEntry {
  id: number;
  label: string;
  href: string;
  logo: string | null;
  darkLogo?: string;
  searchTerms: string[];
}

type OpenRailGroupId = 'popular' | 'tournaments' | 'qualifiers' | 'womensClubs';

export interface OpenRailGroup {
  id: OpenRailGroupId;
  entries: RailEntry[];
}

export type CompetitionLabels = Readonly<Record<Locale, Readonly<Record<string, string>>>>;

interface RailLogoRow {
  id: number;
  logo: string | null;
  status?: LogoStatus | null;
}

// The full competition rail uses the reviewed order in competition-order.csv.
const catalogue = {
  popular: [
    [200, 'Botola Pro'],
    [39, 'Premier League'],
    [140, 'La Liga'],
    [307, 'Saudi Pro League'],
    [12, 'CAF Champions League'],
    [2, 'UEFA Champions League'],
    [822, 'Moroccan Throne Cup'],
    [20, 'CAF Confederation Cup'],
    [186, 'Algerian Ligue 1'],
    [233, 'Egyptian Premier League'],
    [202, 'Tunisian Ligue 1'],
    [61, 'Ligue 1'],
    [78, 'Bundesliga'],
    [135, 'Serie A'],
    [201, 'Botola Pro 2'],
    [203, 'Süper Lig'],
    [301, 'UAE Pro League'],
    [45, 'FA Cup'],
    [143, 'Copa del Rey'],
    [3, 'UEFA Europa League'],
    [848, 'UEFA Conference League'],
  ],
  tournaments: [
    [6, 'Africa Cup of Nations'],
    [1, 'FIFA World Cup'],
    [922, 'Women’s Africa Cup of Nations'],
    [8, 'FIFA Women’s World Cup'],
    [15, 'FIFA Club World Cup'],
    [4, 'UEFA EURO'],
    [538, 'U-20 Africa Cup of Nations'],
    [973, 'U-17 Africa Cup of Nations'],
    [1015, 'U-23 Africa Cup of Nations'],
    [490, 'FIFA U-20 World Cup'],
    [587, 'FIFA U-17 World Cup'],
    [9, 'Copa América'],
    [5, 'UEFA Nations League'],
    [480, 'Men’s Olympic Tournament'],
    [524, 'Women’s Olympic Tournament'],
    [950, 'FIFA U-17 Women’s World Cup'],
    [920, 'FIFA U-20 Women’s World Cup'],
  ],
  qualifiers: [
    [29, 'FIFA World Cup African qualifiers'],
    [36, 'Africa Cup of Nations qualifiers'],
    [953, 'U-23 Africa Cup of Nations qualifiers'],
    [960, 'UEFA EURO qualifiers'],
  ],
  womensClubs: [
    [44, 'Women’s Super League'],
    [142, 'Liga F'],
    [82, 'Frauen-Bundesliga'],
    [139, 'Serie A Women'],
    [525, 'UEFA Women’s Champions League'],
    [1191, 'UEFA Women’s Europa Cup'],
  ],
} as const satisfies Record<OpenRailGroupId, ReadonlyArray<readonly [number, string]>>;

const aliases: Readonly<Partial<Record<number, readonly string[]>>> = {
  2: ['UCL'],
  12: ['CAF CL'],
  39: ['EPL', 'English Premier League'],
  44: ['WSL'],
  525: ['UWCL'],
  822: ['Throne Cup'],
  922: ['WAFCON'],
};

const preferredEditions: Readonly<Partial<Record<number, string>>> = {
  922: 'wafcon2024',
};

const registered = new Map<number, MegaMenuEntry[]>();
for (const entry of ALL_ENTRIES) {
  const matches = registered.get(entry.competitionId) ?? [];
  matches.push(entry);
  registered.set(entry.competitionId, matches);
}

export function buildOpenRailGroups(
  locale: Locale,
  logoRows: readonly RailLogoRow[],
  labels: CompetitionLabels,
): OpenRailGroup[] {
  const marks = new Map(logoRows.map((row) => [row.id, row]));

  return (Object.keys(catalogue) as OpenRailGroupId[]).map((id) => ({
    id,
    entries: catalogue[id].flatMap(([competitionId, englishName]) => {
      const matches = registered.get(competitionId) ?? [];
      const preferred = preferredEditions[competitionId];
      const entry = preferred ? matches.find(({ labelKey }) => labelKey === preferred) : matches[0];
      if (!entry) return [];

      const label = locale === 'en' ? englishName : (labels[locale][entry.labelKey] ?? englishName);
      const region = competitionId === 29 ? 'caf' : entry.countryKey;
      const regionTerms =
        competitionId === 9
          ? ['CONMEBOL', 'South America', 'Amérique du Sud', 'أمريكا الجنوبية']
          : locales.flatMap((language) => [
              getCountryLabel(region, language),
              getCountrySlug(region, language),
            ]);
      const terms = matches.flatMap(({ labelKey, slugs }) =>
        locales.flatMap((language) => [labels[language][labelKey], slugs[language]]),
      );
      const combinedTerms = [
        ...new Set([
          label,
          englishName,
          ...terms,
          ...regionTerms,
          ...(aliases[competitionId] ?? []),
        ]),
      ].join(' ');
      const mark = marks.get(competitionId);
      return [
        {
          id: competitionId,
          label,
          href: buildCompetitionHref(entry, locale),
          ...resolveCompetitionRailLogos(competitionId, mark?.logo ?? null, mark?.status),
          searchTerms: [combinedTerms],
        },
      ];
    }),
  }));
}
