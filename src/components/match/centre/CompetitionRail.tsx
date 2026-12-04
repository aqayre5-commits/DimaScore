'use client';

import { useId, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  House,
  Search,
  Star,
  X,
} from 'lucide-react';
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
  className,
}: {
  entries: RailEntry[];
  currentHref?: string;
  path: string;
  id?: string;
  className?: string;
}) {
  return (
    <ul id={id} className={className}>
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
  homeHref,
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
  const { followedComps } = useFollows();

  const entries = groups.flatMap((group) => group.entries);
  const currentEntry = entries.reduce<RailEntry | undefined>(
    (active, entry) =>
      matchesDestination(path, entry.href) && entry.href.length > (active?.href.length ?? 0)
        ? entry
        : active,
    undefined,
  );
  const currentHref = currentEntry?.href;
  const favourites = Array.from(followedComps, (competitionId) =>
    entries.find((entry) => entry.id === competitionId),
  ).filter((entry) => entry !== undefined);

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

  function searchBox() {
    const label = t(mode === 'type' ? 'findCompetition' : 'findCountry');
    return (
      <div className="competition-rail-search">
        <Search className="competition-rail-icon" aria-hidden="true" />
        <input
          ref={searchInput}
          type="search"
          aria-label={label}
          placeholder={label}
          value={query}
          onChange={(event) => updateSearch(event.target.value)}
        />
        {query && (
          <button
            type="button"
            className="competition-rail-clear"
            aria-label={t('clearSearch')}
            onClick={() => {
              updateSearch('');
              searchInput.current?.focus({ preventScroll: true });
            }}
          >
            <X className="competition-rail-icon" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  const typeGroups =
    mode === 'type' && hasQuery
      ? groups
          .map((group) => ({
            ...group,
            entries: group.entries.filter(({ label, searchTerms }) =>
              matchesRailSearch(query, [label, ...searchTerms]),
            ),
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
      <ul className="competition-rail-utilities">
        <li>
          <Link
            className="competition-rail-utility"
            href={homeHref}
            prefetch={false}
            aria-current={path === normalisePath(homeHref) ? 'page' : undefined}
          >
            <House className="competition-rail-icon" aria-hidden="true" />
            <span>{t('overall')}</span>
          </Link>
        </li>
        <li>
          <button
            type="button"
            className="competition-rail-utility"
            aria-controls={id + '-favourites'}
            aria-expanded={browse.favouritesOpen}
            onClick={() => updateCompetitionRail({ favouritesOpen: !browse.favouritesOpen })}
          >
            <Star className="competition-rail-icon" aria-hidden="true" />
            <span>{t('favourites')}</span>
          </button>
        </li>
      </ul>
      <div id={id + '-favourites'} hidden={!browse.favouritesOpen}>
        {favourites.length > 0 ? (
          <CompetitionList
            entries={favourites}
            path={path}
            className="competition-rail-favourites"
          />
        ) : (
          <p className="competition-rail-empty">{t('noFavourites')}</p>
        )}
      </div>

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
            {searchBox()}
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
              {searchBox()}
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
