'use client';

import { useState } from 'react';
import { Flag } from '@/components/shared/Flag';
import type { ResolvedFifaRankingRow } from '@/lib/constants/fifa-ranking';

interface Props {
  rows: ResolvedFifaRankingRow[];
  labels: {
    findCountry: string;
    rank: string;
    country: string;
    points: string;
    noResults: string;
  };
}

/**
 * Full FIFA ranking list (all nations) with a client-side "find country" filter.
 * Rows are pre-resolved server-side (localized name + flag code); this component only filters
 * and renders. React Compiler memoizes the derived list, so no manual useMemo.
 */
export function FifaRankingTable({ rows, labels }: Props) {
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
    : rows;

  return (
    <div className="country-panel">
      <div className="country-ranking-filter">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={labels.findCountry}
          aria-label={labels.findCountry}
        />
      </div>

      {filtered.length === 0 ? (
        <p className="country-ranking-empty" role="status">
          {labels.noResults}
        </p>
      ) : (
        <table className="country-ranking-table">
          <thead>
            <tr>
              <th scope="col">{labels.rank}</th>
              <th scope="col">{labels.country}</th>
              <th scope="col">{labels.points}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.code}>
                <td>
                  <bdi>{r.rank}</bdi>
                </td>
                <td>
                  <div className="country-ranking-country">
                    <Flag countryCode={r.iso2} isNational size={18} label={r.code} />
                    <bdi>{r.name}</bdi>
                  </div>
                </td>
                <td>
                  <bdi>{r.points.toFixed(2)}</bdi>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
