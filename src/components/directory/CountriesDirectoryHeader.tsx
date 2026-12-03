import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/i18n/config';
import { countriesDirectoryPath, countryRankingsPath } from '@/lib/seo/country-directory-url';

interface Props {
  locale: Locale;
  view: 'countries' | 'rankings';
  description?: string;
}

export async function CountriesDirectoryHeader({ locale, view, description }: Props) {
  const t = await getTranslations({ locale, namespace: 'countryDirectory' });
  const countriesHref = countriesDirectoryPath(locale);
  const rankingsHref = countryRankingsPath(locale);
  const tabLabel = t('countries');
  const title = t(view);

  return (
    <>
      <nav aria-label={t('breadcrumb')} className="country-breadcrumb">
        <Link href={`/${locale}`} prefetch={false}>
          {t('home')}
        </Link>
        <ChevronRight aria-hidden="true" className="country-chevron" />
        {view === 'rankings' && (
          <>
            <Link href={countriesHref} prefetch={false}>
              {tabLabel}
            </Link>
            <ChevronRight aria-hidden="true" className="country-chevron" />
          </>
        )}
        <span aria-current="page">{title}</span>
      </nav>
      <header className="country-identity country-index-identity">
        <div>
          <h1>{title}</h1>
          <p>{description ?? t('countriesDescription')}</p>
        </div>
      </header>
      <nav aria-label={tabLabel} className="country-tabs country-index-tabs">
        <Link
          href={countriesHref}
          aria-current={view === 'countries' ? 'page' : undefined}
          prefetch={false}
        >
          {tabLabel}
        </Link>
        <Link
          href={rankingsHref}
          aria-current={view === 'rankings' ? 'page' : undefined}
          prefetch={false}
        >
          {t('rankings')}
        </Link>
      </nav>
    </>
  );
}
