import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { BASE_URL } from '@/lib/constants/site';
import type { DirectoryCountry } from '@/lib/directory/country';
import { defaultLocale, locales, type Locale } from '@/lib/i18n/config';
import { hubOgImage } from '@/lib/seo/hub-og-image';
import {
  countriesDirectoryPath,
  countryDirectoryPath,
  type CountryDirectoryQuery,
} from '@/lib/seo/country-directory-url';
import { CountryDirectoryContent } from './CountryDirectoryContent';
import { DirectoryFlag } from './DirectoryFlag';
import './country-directory.css';

function directoryAlternates(path: (locale: Locale) => string, locale: Locale) {
  const languages = Object.fromEntries(locales.map((loc) => [loc, `${BASE_URL}${path(loc)}`]));
  return {
    canonical: `${BASE_URL}${path(locale)}`,
    languages: { ...languages, 'x-default': `${BASE_URL}${path(defaultLocale)}` },
  };
}

export async function directoryIndexMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });
  return {
    title: t('countriesTitle'),
    description: t('countriesDescription'),
    alternates: directoryAlternates(countriesDirectoryPath, locale),
  };
}

const ogLocales: Record<Locale, string> = { en: 'en', fr: 'fr_MA', ar: 'ar_MA' };

export async function countryDirectoryMetadata(locale: Locale, country: DirectoryCountry): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });
  const title = t('metaTitle', { country: country.name });
  const description = t('metaDescription', { country: country.name });
  const alternates = directoryAlternates((loc) => countryDirectoryPath(loc, country.code), locale);
  const images = country.code === 'MA' ? hubOgImage('edition-maroc', locale, title) : null;

  return {
    title,
    description,
    alternates,
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      siteName: 'DimaScore',
      locale: ogLocales[locale],
      type: 'website',
      ...(images && { images: images.og }),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(images && { images: images.twitter }),
    },
  };
}

export type DirectoryPageParams = Promise<{ locale: string }>;

export async function CountryDirectoryPage({
  locale,
  country,
  searchParams,
}: {
  locale: Locale;
  country: DirectoryCountry;
  searchParams: Promise<CountryDirectoryQuery>;
}) {
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });

  return (
    <div className="country-directory" data-directory-country={country.code}>
      <nav aria-label={t('breadcrumb')} className="country-breadcrumb">
        <Link href={`/${locale}`} prefetch={false}>{t('home')}</Link>
        <ChevronRight aria-hidden="true" className="country-chevron" />
        <Link href={countriesDirectoryPath(locale)} prefetch={false}>{t('countries')}</Link>
        <ChevronRight aria-hidden="true" className="country-chevron" />
        <span aria-current="page">{country.name}</span>
      </nav>
      <header className="country-identity">
        <DirectoryFlag country={country} className="country-country-flag" width={68} height={46} />
        <div>
          <h1>{country.name}</h1>
          <p>{t('subtitle')}</p>
        </div>
      </header>
      <Suspense fallback={<div aria-hidden="true" className="country-body-placeholder" />}>
        <CountryDirectoryContent locale={locale} country={country} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
