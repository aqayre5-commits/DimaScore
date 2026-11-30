import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CountryDirectoryPage } from '@/components/directory/CountryDirectoryPage';
import { countryDirectoryMetadata } from '@/lib/seo/country-directory-metadata';
import { getDirectoryCountry } from '@/lib/directory/country';
import { requireLocale } from '@/lib/i18n/require-locale';
import type { CountryDirectoryQuery } from '@/lib/seo/country-directory-url';

type Params = Promise<{ locale: string; countryCode: string }>;

async function routeCountry(params: Params) {
  const { locale: rawLocale, countryCode } = await params;
  const locale = requireLocale(rawLocale);
  const country = await getDirectoryCountry(countryCode, locale);
  if (!country) notFound();
  return { locale, country };
}

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, country } = await routeCountry(params);
  return countryDirectoryMetadata(locale, country);
}

async function CountryRoute({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<CountryDirectoryQuery>;
}) {
  const { locale, country } = await routeCountry(params);
  return <CountryDirectoryPage locale={locale} country={country} searchParams={searchParams} />;
}

export default function Page(props: { params: Params; searchParams: Promise<CountryDirectoryQuery> }) {
  return (
    <Suspense>
      <CountryRoute {...props} />
    </Suspense>
  );
}
