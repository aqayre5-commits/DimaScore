import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { AdaptiveTopStrip } from '@/components/chrome/AdaptiveTopStrip';
import { Topbar } from '@/components/chrome/Topbar';
import { Footer } from '@/components/chrome/Footer';
import { TodaysMatchLinks } from '@/components/chrome/TodaysMatchLinks';
import { MobileBottomTabBar } from '@/components/chrome/MobileBottomTabBar';
import { SiteNavigation } from '@/components/chrome/site-navigation';
import { QueryProvider } from '@/components/providers/QueryProvider';
import { VisibilityRefresh } from '@/components/providers/VisibilityRefresh';
import {
  CompetitionRail,
  type CompetitionRailProps,
} from '@/components/match/centre/CompetitionRail';
import { getRailProps } from '@/components/match/centre/rail-props';
import { mcFont } from '@/components/match/centre/font';
import type { Locale } from '@/lib/i18n/config';
import './site-shell.css';

async function SiteRail({ data }: { data: Promise<CompetitionRailProps> }) {
  return <CompetitionRail {...await data} />;
}

export async function AppShell({
  children,
  locale,
}: {
  children: React.ReactNode;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: 'chrome' });
  const rail = getRailProps(locale);

  return (
    <QueryProvider>
      <SiteNavigation rail={rail}>
        <VisibilityRefresh />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-accent-azure focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-bg-canvas"
        >
          {t('skipToContent')}
        </a>
        <Suspense fallback={<div className="ds-chrome-fallback sticky top-0 z-50 h-10" />}>
          <AdaptiveTopStrip locale={locale} />
        </Suspense>
        <Suspense
          fallback={
            <div className="ds-chrome-fallback sticky top-10 z-40 h-12 border-b border-border-subtle" />
          }
        >
          <Topbar />
        </Suspense>
        {/* Reserve at least one viewport (minus the 40px strip + 48px topbar) for the page, so the
          streamed "Today's matches" block and footer start below the fold instead of painting in
          view and being pushed down when the page body streams in (home CLS was 0.89, footer).
          Short static pages (StaticPage, FAQ) mark their root with data-fit-content and opt out,
          so they don't get a screen of blank space above the footer. */}
        <div className={`ds-public-shell ${mcFont.variable}`}>
          <aside className="ds-site-rail" data-site-rail>
            <div className="ds-site-rail-scroll">
              <Suspense fallback={null}>
                <SiteRail data={rail} />
              </Suspense>
            </div>
          </aside>
          <main
            id="main"
            className="ds-public-main min-h-[calc(100svh-88px)] min-w-0 has-[[data-fit-content]]:min-h-0"
          >
            {children}
          </main>
        </div>
        <Suspense>
          <TodaysMatchLinks locale={locale} />
        </Suspense>
        {/* Footer has no request-time reads (only its copyright year suspends), so it ships in the
          static shell instead of as one more streamed boundary competing with the page body. */}
        <Footer />
        <Suspense>
          <MobileBottomTabBar />
        </Suspense>
      </SiteNavigation>
    </QueryProvider>
  );
}
