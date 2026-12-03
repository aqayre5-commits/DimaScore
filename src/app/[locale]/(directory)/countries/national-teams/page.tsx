import { Suspense } from 'react';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { CountriesDirectoryHeader } from '@/components/directory/CountriesDirectoryHeader';
import type { DirectoryPageParams } from '@/components/directory/CountryDirectoryPage';
import { CountryTeamRow } from '@/components/directory/CountryTeamRow';
import { DirectoryFlag } from '@/components/directory/DirectoryFlag';
import { loadNationalTeamsDirectory } from '@/lib/directory/country';
import type { Locale } from '@/lib/i18n/config';
import { requireLocale } from '@/lib/i18n/require-locale';
import { nationalTeamsDirectoryMetadata } from '@/lib/seo/country-directory-metadata';

export async function generateMetadata({ params }: { params: DirectoryPageParams }) {
  return nationalTeamsDirectoryMetadata(requireLocale((await params).locale));
}

async function NationalTeamList({ locale }: { locale: Locale }) {
  await connection();
  const [groups, t] = await Promise.all([
    loadNationalTeamsDirectory(locale),
    getTranslations({ locale, namespace: 'countryDirectory' }),
  ]);
  if (!groups.length) return <p className="country-empty">{t('noTeams')}</p>;

  return (
    <div className="country-national-teams">
      {groups.map(({ country, teams }) => {
        const code = country?.code ?? 'other';
        const headingId = `national-teams-${code}`;
        return (
          <section
            key={code}
            className="country-panel"
            aria-labelledby={headingId}
            data-national-team-country={code}
          >
            <h2 id={headingId} className="country-national-team-heading">
              {country && (
                <DirectoryFlag
                  country={country}
                  className="country-squad-flag"
                  width={25}
                  height={18}
                />
              )}
              <bdi>{country?.name ?? t('otherNationalTeams')}</bdi>
            </h2>
            <ul className="country-list">
              {teams.map((team) => (
                <CountryTeamRow key={team.id} team={team} t={t} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default async function NationalTeamsPage({ params }: { params: DirectoryPageParams }) {
  const locale = requireLocale((await params).locale);
  return (
    <div className="country-directory">
      <CountriesDirectoryHeader locale={locale} view="teams" />
      <div className="country-index-content">
        <Suspense fallback={<div aria-hidden="true" className="country-body-placeholder" />}>
          <NationalTeamList locale={locale} />
        </Suspense>
      </div>
    </div>
  );
}
