import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import {
  RAIL_NAV_CATEGORY_ORDER,
  type RailNavCategoryId,
} from '@/lib/constants/competition-directory';
import { getRailProps } from '@/components/match/centre/rail-props';
import { IntentLink } from '@/components/shared/IntentLink';
import { TeamMark } from '@/components/shared/TeamMark';
import { requireLocale } from '@/lib/i18n/require-locale';
import { defaultLocale, locales, type Locale } from '@/lib/i18n/config';
import { BASE_URL } from '@/lib/constants/site';
import './competition-directory.css';

const groups = RAIL_NAV_CATEGORY_ORDER.filter((group) => group !== 'countries');

function isGroup(value: string): value is Exclude<RailNavCategoryId, 'countries'> {
  return groups.some((group) => group === value);
}

type PageProps = { params: Promise<{ locale: string; group: string }> };

export function generateStaticParams() {
  return groups.map((group) => ({ group }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale: rawLocale, group } = await params;
  const locale = requireLocale(rawLocale);
  if (!isGroup(group)) notFound();
  const t = await getTranslations({ locale, namespace: 'matchCentre.rail' });
  const path = (language: string) => `${BASE_URL}/${language}/competitions/${group}`;
  return {
    title: `${t(`group.${group}`)} | DimaScore`,
    alternates: {
      canonical: path(locale),
      languages: Object.fromEntries([
        ...locales.map((language) => [language, path(language)]),
        ['x-default', path(defaultLocale)],
      ]),
    },
  };
}

async function DirectoryItems({ locale, group }: { locale: Locale; group: RailNavCategoryId }) {
  const [rail, t] = await Promise.all([
    getRailProps(locale),
    getTranslations({ locale, namespace: 'leaguePage' }),
  ]);
  const directory = rail.groups.find((section) => section.id === group);
  if (!directory?.href) notFound();

  const sections = directory.sections.filter((section) => section.entries.length > 0);

  return (
    <>
      {sections.length === 0 && <p>{t('noDataForCompetition')}</p>}
      {sections.map((section) => (
        <section key={section.id ?? group}>
          {section.label && <h2>{section.label}</h2>}
          <ul aria-label={section.label ?? directory.allLabel}>
            {section.entries.map((entry) => (
              <li key={entry.id}>
                <IntentLink href={entry.href} className="ds-competition-directory-link">
                  <TeamMark src={entry.logo} name={entry.label} variant="competition" size={25} />
                  <span>
                    <bdi>{entry.label}</bdi>
                    {entry.area && <small>{entry.area}</small>}
                  </span>
                  <ChevronRight aria-hidden="true" size={16} />
                </IntentLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export default async function CompetitionDirectory({ params }: PageProps) {
  const { locale: rawLocale, group } = await params;
  const locale = requireLocale(rawLocale);
  if (!isGroup(group)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'matchCentre.rail' });

  return (
    <div className="ds-competition-directory">
      <h1>{t(`all.${group}`)}</h1>
      <Suspense>
        <DirectoryItems locale={locale} group={group} />
      </Suspense>
    </div>
  );
}
