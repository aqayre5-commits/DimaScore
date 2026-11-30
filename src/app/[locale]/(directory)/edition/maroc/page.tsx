import { countryDirectoryMetadata } from '@/lib/seo/country-directory-metadata';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import {
  CountryDirectoryPage,
  type DirectoryPageParams,
} from '@/components/directory/CountryDirectoryPage';
import { requireLocale } from '@/lib/i18n/require-locale';
import type { Locale } from '@/lib/i18n/config';
import type { CountryDirectoryQuery } from '@/lib/seo/country-directory-url';

async function morocco(locale: Locale) {
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });
  return { code: 'MA', name: t('morocco'), timeZone: 'Africa/Casablanca', flagUrl: '/flags/ma.svg' } as const;
}

export async function generateMetadata({ params }: { params: DirectoryPageParams }): Promise<Metadata> {
  const locale = requireLocale((await params).locale);
  return countryDirectoryMetadata(locale, await morocco(locale));
}

export default async function MoroccoEditionPage({
  params,
  searchParams,
}: {
  params: DirectoryPageParams;
  searchParams: Promise<CountryDirectoryQuery>;
}) {
  const locale = requireLocale((await params).locale);
  return <CountryDirectoryPage locale={locale} country={await morocco(locale)} searchParams={searchParams} />;
}
