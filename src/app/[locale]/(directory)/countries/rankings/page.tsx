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
  const t = await getTranslations({ locale, namespace: 'homepage' });
  const asOf = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(FIFA_RANKING_META.updatedAt));

  return (
    <div className="country-directory">
      <CountriesDirectoryHeader
        locale={locale}
        view="rankings"
        description={t('asOf', { date: asOf })}
      />
      <div className="country-index-content">
        <FifaRankingTable
          rows={getFullFifaRanking(locale)}
          labels={{
            findCountry: t('findCountry'),
            rank: t('rank'),
            country: t('country'),
            points: t('points'),
            noResults: t('noResults'),
          }}
        />
      </div>
    </div>
  );
}
