'use client';

import { useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { Flag } from '@/components/shared/Flag';
import type { ResolvedFifaRankingRow } from '@/lib/constants/fifa-ranking';
import type { Locale } from '@/lib/i18n/config';

const FIFA_MEN_RANKINGS = 'https://inside.fifa.com/fifa-rankings/world-ranking/men';

interface Props {
  rows: ResolvedFifaRankingRow[];
  locale: Locale;
  published: { dateTime: string; text: string };
  labels: {
    caption: string;
    findCountry: string;
    clearCountry: string;
    latest: string;
    rank: string;
    country: string;
    points: string;
    noResults: string;
  };
}

function searchText(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\p{M}ـ]/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Full FIFA ranking list (all nations) with a client-side "find country" filter.
 * Rows are pre-resolved server-side (localized name + flag code); this component only filters
 * and renders. React Compiler memoizes the derived list, so no manual useMemo.
 */
export function FifaRankingTable({ rows, locale, published, labels }: Props) {
  const [query, setQuery] = useState('');
  const filterInput = useRef<HTMLInputElement>(null);
  const pointFormat = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const q = searchText(query);
  const filtered = q
    ? rows.filter((r) => searchText(r.name).includes(q) || r.code.toLowerCase().includes(q))
    : rows;

  return (
    <div className="country-panel country-ranking-panel">
      <div className="country-ranking-toolbar">
        <div className="country-ranking-filter">
          <Search aria-hidden="true" size={17} />
          <input
            ref={filterInput}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.findCountry}
            aria-label={labels.findCountry}
          />
          {query && (
            <button
              type="button"
              aria-label={labels.clearCountry}
              onClick={() => {
                setQuery('');
                filterInput.current?.focus();
              }}
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="country-ranking-source">
          <time dateTime={published.dateTime}>{published.text}</time>
          <a href={FIFA_MEN_RANKINGS}>
            {labels.latest}
            <ArrowUpRight className="country-chevron" size={14} aria-hidden="true" />
          </a>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="country-ranking-empty" role="status">
          {labels.noResults}
        </p>
      ) : (
        <table className="country-ranking-table">
          <caption className="country-ranking-caption">{labels.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{labels.rank}</th>
              <th scope="col">{labels.country}</th>
              <th scope="col">{labels.points}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.code} data-home-country={r.code === 'MAR' || undefined}>
                <td>
                  <bdi>{r.rank}</bdi>
                </td>
                <td>
                  <div className="country-ranking-country">
                    <Flag countryCode={r.iso2} isNational size={21} name={r.name} label={r.code} />
                    <bdi>{r.name}</bdi>
                  </div>
                </td>
                <td>
                  <bdi>{pointFormat.format(r.points)}</bdi>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
