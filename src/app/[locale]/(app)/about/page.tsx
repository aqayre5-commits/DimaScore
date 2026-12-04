import type { Metadata } from 'next';
import Image from 'next/image';
import { setRequestLocale } from 'next-intl/server';
import { type Locale } from '@/lib/i18n/config';
import { SITE_PAGES_CONTENT } from '@/lib/constants/site-pages-content';
import { BASE_URL } from '@/lib/constants/site';
import { buildStaticPageMetadata } from '@/lib/seo/static-page-metadata';
import { buildAboutPageGraph } from '@/lib/seo/about-jsonld';
import { StaticPage } from '@/components/legal/StaticPage';
import { JsonLd } from '@/components/seo/JsonLd';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const content = SITE_PAGES_CONTENT[locale as Locale].about;
  return buildStaticPageMetadata(locale as Locale, 'about', content);
}

export default async function AboutPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const content = SITE_PAGES_CONTENT[locale as Locale].about;
  return (
    <>
      <JsonLd graph={buildAboutPageGraph(BASE_URL, locale, content)} />
      <StaticPage
        content={content}
        locale={locale as Locale}
        titleIcon={
          <Image
            src="/dimascore-logo.svg"
            alt=""
            width={56}
            height={56}
            className="shrink-0 object-contain"
            unoptimized
          />
        }
      />
    </>
  );
}
