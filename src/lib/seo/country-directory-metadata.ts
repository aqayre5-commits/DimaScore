import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { BASE_URL } from '@/lib/constants/site';
import type { DirectoryCountry } from '@/lib/directory/country';
import { defaultLocale, locales, type Locale } from '@/lib/i18n/config';
import { hubOgImage } from '@/lib/seo/hub-og-image';
import {
  countriesDirectoryPath,
  countryDirectoryPath,
  countryRankingsPath,
  nationalTeamsDirectoryPath,
} from './country-directory-url';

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

export async function nationalTeamsDirectoryMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });
  return {
    title: t('teams'),
    description: t('nationalTeamsDescription'),
    alternates: directoryAlternates(nationalTeamsDirectoryPath, locale),
  };
}

const ogLocales: Record<Locale, string> = { en: 'en', fr: 'fr_MA', ar: 'ar_MA' };

export async function countryRankingsMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'homepage' });
  const title = t('fifaRankingPageTitle');
  const description = t('fifaRankingPageDescription');
  const alternates = directoryAlternates(countryRankingsPath, locale);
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
    },
  };
}

export async function countryDirectoryMetadata(
  locale: Locale,
  country: DirectoryCountry,
): Promise<Metadata> {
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
