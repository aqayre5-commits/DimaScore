'use client';

import { useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import Link from 'next/link';
import type { DirectoryCountry } from '@/lib/directory/country';
import { DirectoryFlag } from './DirectoryFlag';

type Entry = DirectoryCountry & { href: string };

function searchKey(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[\p{M}ـ]/gu, '')
    .toLowerCase()
    .trim();
}

export function CountryIndex({
  entries,
  labels,
}: {
  entries: Entry[];
  labels: { label: string; search: string; clear: string; noResults: string; rankings: string };
}) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const key = searchKey(query);
  const matches = key
    ? entries.filter(
        ({ name, code }) => searchKey(name).includes(key) || code.toLowerCase().includes(key),
      )
    : entries;

  return (
    <section aria-label={labels.label}>
      <div className="country-index-tools">
        <div className="country-ranking-filter">
          <Search aria-hidden="true" size={17} />
          <input
            ref={input}
            type="search"
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {query && (
            <button
              type="button"
              aria-label={labels.clear}
              onClick={() => {
                setQuery('');
                input.current?.focus();
              }}
            >
              <X aria-hidden="true" size={17} />
            </button>
          )}
        </div>
        <a className="country-inline-link" href="#fifa-rankings">
          {labels.rankings}
          <ChevronRight aria-hidden="true" className="country-chevron" />
        </a>
      </div>
      {matches.length ? (
        <ul className="country-index country-list">
          {matches.map((country) => (
            <li className="country-panel" key={country.code}>
              <Link className="country-directory-row" href={country.href} prefetch={false}>
                <DirectoryFlag
                  country={country}
                  className="country-squad-flag"
                  width={25}
                  height={18}
                />
                <strong className="country-row-copy">
                  <bdi>{country.name}</bdi>
                </strong>
                <ChevronRight aria-hidden="true" className="country-chevron" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="country-empty" role="status">
          {labels.noResults}
        </p>
      )}
    </section>
  );
}
