import { getTranslations } from 'next-intl/server';
import { CountriesDirectoryHeader } from '@/components/directory/CountriesDirectoryHeader';
import type { DirectoryPageParams } from '@/components/directory/CountryDirectoryPage';
import { FifaRankingTable } from '@/components/fifa/FifaRankingTable';
import { getFullFifaRanking, FIFA_RANKING_META } from '@/lib/constants/fifa-ranking';
import { requireLocale } from '@/lib/i18n/require-locale';
import { countryRankingsMetadata } from '@/lib/seo/country-directory-metadata';

export async function generateMetadata({ params }: { params: DirectoryPageParams }) {
  return countryRankingsMetadata(requireLocale((await params).locale));
}

export default async function CountryRankingsPage({ params }: { params: DirectoryPageParams }) {
  const locale = requireLocale((await params).locale);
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
    <div className="country-directory country-rankings-page">
      <CountriesDirectoryHeader
        locale={locale}
        view="rankings"
        description={directory('fifaMenWorldRanking')}
      />
      <div className="country-index-content">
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
      </div>
    </div>
  );
}
