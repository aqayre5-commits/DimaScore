import { getTranslations, setRequestLocale } from 'next-intl/server';
import { db } from '@/lib/db/client';
import { getTickerFixtures } from '@/lib/db/queries';
import { TickerStrip } from './TickerStrip';
import type { Locale } from '@/lib/i18n/config';

interface AdaptiveTopStripProps {
  locale: Locale;
}

/**
 * Global match ticker — renders at the top of every page.
 * Async RSC: fetches live or upcoming fixtures from DB on each page load.
 * Phase 7+ follow-up: TickerStrip subscribes to Pusher for live score pushes.
 */
export async function AdaptiveTopStrip({ locale }: AdaptiveTopStripProps) {
  setRequestLocale(locale);
  const [result, t] = await Promise.all([
    getTickerFixtures(db),
    getTranslations({ locale, namespace: 'topStrip' }),
  ]);

  if (result.mode === 'empty') {
    return (
      <section
        aria-label={t('tickerLabel')}
        className="sticky top-0 z-50 flex h-10 items-center justify-center bg-bg-surface-3 px-4"
      >
        <span className="text-sm text-text-secondary">{t('emptyState')}</span>
      </section>
    );
  }

  return (
    <section aria-label={t('tickerLabel')} className="sticky top-0 z-50 h-10 bg-bg-surface-3">
      <TickerStrip fixtures={result.fixtures} locale={locale} />
    </section>
  );
}
