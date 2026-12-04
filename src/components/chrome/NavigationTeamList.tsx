'use client';

import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Flag } from '@/components/shared/Flag';
import type { SearchResults } from '@/lib/db/queries/search';
import type { Locale } from '@/lib/i18n/config';
import { arabicTeamName } from '@/lib/i18n/localized-names';
import { teamHref } from '@/lib/team/hub-paths';

export function NavigationTeamList({ national }: { national: boolean }) {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const t = useTranslations('topbar');
  const tSearch = useTranslations('search');
  const tRail = useTranslations('matchCentre.rail');
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const trimmed = query.trim();
  const term = trimmed.length >= 2 ? trimmed : '';
  const waiting = term !== '' && term !== debouncedQuery;
  const scope = national ? 'national-teams' : 'clubs';

  useEffect(() => {
    if (!term) return;
    const timer = window.setTimeout(() => setDebouncedQuery(term), 200);
    return () => window.clearTimeout(timer);
  }, [term]);

  const results = useQuery({
    queryKey: ['navigation-team-search', scope, term],
    enabled: !waiting,
    retry: false,
    async queryFn({ signal }): Promise<SearchResults['teams']> {
      const params = new URLSearchParams({ scope, q: term, limit: '8' });
      const response = await fetch(`/api/v1/search?${params}`, { signal });
      if (!response.ok) throw new Error('Team search unavailable');
      const data: SearchResults = await response.json();
      return data.teams;
    },
  });

  const label = t(national ? 'findNationalTeam' : 'findClub');
  const status =
    waiting || results.isPending
      ? tSearch('searching')
      : results.isError
        ? tSearch('unavailable')
        : results.data?.length
          ? null
          : tSearch('noResults');

  return (
    <div className="competition-rail navigation-team-list">
      <div className="competition-rail-search">
        <Search className="competition-rail-icon" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          autoComplete="off"
          aria-label={label}
          placeholder={label}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button
            type="button"
            className="competition-rail-clear"
            aria-label={tRail('clearSearch')}
            onClick={() => {
              setQuery('');
              input.current?.focus();
            }}
          >
            <X className="competition-rail-icon" aria-hidden="true" />
          </button>
        )}
      </div>
      {status ? (
        <p className="competition-rail-empty" role="status">
          {status}
        </p>
      ) : (
        <ul>
          {results.data?.map((team) => {
            const href = teamHref(locale, team);
            const name =
              arabicTeamName(team, locale) ?? team.name[locale] ?? team.name.en ?? team.code ?? '—';
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <li key={team.id}>
                <Link
                  className="competition-rail-row"
                  href={href}
                  prefetch={false}
                  aria-current={active ? (pathname === href ? 'page' : 'location') : undefined}
                  data-current={active || undefined}
                >
                  <Flag
                    className="competition-rail-mark"
                    size={22}
                    name={name}
                    countryCode={team.countryCode}
                    logoUrl={team.logoUrl}
                    teamId={team.id}
                    isNational={team.isNational ?? false}
                  />
                  <bdi>{name}</bdi>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
