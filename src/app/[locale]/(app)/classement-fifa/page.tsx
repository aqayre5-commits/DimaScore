import { permanentRedirect } from 'next/navigation';
import type { DirectoryPageParams } from '@/components/directory/CountryDirectoryPage';
import { requireLocale } from '@/lib/i18n/require-locale';
import { countryRankingsPath } from '@/lib/seo/country-directory-url';

export default async function LegacyFifaRankingPage({ params }: { params: DirectoryPageParams }) {
  permanentRedirect(countryRankingsPath(requireLocale((await params).locale)));
}
