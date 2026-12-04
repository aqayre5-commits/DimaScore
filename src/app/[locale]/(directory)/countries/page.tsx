import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { CountriesDirectoryHeader } from '@/components/directory/CountriesDirectoryHeader';
import type { DirectoryPageParams } from '@/components/directory/CountryDirectoryPage';
import { DirectoryFlag } from '@/components/directory/DirectoryFlag';
import { FifaRankingTable } from '@/components/fifa/FifaRankingTable';
import { getFullFifaRanking, FIFA_RANKING_META } from '@/lib/constants/fifa-ranking';
import { getDirectoryCountries } from '@/lib/directory/country';
import type { Locale } from '@/lib/i18n/config';
import { requireLocale } from '@/lib/i18n/require-locale';
import { directoryIndexMetadata } from '@/lib/seo/country-directory-metadata';
import { countryDirectoryPath } from '@/lib/seo/country-directory-url';

export async function generateMetadata({ params }: { params: DirectoryPageParams }) {
  return directoryIndexMetadata(requireLocale((await params).locale));
}

async function CountryList({ locale }: { locale: Locale }) {
  // Resolve coverage from stored competitions, including on builds without a database.
  await connection();
  const [countries, t] = await Promise.all([
    getDirectoryCountries(locale),
    getTranslations({ locale, namespace: 'countryDirectory' }),
  ]);
  if (!countries.length) return <p className="country-empty">{t('noCountries')}</p>;

  return (
    <ul className="country-index country-list">
      {countries.map((country) => (
        <li className="country-panel" key={country.code}>
          <Link
            className="country-directory-row"
            href={countryDirectoryPath(locale, country.code)}
            prefetch={false}
          >
            <DirectoryFlag
              country={country}
              className="country-squad-flag"
              width={25}
              height={18}
            />
            <strong className="country-row-copy">{country.name}</strong>
            <ChevronRight aria-hidden="true" className="country-chevron" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function CountryRankings({ locale }: { locale: Locale }) {
  const [t, directory] = await Promise.all([
    getTranslations({ locale, namespace: 'homepage' }),
    getTranslations({ locale, namespace: 'countryDirectory' }),
  ]);
  const publishedDate = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(FIFA_RANKING_META.updatedAt));

  return (
    <section
      id="fifa-rankings"
      className="country-index-ranking"
      aria-labelledby="fifa-rankings-heading"
    >
      <div className="country-block-head">
        <div>
          <h2 id="fifa-rankings-heading">{directory('rankings')}</h2>
          <p>{directory('fifaMenWorldRanking')}</p>
        </div>
      </div>
      <FifaRankingTable
        rows={getFullFifaRanking(locale)}
        locale={locale}
        published={{
          dateTime: FIFA_RANKING_META.updatedAt,
          text: directory('rankingSnapshot', { date: publishedDate }),
        }}
        labels={{
          caption: directory('fifaMenWorldRanking'),
          findCountry: t('findCountry'),
          clearCountry: directory('clearCountrySearch'),
          latest: directory('latestFifaRanking'),
          rank: directory('rankingPosition'),
          country: t('country'),
          points: directory('rankingPoints'),
          noResults: t('noResults'),
        }}
      />
    </section>
  );
}

export default async function CountriesPage({ params }: { params: DirectoryPageParams }) {
  const locale = requireLocale((await params).locale);
  return (
    <div className="country-directory">
      <CountriesDirectoryHeader locale={locale} />
      <div className="country-index-content">
        <Suspense fallback={<div aria-hidden="true" className="country-body-placeholder" />}>
          <CountryList locale={locale} />
        </Suspense>
        <CountryRankings locale={locale} />
      </div>
    </div>
  );
}
