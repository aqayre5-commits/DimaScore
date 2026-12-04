'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { DirectoryFlag } from '@/components/directory/DirectoryFlag';
import { TeamMark } from '@/components/shared/TeamMark';
import { useFollows } from '@/hooks/useFollows';
import {
  matchesRailSearch,
  type CompetitionRailProps,
  type RailCountry,
  type RailEntry,
  type RailGroup,
} from './competition-rail-data';
import {
  updateCompetitionRail,
  useCompetitionRailState,
  type RailMode,
} from './competition-rail-state';
import './competition-rail.css';

export type { CompetitionRailProps } from './competition-rail-data';
export type CompetitionCategory = Extract<RailGroup['id'], 'leagues' | 'cups' | 'tournaments'>;

const railScroller = '.ds-site-rail-scroll, .mc-sheet';
const previewSize = 4;
const modes: RailMode[] = ['type', 'country'];

function normalisePath(path: string) {
  const [pathname] = path.split(/[?#]/, 1);
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  try {
    return decodeURI(trimmed);
  } catch {
    return trimmed;
  }
}

function matchesDestination(path: string, href: string) {
  const destination = normalisePath(href);
  return path === destination || path.startsWith(destination + '/');
}

function currentDestination(entries: RailEntry[], path: string) {
  return entries.reduce<string | undefined>(
    (active, { href }) =>
      matchesDestination(path, href) && href.length > (active?.length ?? 0) ? href : active,
    undefined,
  );
}

function searchEntries(entries: RailEntry[], query: string) {
  return entries.filter(({ label, searchTerms }) =>
    matchesRailSearch(query, [label, ...searchTerms]),
  );
}

function focusInRail(element: HTMLElement | null | undefined) {
  if (!element) return;
  element.focus({ preventScroll: true });
  const scroller = element.closest<HTMLElement>(railScroller);
  if (!scroller) return;
  const row = element.getBoundingClientRect();
  const viewport = scroller.getBoundingClientRect();
  const inset = 3;
  const stickyHeader = Number.parseFloat(getComputedStyle(scroller).scrollPaddingBlockStart) || 0;
  const top = viewport.top + stickyHeader + inset;
  if (row.top < top) {
    scroller.scrollTop -= top - row.top;
  } else if (row.bottom > viewport.bottom - inset) {
    scroller.scrollTop += row.bottom - viewport.bottom + inset;
  }
}

function CompetitionList({
  entries,
  currentHref,
  path,
  id,
}: {
  entries: RailEntry[];
  currentHref?: string;
  path: string;
  id?: string;
}) {
  return (
    <ul id={id}>
      {entries.map((entry) => {
        const active = currentHref === entry.href;
        return (
          <li key={entry.href}>
            <Link
              href={entry.href}
              prefetch={false}
              className="competition-rail-row"
              data-current={active || undefined}
              aria-current={
                active ? (path === normalisePath(entry.href) ? 'page' : 'location') : undefined
              }
            >
              <TeamMark
                alt=""
                className="competition-rail-mark"
                src={entry.logo}
                name={entry.label}
                variant="competition"
                size={24}
              />
              <bdi>{entry.label}</bdi>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function RailSearch({
  mode,
  query,
  onChange,
  inputRef,
}: {
  mode: RailMode;
  query: string;
  onChange: (value: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const t = useTranslations('matchCentre.rail');
  const label = t(mode === 'type' ? 'findCompetition' : 'findCountry');

  return (
    <div className="competition-rail-search">
      <Search className="competition-rail-icon" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(event) => onChange(event.target.value)}
      />
      {query && (
        <button
          type="button"
          className="competition-rail-clear"
          aria-label={t('clearSearch')}
          onClick={() => {
            onChange('');
            inputRef.current?.focus({ preventScroll: true });
          }}
        >
          <X className="competition-rail-icon" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function CompetitionCategoryList({
  groups,
  category,
}: {
  groups: RailGroup[];
  category: CompetitionCategory;
}) {
  const t = useTranslations('matchCentre.rail');
  const path = normalisePath(usePathname());
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const entries = groups.find(({ id }) => id === category)?.entries ?? [];
  const visible = query.trim() ? searchEntries(entries, query) : entries;

  return (
    <nav
      className="competition-rail"
      data-competition-rail
      data-rail-category={category}
      aria-label={t('group.' + category)}
    >
      <RailSearch mode="type" query={query} onChange={setQuery} inputRef={searchInput} />
      {visible.length > 0 ? (
        <CompetitionList
          entries={visible}
          currentHref={currentDestination(entries, path)}
          path={path}
        />
      ) : (
        <p className="competition-rail-empty" role="status">
          {t('noCompetitions')}
        </p>
      )}
    </nav>
  );
}

export function CompetitionFavourites({ groups }: { groups: RailGroup[] }) {
  const t = useTranslations('matchCentre.rail');
  const path = normalisePath(usePathname());
  const { followedComps } = useFollows();
  const entries = groups.flatMap((group) => group.entries);
  const favourites = Array.from(followedComps, (competitionId) =>
    entries.find((entry) => entry.id === competitionId),
  ).filter((entry) => entry !== undefined);

  return (
    <nav className="competition-rail" data-competition-favourites aria-label={t('favourites')}>
      {favourites.length > 0 ? (
        <CompetitionList entries={favourites} path={path} />
      ) : (
        <p className="competition-rail-empty" role="status">
          {t('noFavourites')}
        </p>
      )}
    </nav>
  );
}

function CountryFlag({ country }: { country: RailCountry }) {
  return (
    <span className="competition-rail-flag" aria-hidden="true">
      <DirectoryFlag
        country={{ code: country.code, name: country.label, flagUrl: country.flag }}
        className="competition-rail-flag-image"
        width={24}
        height={16}
      />
    </span>
  );
}

export function CompetitionRail({
  groups,
  countries,
  countriesHref,
  rankingsHref,
  inSheet = false,
}: CompetitionRailProps & { inSheet?: boolean }) {
  const t = useTranslations('matchCentre.rail');
  const path = normalisePath(usePathname());
  const id = useId();
  const browse = useCompetitionRailState();
  const { mode } = browse;
  const query = browse.searches[mode];
  const hasQuery = query.trim().length > 0;
  const country =
    mode === 'country' ? countries.find(({ code }) => code === browse.countryCode) : undefined;
  const rail = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const countryBack = useRef<HTMLButtonElement>(null);
  const countryScroll = useRef(0);
  const pendingFocus = useRef<'detail' | { code: string } | null>(null);
  const firstNewRow = useRef<string | null>(null);
  const currentHref = currentDestination(
    groups.flatMap(({ entries }) => entries),
    path,
  );

  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    const scroller = rail.current?.closest<HTMLElement>(railScroller);
    if (target === 'detail' && country) {
      if (scroller) scroller.scrollTop = 0;
      focusInRail(countryBack.current);
    } else if (target !== 'detail' && !country) {
      if (scroller) scroller.scrollTop = countryScroll.current;
      focusInRail(
        rail.current?.querySelector<HTMLElement>(
          '[data-rail-country="' + CSS.escape(target.code) + '"]',
        ) ?? searchInput.current,
      );
    }
    pendingFocus.current = null;
  }, [country]);

  useLayoutEffect(() => {
    const listId = firstNewRow.current;
    if (!listId) return;
    firstNewRow.current = null;
    const addedRow = rail.current?.querySelector<HTMLElement>(
      '#' + CSS.escape(listId) + ' li:nth-child(' + (previewSize + 1) + ') a',
    );
    focusInRail(addedRow);
  }, [browse.expanded]);

  function chooseMode(next: RailMode) {
    if (mode === next) return;
    updateCompetitionRail({ mode: next, countryCode: null });
  }

  function browseWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') return;
    event.preventDefault();
    const next =
      key === 'Home' ? 'type' : key === 'End' ? 'country' : mode === 'type' ? 'country' : 'type';
    chooseMode(next);
    rail.current?.querySelector<HTMLElement>('[data-rail-mode="' + next + '"]')?.focus({
      preventScroll: true,
    });
  }

  function updateSearch(value: string) {
    updateCompetitionRail({ searches: { ...browse.searches, [mode]: value } });
  }

  function openCountry(code: string) {
    countryScroll.current = rail.current?.closest<HTMLElement>(railScroller)?.scrollTop ?? 0;
    pendingFocus.current = 'detail';
    updateCompetitionRail({ countryCode: code });
  }

  function backToCountries(code: string) {
    pendingFocus.current = { code };
    updateCompetitionRail({ countryCode: null });
  }

  function toggleGroup(group: RailGroup['id'], contentsId?: string) {
    const next = !browse.expanded[group];
    if (next && contentsId) firstNewRow.current = contentsId;
    updateCompetitionRail({ expanded: { ...browse.expanded, [group]: next } });
  }

  const typeGroups =
    mode === 'type' && hasQuery
      ? groups
          .map((group) => ({
            ...group,
            entries: searchEntries(group.entries, query),
          }))
          .filter((group) => group.entries.length > 0)
      : groups;
  const countryList =
    mode === 'country' && hasQuery && !country
      ? countries.filter(({ label, code, searchTerms }) =>
          matchesRailSearch(query, searchTerms ?? [label, code]),
        )
      : countries;

  return (
    <nav ref={rail} className="competition-rail" data-competition-rail aria-label={t('navigation')}>
      {!inSheet && <h2 className="competition-rail-heading">{t('competitions')}</h2>}
      <div className="competition-rail-modes" role="tablist" aria-label={t('browseMode')}>
        {modes.map((candidate) => (
          <button
            key={candidate}
            type="button"
            role="tab"
            id={id + '-mode-' + candidate}
            data-rail-mode={candidate}
            aria-controls={id + '-panel-' + candidate}
            aria-selected={mode === candidate}
            tabIndex={mode === candidate ? 0 : -1}
            onClick={() => chooseMode(candidate)}
            onKeyDown={browseWithKeyboard}
          >
            {t(candidate === 'type' ? 'byType' : 'byCountry')}
          </button>
        ))}
      </div>

      <div
        className="competition-rail-panel"
        role="tabpanel"
        id={id + '-panel-type'}
        aria-labelledby={id + '-mode-type'}
        hidden={mode !== 'type'}
      >
        {mode === 'type' && (
          <>
            <RailSearch mode={mode} query={query} onChange={updateSearch} inputRef={searchInput} />
            {typeGroups.length === 0 && (
              <p className="competition-rail-empty" role="status">
                {t('noCompetitions')}
              </p>
            )}
            {typeGroups.map((group) => {
              const groupId = id + '-group-' + group.id;
              const primary = group.id === 'leagues' || group.id === 'cups';
              const expanded = !!browse.expanded[group.id];
              const groupLabel = t('group.' + group.id);
              if (primary || hasQuery) {
                const visible =
                  expanded || hasQuery ? group.entries : group.entries.slice(0, previewSize);
                return (
                  <section
                    key={group.id}
                    className="competition-rail-group"
                    data-rail-category={group.id}
                  >
                    <h3 className="competition-rail-group-heading">{groupLabel}</h3>
                    <CompetitionList
                      entries={visible}
                      currentHref={currentHref}
                      path={path}
                      id={groupId}
                    />
                    {!hasQuery && group.entries.length > previewSize && (
                      <button
                        type="button"
                        className="competition-rail-action"
                        aria-controls={groupId}
                        aria-expanded={expanded}
                        onClick={() => toggleGroup(group.id, groupId)}
                      >
                        <span>
                          {t(
                            expanded
                              ? 'showFewer'
                              : group.id === 'leagues'
                                ? 'allLeagues'
                                : 'allCups',
                          )}
                        </span>
                        <ChevronRight
                          className="competition-rail-icon competition-rail-direction"
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </section>
                );
              }
              return (
                <section
                  key={group.id}
                  className="competition-rail-group"
                  data-rail-category={group.id}
                >
                  <h3 className="competition-rail-group-heading">
                    <button
                      type="button"
                      className="competition-rail-summary"
                      aria-controls={groupId}
                      aria-expanded={expanded}
                      onClick={() => toggleGroup(group.id)}
                    >
                      <span>{groupLabel}</span>
                      <ChevronDown className="competition-rail-chevron" aria-hidden="true" />
                    </button>
                  </h3>
                  <div id={groupId} hidden={!expanded}>
                    {expanded && (
                      <CompetitionList
                        entries={group.entries}
                        currentHref={currentHref}
                        path={path}
                      />
                    )}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </div>

      <div
        className="competition-rail-panel"
        role="tabpanel"
        id={id + '-panel-country'}
        aria-labelledby={id + '-mode-country'}
        hidden={mode !== 'country'}
      >
        {mode === 'country' &&
          (country ? (
            <>
              <button
                type="button"
                className="competition-rail-back"
                ref={countryBack}
                onClick={() => backToCountries(country.code)}
              >
                <ArrowLeft
                  className="competition-rail-icon competition-rail-direction"
                  aria-hidden="true"
                />
                <span>{t('backToCountries')}</span>
              </button>
              <h3 className="competition-rail-country-heading">
                <CountryFlag country={country} />
                <bdi>{country.label}</bdi>
              </h3>
              {(['leagues', 'cups'] as const).map(
                (group) =>
                  country[group].length > 0 && (
                    <section key={group} className="competition-rail-group">
                      <h4 className="competition-rail-group-heading">{t('group.' + group)}</h4>
                      <CompetitionList
                        entries={country[group]}
                        currentHref={currentHref}
                        path={path}
                      />
                    </section>
                  ),
              )}
              {country.hubHref && (
                <Link
                  className="competition-rail-hub"
                  href={country.hubHref}
                  prefetch={false}
                  aria-current={path === normalisePath(country.hubHref) ? 'page' : undefined}
                >
                  <bdi>{t('countryFootball', { country: country.label })}</bdi>
                  <ArrowRight
                    className="competition-rail-icon competition-rail-direction"
                    aria-hidden="true"
                  />
                </Link>
              )}
            </>
          ) : (
            <>
              <RailSearch
                mode={mode}
                query={query}
                onChange={updateSearch}
                inputRef={searchInput}
              />
              {countryList.length === 0 && (
                <p className="competition-rail-empty" role="status">
                  {t('noCountries')}
                </p>
              )}
              <ul className="competition-rail-country-list">
                {countryList.map((item, index) => (
                  <li
                    key={item.code}
                    data-featured-end={
                      (!hasQuery && item.code === 'DZ' && index < countryList.length - 1) ||
                      undefined
                    }
                  >
                    <button
                      type="button"
                      className="competition-rail-country-row"
                      data-rail-country={item.code}
                      onClick={() => openCountry(item.code)}
                    >
                      <CountryFlag country={item} />
                      <bdi>{item.label}</bdi>
                      <ChevronRight
                        className="competition-rail-icon competition-rail-direction"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="competition-rail-other-links">
                <Link href={countriesHref} prefetch={false} className="competition-rail-action">
                  {t('allCountries')}
                </Link>
                <Link href={rankingsHref} prefetch={false} className="competition-rail-action">
                  {t('rankings')}
                </Link>
              </div>
            </>
          ))}
      </div>
    </nav>
  );
}
