'use client';

import { useId } from 'react';
import { usePathname } from 'next/navigation';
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
  Star,
  Trophy,
} from 'lucide-react';
import { IntentLink } from '@/components/shared/IntentLink';
import { TeamMark } from '@/components/shared/TeamMark';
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
  icon?: 'rankings' | 'standings' | 'fixtures' | 'calendar';
}

export interface RailSection {
  id?: RailCupSectionId | 'rankings';
  label?: string;
  entries: RailEntry[];
}

export interface RailGroup {
  id: RailNavCategoryId | 'footballHubs';
  label: string;
  sections: RailSection[];
  directory?: { href: string; label: string };
}

export interface RailLabels {
  nav: string;
  overall: string;
  favourites: string;
  noFavourites: string;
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

function EntryLink({ entry, path }: { entry: RailEntry; path: string }) {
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
      <bdi>{entry.label}</bdi>
    </IntentLink>
  );
}

function RailSectionLinks({ section, path }: { section: RailSection; path: string }) {
  return (
    <div>
      {section.label && <p className="competition-rail-subgroup">{section.label}</p>}
      <ul>
        {section.entries.map((entry) => (
          <li key={entry.href}>
            <EntryLink entry={entry} path={path} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CompetitionRail({ homeHref, groups, labels }: CompetitionRailProps) {
  const pathname = normalisePath(usePathname());
  const id = useId();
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
  const currentGroup = groups.find(
    (group) =>
      (group.directory && onDestination(pathname, group.directory.href)) ||
      group.sections.some((section) =>
        section.entries.some((entry) => onDestination(pathname, entry.href)),
      ),
  );
  const homeCurrent = pathname === normalisePath(homeHref);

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

      <div key={pathname} className="competition-rail-block">
        {groups.map((group) => {
          const Icon = categoryIcons[group.id];
          const active = group.id === currentGroup?.id;
          return (
            <details
              key={group.id}
              name={`${id}-groups`}
              open={active}
              data-rail-category={group.id}
              data-active-category={active || undefined}
            >
              <summary className="competition-rail-summary">
                <Icon className="competition-rail-icon" aria-hidden="true" />
                <span>{group.label}</span>
                <ChevronDown className="competition-rail-chevron" aria-hidden="true" />
              </summary>
              <div className="competition-rail-branches">
                {group.directory && (
                  <IntentLink
                    className="competition-rail-row competition-rail-all"
                    href={group.directory.href}
                    aria-current={
                      pathname === normalisePath(group.directory.href) ? 'page' : undefined
                    }
                  >
                    <ArrowRight className="competition-rail-icon" aria-hidden="true" />
                    <span>{group.directory.label}</span>
                  </IntentLink>
                )}
                {group.sections.map((section) => (
                  <RailSectionLinks
                    key={section.id ?? group.id}
                    section={section}
                    path={pathname}
                  />
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </nav>
  );
}
