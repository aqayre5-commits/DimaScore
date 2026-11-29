import { getCountryLabel } from '@/lib/constants/country-slugs';
import type { Locale } from '@/lib/i18n/config';
import {
  countryCompetitionHref,
  countryDirectoryDay,
  countryRanking,
  countrySquadIds,
  countryTeamCategory,
  directoryTimeZone,
  getCountryDirectory,
  loadCountryDirectory,
  type CountryDirectoryCompetition,
  type CountryDirectoryData,
  type CountryDirectoryFixture,
  type CountryDirectoryTeam,
} from './country';

const MOROCCO = 'MA';

export interface MoroccoDirectoryFixture extends CountryDirectoryFixture {
  casablancaDay: string;
  casablancaKickoff: string;
}

export type MoroccoDirectoryTeam = CountryDirectoryTeam;
export type MoroccoDirectoryCompetition = CountryDirectoryCompetition & { href: string };
export interface MoroccoDirectoryData extends Omit<
  CountryDirectoryData,
  'fixtures' | 'domesticCompetitions'
> {
  fixtures: MoroccoDirectoryFixture[];
  domesticCompetitions: MoroccoDirectoryCompetition[];
}

export {
  countryCompetitionHref as moroccoCompetitionHref,
  countryDirectoryDay as moroccoDirectoryDay,
  countryTeamCategory as moroccoTeamCategory,
};

export function moroccoSquadIds(
  ...participants: Parameters<typeof countrySquadIds> extends [string, ...infer P] ? P : never
) {
  return countrySquadIds(MOROCCO, ...participants);
}

export function moroccoRanking(now: number) {
  return countryRanking(MOROCCO, now);
}

export async function getMoroccoDirectory(
  locale: Locale,
  day?: string,
): Promise<MoroccoDirectoryData> {
  const directory =
    (await getCountryDirectory(MOROCCO, locale, day)) ??
    (await loadCountryDirectory(
      {
        code: MOROCCO,
        name: getCountryLabel('maroc', locale),
        timeZone: directoryTimeZone(MOROCCO),
        flagUrl: '/flags/ma.svg',
      },
      locale,
      day,
    ));
  const { fixtures, domesticCompetitions, ...data } = directory;
  return {
    ...data,
    fixtures: fixtures.map((fixture) => ({
      ...fixture,
      casablancaDay: fixture.localDay,
      casablancaKickoff: fixture.localKickoff,
    })),
    domesticCompetitions: domesticCompetitions.filter(
      (competition): competition is MoroccoDirectoryCompetition => competition.href !== null,
    ),
  };
}
