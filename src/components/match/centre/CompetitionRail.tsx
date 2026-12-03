'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronRight,
  Flag,
  Earth,
  Flame,
  GitFork,
  House,
  LayoutGrid,
  ListOrdered,
  Star,
  Trophy,
  UsersRound,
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
  icon?: 'rankings';
}

export interface RailSection {
  id?: RailCupSectionId | 'directory';
  label?: string;
  entries: RailEntry[];
  previewSize?: number;
}

export interface RailGroup {
  id: RailNavCategoryId;
  label: string;
  sections: RailSection[];
  directory?: { href: string; label: string };
}

export interface RailLabels {
  nav: string;
  overall: string;
  favourites: string;
  noFavourites: string;
  popular: string;
  viewAllPopular: string;
  back: string;
  viewMore: string;
}

export interface CompetitionRailProps {
  homeHref: string;
  nationalTeams: { href: string; label: string };
  popularCompetitionIds: number[];
  groups: RailGroup[];
  labels: RailLabels;
}

const categoryIcons = {
  leagues: ListOrdered,
  cups: Trophy,
  tournaments: GitFork,
  countries: Earth,
  qualifiers: Flag,
  other: LayoutGrid,
} satisfies Record<RailGroup['id'], typeof House>;

const defaultPreviewSize = 3;
const popularPreviewSize = 5;
const railScrollContainer = '.ds-site-rail-scroll, .mc-sheet';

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
  return (
    <IntentLink
      className="competition-rail-row"
      href={entry.href}
      aria-current={path === normalisePath(entry.href) ? 'page' : undefined}
      data-current={onDestination(path, entry.href) || undefined}
    >
      {entry.icon === 'rankings' ? (
        <ChartNoAxesColumnIncreasing className="competition-rail-icon" aria-hidden="true" />
      ) : (
        <TeamMark
          className="competition-rail-mark"
          src={entry.logo}
          name={entry.label}
          countryCode={entry.countryCode}
          isNational={entry.countryCode ? true : undefined}
          variant={entry.countryCode ? 'team' : 'competition'}
          size={18}
        />
      )}
      <bdi>{entry.label}</bdi>
    </IntentLink>
  );
}

function RailSectionLinks({
  section,
  path,
  expanded,
}: {
  section: RailSection;
  path: string;
  expanded: boolean;
}) {
  const preview = section.entries.slice(0, section.previewSize ?? defaultPreviewSize);
  const active = section.entries.find((entry) => onDestination(path, entry.href));
  if (active && !preview.includes(active)) preview[preview.length - 1] = active;

  return (
    <div>
      {section.label && <p className="competition-rail-subgroup">{section.label}</p>}
      <ul>
        {(expanded ? section.entries : preview).map((entry) => (
          <li key={entry.href} data-rail-extra={!preview.includes(entry) || undefined}>
            <EntryLink entry={entry} path={path} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function RailCategory({
  group,
  name,
  pathname,
  active,
  viewMore,
}: {
  group: RailGroup;
  name: string;
  pathname: string;
  active: boolean;
  viewMore: string;
}) {
  const contentsId = useId();
  const contents = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const Icon = categoryIcons[group.id];
  const hasMore = group.sections.some(
    (section) => section.entries.length > (section.previewSize ?? defaultPreviewSize),
  );

  useEffect(() => {
    if (expanded)
      contents.current?.querySelector<HTMLAnchorElement>('[data-rail-extra] a')?.focus();
  }, [expanded]);

  return (
    <details name={name} open={active} data-rail-category={group.id}>
      <summary className="competition-rail-summary" onClick={() => setExpanded(false)}>
        <Icon className="competition-rail-icon" aria-hidden="true" />
        <span>{group.label}</span>
        <ChevronDown className="competition-rail-chevron" aria-hidden="true" />
      </summary>
      <div className="competition-rail-branches">
        {group.directory && (
          <IntentLink
            className="competition-rail-row competition-rail-all"
            href={group.directory.href}
            aria-current={pathname === normalisePath(group.directory.href) ? 'page' : undefined}
          >
            <ArrowRight className="competition-rail-icon" aria-hidden="true" />
            <span>{group.directory.label}</span>
          </IntentLink>
        )}
        <div id={contentsId} ref={contents}>
          {group.sections.map((section) => (
            <RailSectionLinks
              key={section.id ?? group.id}
              section={section}
              path={pathname}
              expanded={expanded}
            />
          ))}
        </div>
        {hasMore && !expanded && (
          <button
            type="button"
            className="competition-rail-row competition-rail-more"
            aria-controls={contentsId}
            aria-expanded={false}
            data-rail-view-more
            onClick={() => setExpanded(true)}
          >
            <ChevronDown className="competition-rail-icon" aria-hidden="true" />
            <span>{viewMore}</span>
          </button>
        )}
      </div>
    </details>
  );
}

export function CompetitionRail({
  homeHref,
  nationalTeams,
  popularCompetitionIds,
  groups,
  labels,
  isVisible = true,
}: CompetitionRailProps & { isVisible?: boolean }) {
  const pathname = normalisePath(usePathname());
  const id = useId();
  const [popularView, setPopularView] = useState<{ pathname: string; scrollTop: number } | null>(
    null,
  );
  const viewAll = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const overviewScroll = useRef<number | null>(null);

  if (popularView && (popularView.pathname !== pathname || !isVisible)) {
    setPopularView(null);
  }

  const showAll = isVisible && popularView?.pathname === pathname;
  useLayoutEffect(() => {
    if (showAll) {
      const scroller = back.current?.closest<HTMLElement>(railScrollContainer);
      if (scroller) scroller.scrollTop = 0;
      back.current?.focus({ preventScroll: true });
    } else if (overviewScroll.current !== null) {
      const scroller = viewAll.current?.closest<HTMLElement>(railScrollContainer);
      if (scroller) scroller.scrollTop = overviewScroll.current;
      overviewScroll.current = null;
      viewAll.current?.focus({ preventScroll: true });
    }
  }, [showAll]);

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
  const popular = popularCompetitionIds
    .map((id) => competitions.get(id))
    .filter((entry) => entry !== undefined);
  const currentGroup = groups.find(
    (group) =>
      (group.directory && pathname === normalisePath(group.directory.href)) ||
      group.sections.some((section) =>
        section.entries.some((entry) => onDestination(pathname, entry.href)),
      ),
  );
  const homeCurrent = pathname === normalisePath(homeHref);

  function renderPopular(entries: RailEntry[]) {
    return (
      <ul className="competition-rail-popular-list">
        {entries.map((entry) => (
          <li key={entry.href}>
            <EntryLink entry={entry} path={pathname} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <nav className="competition-rail" data-competition-rail aria-label={labels.nav}>
      <div hidden={showAll}>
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
                <Star className="competition-rail-icon" aria-hidden="true" />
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
          <li>
            <IntentLink
              className="competition-rail-row competition-rail-utility"
              href={nationalTeams.href}
              aria-current={pathname === normalisePath(nationalTeams.href) ? 'page' : undefined}
              data-rail-national-teams
            >
              <UsersRound className="competition-rail-icon" aria-hidden="true" />
              <span>{nationalTeams.label}</span>
            </IntentLink>
          </li>
        </ul>

        {popular.length > 0 && (
          <section
            className="competition-rail-block"
            data-rail-popular
            aria-labelledby={`${id}-popular`}
          >
            <h2 className="competition-rail-heading" id={`${id}-popular`}>
              <Flame className="competition-rail-icon" aria-hidden="true" />
              <span>{labels.popular}</span>
            </h2>
            {renderPopular(popular.slice(0, popularPreviewSize))}
            {popular.length > popularPreviewSize && (
              <button
                ref={viewAll}
                type="button"
                className="competition-rail-row competition-rail-more competition-rail-view-all"
                data-rail-popular-view-all
                onClick={({ currentTarget }) =>
                  setPopularView({
                    pathname,
                    scrollTop:
                      currentTarget.closest<HTMLElement>(railScrollContainer)?.scrollTop ?? 0,
                  })
                }
              >
                <span>{labels.viewAllPopular}</span>
                <ChevronRight className="competition-rail-chevron" aria-hidden="true" />
              </button>
            )}
          </section>
        )}

        <div key={pathname} className="competition-rail-block">
          {groups.map((group) => (
            <RailCategory
              key={group.id}
              group={group}
              name={`${id}-groups`}
              pathname={pathname}
              active={group.id === currentGroup?.id}
              viewMore={labels.viewMore}
            />
          ))}
        </div>
      </div>
      {showAll && (
        <section data-rail-popular-full aria-labelledby={`${id}-popular-full`}>
          <button
            ref={back}
            type="button"
            className="competition-rail-row competition-rail-more competition-rail-back"
            data-rail-popular-back
            onClick={() => {
              overviewScroll.current = popularView?.scrollTop ?? 0;
              setPopularView(null);
            }}
          >
            <ArrowLeft className="competition-rail-icon" aria-hidden="true" />
            <span>{labels.back}</span>
          </button>
          <h2 className="competition-rail-heading" id={`${id}-popular-full`}>
            <Flame className="competition-rail-icon" aria-hidden="true" />
            <span>{labels.popular}</span>
          </h2>
          {renderPopular(popular)}
        </section>
      )}
    </nav>
  );
}
