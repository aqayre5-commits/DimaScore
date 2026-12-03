import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/i18n/config';
import {
  countriesDirectoryPath,
  countryRankingsPath,
  nationalTeamsDirectoryPath,
} from '@/lib/seo/country-directory-url';

interface Props {
  locale: Locale;
  view: 'countries' | 'teams' | 'rankings';
  description?: string;
}

export async function CountriesDirectoryHeader({ locale, view, description }: Props) {
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });
  const countriesHref = countriesDirectoryPath(locale);
  const tabs = [
    { view: 'countries', href: countriesHref },
    { view: 'teams', href: nationalTeamsDirectoryPath(locale) },
    { view: 'rankings', href: countryRankingsPath(locale) },
  ] as const;
  const title = t(view);
  const subtitle = description ?? (view === 'countries' ? t('countriesDescription') : undefined);

  return (
    <>
      <nav aria-label={t('breadcrumb')} className="country-breadcrumb">
        <Link href={`/${locale}`} prefetch={false}>
          {t('home')}
        </Link>
        <ChevronRight aria-hidden="true" className="country-chevron" />
        {view !== 'countries' && (
          <>
            <Link href={countriesHref} prefetch={false}>
              {t('countries')}
            </Link>
            <ChevronRight aria-hidden="true" className="country-chevron" />
          </>
        )}
        <span aria-current="page">{title}</span>
      </nav>
      <header className="country-identity country-index-identity">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </header>
      <nav aria-label={t('countries')} className="country-tabs country-index-tabs">
        {tabs.map((tab) => (
          <Link
            key={tab.view}
            href={tab.href}
            aria-current={view === tab.view ? 'page' : undefined}
            prefetch={false}
          >
            {t(tab.view)}
          </Link>
        ))}
      </nav>
    </>
  );
}
