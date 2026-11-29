'use client';

import { skipToken, useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useParams } from 'next/navigation';
import { MatchBoardPreview } from '@/components/match/centre/MatchBoard';
import type { Locale } from '@/lib/i18n/config';
import type { MatchHeaderPreview } from '@/lib/match-header-preview';
import { qk } from '@/lib/query-keys';
import { parseTrailingId } from '@/lib/seo/entity-slug';
import '@/components/match/centre/match-centre.css';

export default function MatchLoading() {
  const locale = useLocale() as Locale;
  const { id } = useParams<{ id: string }>();
  const fixtureId = parseTrailingId(id ?? '');
  const preview = useQuery<MatchHeaderPreview>({
    queryKey: qk.matchHeader(String(fixtureId)),
    queryFn: skipToken,
    staleTime: 30_000,
  });
  if (fixtureId && preview.data && preview.data.homeTeam && preview.data.awayTeam) {
    return <MatchBoardPreview fixture={preview.data} fixtureId={fixtureId} locale={locale} />;
  }
  return <div className="ds-route-fallback" aria-hidden />;
}
