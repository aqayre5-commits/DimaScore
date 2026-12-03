'use client';

import { useId, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ClipboardList,
  Flag,
  Earth,
  GitFork,
  House,
  LayoutGrid,
  ListOrdered,
  Search,
  Star,
  Trophy,
} from 'lucide-react';
import { IntentLink } from '@/components/shared/IntentLink';
import { TeamMark } from '@/components/shared/TeamMark';
import { SearchTrigger } from '@/components/chrome/SearchTrigger';
import { useFollows } from '@/hooks/useFollows';
import type { RailCupSectionId, RailNavCategoryId } from '@/lib/constants/competition-directory';
import './competition-rail.css';

export interface RailEntry {
  id: number | string;
  label: string;
  href: string;
  logo: string | null;
  /** Present for country directory links, whose marks are flags. */
  countryCode?: string;
  area?: string;
  aliases?: string[];
  icon?: 'rankings' | 'standings' | 'fixtures' | 'calendar';
}

export interface RailSection {
  id?: RailCupSectionId | 'rankings';
  label?: string;
  entries: RailEntry[];
  previewSize: number;
}

export type RailGroup = {
  label: string;
  sections: RailSection[];
} & (
  | { id: RailNavCategoryId; href: string; allLabel: string }
  | { id: 'footballHubs'; href?: never; allLabel?: never }
);

export interface RailLabels {
  nav: string;
  overall: string;
  favourites: string;
  noFavourites: string;
  find: string;
  searchPlaceholder: string;
  noResults: string;
}

export interface CompetitionRailProps {
  homeHref: string;
  groups: RailGroup[];
  labels: RailLabels;
}

const categoryIcons = {
  leagues: ListOrdered,
  cups: Trophy,
  tournaments: GitFork,
  countries: Earth,
  qualifiers: Flag,
  footballHubs: BookOpenText,
  other: LayoutGrid,
} satisfies Record<RailGroup['id'], typeof House>;

const entryIcons = {
  rankings: ChartNoAxesColumnIncreasing,
  standings: ListOrdered,
  fixtures: ClipboardList,
  calendar: CalendarDays,
} satisfies Record<NonNullable<RailEntry['icon']>, typeof House>;

function normalisePath(path: string) {
  const [pathname] = path.split(/[?#]/, 1);
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  try {
    return decodeURI(trimmed);
  } catch {
    return trimmed;
  }
}

function onDestination(path: string, href: string) {
  const destination = normalisePath(href);
  return path === destination || path.startsWith(`${destination}/`);
}

function normaliseSearch(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\p{M}ـ]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function sectionPreview(section: RailSection, path: string) {
  const rows = section.entries.slice(0, section.previewSize);
  const active = section.entries.find((entry) => onDestination(path, entry.href));
  if (active && rows.length && !rows.includes(active)) rows[rows.length - 1] = active;
  return rows;
}

function EntryLink({
  entry,
  path,
  category,
}: {
  entry: RailEntry;
  path: string;
  category?: string;
}) {
  const Icon = entry.icon ? entryIcons[entry.icon] : null;
  return (
    <IntentLink
      className="competition-rail-row"
      href={entry.href}
      aria-current={path === normalisePath(entry.href) ? 'page' : undefined}
      data-current={onDestination(path, entry.href) || undefined}
    >
      {Icon ? (
        <Icon className="competition-rail-icon" aria-hidden="true" />
      ) : (
        <TeamMark
          className="competition-rail-mark"
          src={entry.logo}
          name={entry.label}
          countryCode={entry.countryCode}
          isNational={entry.countryCode ? true : undefined}
          variant={entry.countryCode ? 'team' : 'competition'}
          size={22}
        />
      )}
      <span className="competition-rail-copy">
        <bdi>{entry.label}</bdi>
        {category && <small>{category}</small>}
      </span>
    </IntentLink>
  );
}

function RailSectionLinks({ section, path }: { section: RailSection; path: string }) {
  const t = useTranslations('matchCentre.rail');
  const [expanded, setExpanded] = useState(false);
  const preview = sectionPreview(section, path);
  const rest = section.entries.filter((entry) => !preview.includes(entry));

  return (
    <div>
      {section.label && <p className="competition-rail-subgroup">{section.label}</p>}
      <ul>
        {preview.map((entry) => (
          <li key={entry.href}>
            <EntryLink entry={entry} path={path} />
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <button
          type="button"
          className="competition-rail-row competition-rail-more"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          <ChevronDown className="competition-rail-icon" aria-hidden="true" />
          <span>{expanded ? t('showFewer') : t('showMore', { n: rest.length })}</span>
        </button>
      )}
      {expanded && (
        <ul>
          {rest.map((entry) => (
            <li key={entry.href}>
              <EntryLink entry={entry} path={path} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CompetitionRail({ homeHref, groups, labels }: CompetitionRailProps) {
  const pathname = normalisePath(usePathname());
  const id = useId();
  const t = useTranslations('matchCentre.rail');
  const { followedComps } = useFollows();
  const competitions = new Map<number, RailEntry>();
  for (const group of groups) {
    for (const section of group.sections) {
      for (const entry of section.entries) {
        if (typeof entry.id === 'number') competitions.set(entry.id, entry);
      }
    }
  }
  const favourites = Array.from(followedComps, (id) => competitions.get(id)).filter(
    (entry) => entry !== undefined,
  );
  const [search, setSearch] = useState({ pathname, value: '' });
  const value = search.pathname === pathname ? search.value : '';
  const query = normaliseSearch(value);
  const terms = query.split(' ');
  const results = query
    ? groups.flatMap((group) =>
        group.sections.flatMap((section) =>
          section.entries.flatMap((entry) => {
            const words = normaliseSearch(
              [entry.label, entry.area, ...(entry.aliases ?? [])].filter(Boolean).join(' '),
            );
            return terms.every((term) => words.includes(term)) ? [{ entry, group }] : [];
          }),
        ),
      )
    : [];
  const currentGroup = groups.find(
    (group) =>
      (group.href && onDestination(pathname, group.href)) ||
      group.sections.some((section) =>
        section.entries.some((entry) => onDestination(pathname, entry.href)),
      ),
  );
  const homeCurrent = pathname === normalisePath(homeHref);
  const initialGroup = currentGroup?.id ?? (homeCurrent ? 'leagues' : null);

  return (
    <nav className="competition-rail" data-competition-rail aria-label={labels.nav}>
      <ul className="competition-rail-utilities">
        <li>
          <IntentLink
            className="competition-rail-row competition-rail-utility"
            href={homeHref}
            aria-current={homeCurrent ? 'page' : undefined}
          >
            <House className="competition-rail-icon" aria-hidden="true" />
            <span>{labels.overall}</span>
          </IntentLink>
        </li>
        <li>
          <details data-rail-favourites>
            <summary className="competition-rail-summary competition-rail-utility">
              <Star
                className="competition-rail-icon"
                data-saved={favourites.length > 0 || undefined}
                aria-hidden="true"
              />
              <span>{labels.favourites}</span>
              <ChevronDown className="competition-rail-chevron" aria-hidden="true" />
            </summary>
            <div className="competition-rail-branches">
              {favourites.length ? (
                <ul>
                  {favourites.map((entry) => (
                    <li key={entry.href}>
                      <EntryLink entry={entry} path="" />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="competition-rail-empty">{labels.noFavourites}</p>
              )}
            </div>
          </details>
        </li>
      </ul>

      <div className="competition-rail-block">
        <div role="search" aria-label={labels.find}>
          <label className="sr-only" htmlFor={`${id}-search`}>
            {labels.find}
          </label>
          <div className="competition-rail-input">
            <Search className="competition-rail-icon" aria-hidden="true" />
            <input
              id={`${id}-search`}
              type="search"
              autoComplete="off"
              aria-controls={`${id}-results`}
              placeholder={labels.searchPlaceholder}
              value={value}
              onChange={(event) => setSearch({ pathname, value: event.currentTarget.value })}
              onKeyDown={(event) => {
                if (event.key !== 'Escape' || !value) return;
                event.preventDefault();
                event.stopPropagation();
                setSearch({ pathname, value: '' });
              }}
            />
          </div>
        </div>
        <p className="sr-only" role="status">
          {query &&
            (results.length ? t('resultCount', { count: results.length }) : labels.noResults)}
        </p>
        <div id={`${id}-results`} data-rail-search-results hidden={!query}>
          {results.length ? (
            <ul>
              {results.map(({ entry, group }) => (
                <li key={entry.href}>
                  <EntryLink entry={entry} path={pathname} category={group.label} />
                </li>
              ))}
            </ul>
          ) : (
            query && <p className="competition-rail-empty">{labels.noResults}</p>
          )}
          {query.length >= 2 && (
            <SearchTrigger label={t('searchTeamsPlayers')} initialQuery={value.trim()} />
          )}
        </div>
      </div>

      <div key={pathname} className="competition-rail-block" hidden={!!query}>
        {groups.map((group) => {
          const Icon = categoryIcons[group.id];
          return (
            <details
              key={group.id}
              name={`${id}-groups`}
              open={group.id === initialGroup}
              data-rail-category={group.id}
              data-active-category={group.id === currentGroup?.id || undefined}
            >
              <summary className="competition-rail-summary">
                <Icon className="competition-rail-icon" aria-hidden="true" />
                <span>{group.label}</span>
                <ChevronDown className="competition-rail-chevron" aria-hidden="true" />
              </summary>
              <div className="competition-rail-branches">
                {group.sections.map((section) => (
                  <RailSectionLinks
                    key={section.id ?? group.id}
                    section={section}
                    path={query ? '' : pathname}
                  />
                ))}
                {group.href && (
                  <IntentLink
                    className="competition-rail-row competition-rail-all"
                    href={group.href}
                    aria-current={
                      !query && pathname === normalisePath(group.href) ? 'page' : undefined
                    }
                    data-rail-all
                  >
                    <ArrowRight className="competition-rail-icon" aria-hidden="true" />
                    <span>{group.allLabel}</span>
                  </IntentLink>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </nav>
  );
}
