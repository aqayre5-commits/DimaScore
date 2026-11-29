import { Suspense } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { directoryIndexMetadata, type DirectoryPageParams } from '@/components/directory/CountryDirectoryPage';
import { DirectoryFlag } from '@/components/directory/DirectoryFlag';
import { getDirectoryCountries } from '@/lib/directory/country';
import { countryDirectoryPath } from '@/lib/seo/country-directory-url';
import { requireLocale } from '@/lib/i18n/require-locale';
import type { Locale } from '@/lib/i18n/config';
import '@/components/directory/country-directory.css';

export async function generateMetadata({ params }: { params: DirectoryPageParams }) {
  return directoryIndexMetadata(requireLocale((await params).locale));
}

async function CountryList({ locale }: { locale: Locale }) {
  const [countries, t] = await Promise.all([
    getDirectoryCountries(locale),
    getTranslations({ locale, namespace: 'countryDirectory' }),
  ]);
  if (!countries.length) return <p className="country-empty">{t('noCountries')}</p>;

  return (
    <ul className="country-index country-list">
      {countries.map((country) => (
        <li className="country-panel" key={country.code}>
          <Link className="country-directory-row" href={countryDirectoryPath(locale, country.code)} prefetch={false}>
            <DirectoryFlag country={country} className="country-squad-flag" width={25} height={18} />
            <strong className="country-row-copy">{country.name}</strong>
            <ChevronRight aria-hidden="true" className="country-chevron" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function CountriesPage({ params }: { params: DirectoryPageParams }) {
  const locale = requireLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });
  return (
    <div className="country-directory">
      <nav aria-label={t('breadcrumb')} className="country-breadcrumb">
        <Link href={`/${locale}`} prefetch={false}>{t('home')}</Link>
        <ChevronRight aria-hidden="true" className="country-chevron" />
        <span aria-current="page">{t('countries')}</span>
      </nav>
      <header className="country-identity">
        <div><h1>{t('countries')}</h1><p>{t('countriesDescription')}</p></div>
      </header>
      <Suspense fallback={<div aria-hidden="true" className="country-body-placeholder" />}>
        <CountryList locale={locale} />
      </Suspense>
    </div>
  );
}
