'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useFollows } from '@/hooks/useFollows';
import { addFav, moveFav, removeFav, setGroupCollapsed } from '@/lib/favourites/client';
import type { FavTeam } from '@/lib/favourites/store';
import { suggestedCompetitionIds } from '@/lib/favourites/suggest';
import {
  GROUP_VISIBLE,
  buildGroups,
  matchesFilter,
  visibleRows,
  type RailGroupId,
} from '@/lib/constants/competition-groups';
import type { Locale } from '@/lib/i18n/config';
import { TeamMark } from '@/components/shared/TeamMark';
import { IntentLink } from '@/components/shared/IntentLink';
import './rail.css';

export interface RailEntry {
  id: number;
  label: string;
  href: string;
  logo: string | null;
}

export interface CompetitionRailProps {
  /** Home's "Your matches" anchor (the starred matches row links here). */
  matchesHref: string;
  /** Competition id of the page, -1 on Home. */
  currentId: number;
  /** Every visible competition of the registry. */
  all: RailEntry[];
  /** Matches live now per competition id (only ids with at least one). */
  live: Record<number, number>;
  /** Matches kicking off today per competition id (only ids with at least one). */
  today: Record<number, number>;
}

const STAR = 'm12 2.3 3 6.2 6.8 1-4.9 4.8 1.2 6.8L12 18l-6.1 3.1 1.2-6.8-4.9-4.8 6.8-1z';
const ICONS = {
  star: STAR,
  chevron: 'm6 9 6 6 6-6',
  grip: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
  close: 'm6 6 12 12M18 6 6 18',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  go: 'm9 5 7 7-7 7',
} as const;

function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      className={`fr-ic${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      viewBox="0 0 24 24"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The team page path was stored with the star under the visitor's locale at the time; swap it. */
function teamHref(h: string, locale: string): string {
  const seg = h.split('/');
  if (seg[0] === '' && seg[1] && seg[1].length === 2) seg[1] = locale;
  return seg.join('/');
}

/** Reads the visitor's country from Cloudflare's own trace endpoint (nothing stored, no tracking). */
async function fetchCountry(): Promise<string | null> {
  try {
    const res = await fetch('/cdn-cgi/trace', { cache: 'no-store' });
    if (!res.ok) return null;
    const m = /^loc=([A-Z]{2})$/m.exec(await res.text());
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

type Rowish = { kind: 'comps' | 'teams'; id: number; label: string };

/**
 * The left rail: filter box, Favourites (competitions, teams, starred matches; editable and
 * reorderable), then Leagues, Cups and National teams. Used as the desktop rail and inside the
 * mobile Competitions sheet. Favourites are the client store in `@/lib/favourites`.
 */
export function CompetitionRail(p: CompetitionRailProps) {
  const t = useTranslations('matchCentre.rail');
  const locale = useLocale() as Locale;
  const { favourites } = useFollows();

  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState<Partial<Record<RailGroupId, boolean>>>({});
  const [announce, setAnnounce] = useState('');
  const [lifted, setLifted] = useState<{
    kind: 'comps' | 'teams';
    id: number;
    from: number;
  } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const focusGrip = useRef<string | null>(null);

  const byId = useMemo(() => new Map(p.all.map((e) => [e.id, e])), [p.all]);
  const favCompIds = useMemo(() => new Set(favourites.comps.map((c) => c.id)), [favourites.comps]);
  const { groups } = useMemo(() => buildGroups(byId, favCompIds), [byId, favCompIds]);
  const filtering = query.trim() !== '';

  // Collapse state is remembered in the browser (with the favourites). The group that holds the
  // current competition is open on load, and expanded when the current row sits behind "Show more".
  const [forcedOpen, setForcedOpen] = useState<RailGroupId | null>(null);
  useEffect(() => {
    for (const g of groups) {
      const idx = g.rows.findIndex((r) => r.entry.id === p.currentId);
      if (idx < 0) continue;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- derived from the page's competition
      setForcedOpen(g.id);
      if (idx >= GROUP_VISIBLE) setExpanded((cur) => ({ ...cur, [g.id]: true }));
    }
    // Only when the page's competition changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.currentId]);

  // English visitors outside Morocco get the default set; the country is only read when the empty
  // state is on screen and only for English (ar and fr already get the Moroccan set).
  const empty = favourites.comps.length === 0 && favourites.teams.length === 0;
  useEffect(() => {
    if (!empty || locale !== 'en' || country) return;
    let live = true;
    void fetchCountry().then((c) => live && setCountry(c));
    return () => {
      live = false;
    };
  }, [empty, locale, country]);

  // Keep keyboard focus on the grip after a reorder (the row is moved in the DOM).
  useEffect(() => {
    if (!focusGrip.current) return;
    const el = document.querySelector<HTMLElement>(`[data-grip="${focusGrip.current}"]`);
    el?.focus();
  });

  const bcp = locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-GB' : 'fr-MA';
  const num = (n: number) => n.toLocaleString(bcp);

  const favComps = favourites.comps.flatMap((c) => {
    const e = byId.get(c.id);
    return e ? [e] : [];
  });
  const favTeams = favourites.teams.filter(
    (x): x is FavTeam & { n: string; h: string } => !!x.n && !!x.h,
  );
  const pendingTeams = favourites.teams.length - favTeams.length;
  const shownFavComps = favComps.filter((e) => matchesFilter(e.label, query));
  const shownFavTeams = favTeams.filter((x) => matchesFilter(x.n, query));

  const label = (kind: 'comps' | 'teams', id: number): string =>
    kind === 'comps'
      ? (byId.get(id)?.label ?? '')
      : (favourites.teams.find((x) => x.id === id)?.n ?? '');

  function position(kind: 'comps' | 'teams', id: number) {
    const list = kind === 'comps' ? favComps.map((e) => e.id) : favTeams.map((x) => x.id);
    return { pos: list.indexOf(id) + 1, total: list.length };
  }

  function reorder(kind: 'comps' | 'teams', id: number, delta: number) {
    const list = kind === 'comps' ? favourites.comps : favourites.teams;
    const from = list.findIndex((x) => x.id === id);
    if (from < 0) return;
    const to = Math.max(0, Math.min(list.length - 1, from + delta));
    if (to === from) return;
    moveFav(kind, id, to);
    focusGrip.current = `${kind}:${id}`;
    setAnnounce(t('moved', { name: label(kind, id), pos: num(to + 1), total: num(list.length) }));
  }

  function onGripKey(e: React.KeyboardEvent, r: Rowish) {
    const { pos, total } = position(r.kind, r.id);
    const isLifted = lifted?.kind === r.kind && lifted.id === r.id;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (isLifted) {
        setLifted(null);
        setAnnounce(t('dropped', { name: r.label, pos: num(pos), total: num(total) }));
      } else {
        setLifted({ kind: r.kind, id: r.id, from: pos - 1 });
        setAnnounce(t('lifted', { name: r.label, pos: num(pos), total: num(total) }));
      }
    } else if (isLifted && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      reorder(r.kind, r.id, e.key === 'ArrowUp' ? -1 : 1);
    } else if (isLifted && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      moveFav(r.kind, r.id, lifted.from);
      setLifted(null);
      setAnnounce(t('cancelled', { name: r.label, pos: num(lifted.from + 1), total: num(total) }));
    }
  }

  function onGripMove(e: React.PointerEvent<HTMLElement>, kind: 'comps' | 'teams', id: number) {
    if (dragging !== `${kind}:${id}`) return;
    const ul = e.currentTarget.closest('ul');
    if (!ul) return;
    const items = [...ul.querySelectorAll<HTMLElement>('[data-fav-item]')].filter(
      (el) => el.dataset.favItem !== String(id),
    );
    const to = items.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2 < e.clientY;
    }).length;
    moveFav(kind, id, to);
  }

  // Long-press (phones) opens a small menu: add to favourites / open.
  const press = useRef<{ timer: number; fired: boolean } | null>(null);
  function pressStart(e: React.PointerEvent, id: number) {
    if (e.pointerType !== 'touch') return;
    const state = { timer: 0, fired: false };
    state.timer = window.setTimeout(() => {
      state.fired = true;
      setMenuFor(id);
    }, 500);
    press.current = state;
  }
  function pressEnd() {
    if (press.current) window.clearTimeout(press.current.timer);
  }
  function suppressClick(e: React.MouseEvent) {
    if (press.current?.fired) {
      e.preventDefault();
      e.stopPropagation();
      press.current = null;
    }
  }

  const liveTotal = (ids: number[]) => ids.reduce((n, id) => n + (p.live[id] ?? 0), 0);

  function badge(id: number) {
    const l = p.live[id];
    const d = p.today[id];
    if (l) {
      return (
        <span className="fr-badge live" aria-label={t('badgeLive', { n: l })}>
          {num(l)}
        </span>
      );
    }
    if (d) {
      return (
        <span className="fr-badge" aria-label={t('badgeToday', { n: d })}>
          {num(d)}
        </span>
      );
    }
    return null;
  }

  function compRow(e: RailEntry, inFavourites: boolean) {
    const current = e.id === p.currentId;
    const starred = favCompIds.has(e.id);
    return (
      <li
        key={e.id}
        className={`fr-item${current ? ' current' : ''}`}
        onContextMenu={(ev) => ev.preventDefault()}
      >
        <IntentLink
          href={e.href}
          className="fr-row"
          aria-label={t('open', { name: e.label })}
          aria-current={current ? 'page' : undefined}
          onPointerDown={(ev) => pressStart(ev, e.id)}
          onPointerUp={pressEnd}
          onPointerCancel={pressEnd}
          onPointerLeave={pressEnd}
          onClickCapture={suppressClick}
        >
          <TeamMark className="mark" src={e.logo} name={e.label} variant="competition" />
          <bdi className="fr-name">{e.label}</bdi>
          {badge(e.id)}
        </IntentLink>
        <button
          type="button"
          className="fr-star"
          aria-pressed={starred}
          aria-label={t(starred ? 'removeAria' : 'addAria', { name: e.label })}
          onClick={() => (starred ? removeFav('comps', e.id) : addFav('comps', e.id))}
        >
          <Icon name="star" />
        </button>
        {menuFor === e.id && !inFavourites && (
          <div className="fr-menu" role="menu">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                addFav('comps', e.id);
                setMenuFor(null);
              }}
            >
              {t('menuAdd')}
            </button>
            <IntentLink href={e.href} role="menuitem" onClick={() => setMenuFor(null)}>
              {t('menuOpen')}
            </IntentLink>
          </div>
        )}
      </li>
    );
  }

  function editRow(r: Rowish, mark: React.ReactNode, count: number) {
    const { pos } = position(r.kind, r.id);
    const key = `${r.kind}:${r.id}`;
    const isLifted = lifted?.kind === r.kind && lifted.id === r.id;
    return (
      <li
        key={key}
        className={`fr-item edit${dragging === key || isLifted ? ' drag' : ''}`}
        data-fav-item={r.id}
      >
        <button
          type="button"
          className="fr-grip"
          data-grip={key}
          aria-label={t('gripAria', { name: r.label, pos: num(pos), total: num(count) })}
          aria-pressed={isLifted}
          onKeyDown={(ev) => onGripKey(ev, r)}
          onBlur={() => {
            if (isLifted) setLifted(null);
            if (focusGrip.current === key) focusGrip.current = null;
          }}
          onPointerDown={(ev) => {
            ev.preventDefault();
            ev.currentTarget.setPointerCapture(ev.pointerId);
            setDragging(key);
          }}
          onPointerMove={(ev) => onGripMove(ev, r.kind, r.id)}
          onPointerUp={() => setDragging(null)}
          onPointerCancel={() => setDragging(null)}
        >
          <Icon name="grip" />
        </button>
        <span className="fr-row static">
          {mark}
          <bdi className="fr-name">{r.label}</bdi>
        </span>
        <button
          type="button"
          className="fr-move"
          aria-label={t('moveUp', { name: r.label })}
          disabled={pos <= 1}
          onClick={() => reorder(r.kind, r.id, -1)}
        >
          <Icon name="up" />
        </button>
        <button
          type="button"
          className="fr-move"
          aria-label={t('moveDown', { name: r.label })}
          disabled={pos >= count}
          onClick={() => reorder(r.kind, r.id, 1)}
        >
          <Icon name="down" />
        </button>
        <button
          type="button"
          className="fr-remove"
          aria-label={t('removeAria', { name: r.label })}
          onClick={() => removeFav(r.kind, r.id)}
        >
          <Icon name="close" />
        </button>
      </li>
    );
  }

  const teamMark = (x: { n: string; l?: string }) => (
    <TeamMark className="mark team" src={x.l ?? null} name={x.n} />
  );
  const suggestions = suggestedCompetitionIds(locale, country)
    .map((id) => byId.get(id))
    .filter((e): e is RailEntry => !!e);

  const groupLabel: Record<RailGroupId, string> = {
    leagues: t('groups.leagues'),
    cups: t('groups.cups'),
    national: t('groups.national'),
  };

  const showFavourites = !filtering || shownFavComps.length > 0 || shownFavTeams.length > 0;

  return (
    <nav className="railpanel fr" aria-label={t('competitions')}>
      <div className="fr-filter">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('filter')}
          aria-label={t('filter')}
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>

      {showFavourites && (
        <section className="fr-fav" aria-labelledby="fr-fav-h">
          <div className="fr-head">
            <h2 id="fr-fav-h">
              {t('favourites')}
              {!empty && <span className="fr-count">{num(favComps.length + favTeams.length)}</span>}
            </h2>
            {!empty && !filtering && (
              <button
                type="button"
                className="fr-edit"
                aria-pressed={editing}
                onClick={() => {
                  setEditing((v) => !v);
                  setLifted(null);
                }}
              >
                {editing ? t('done') : t('edit')}
              </button>
            )}
          </div>

          {empty && !filtering && (
            <div className="fr-empty">
              <Icon name="star" className="big" />
              <b>{t('emptyTitle')}</b>
              <span>{t('emptyBody')}</span>
              <ul className="fr-list">
                {suggestions.map((e) => (
                  <li key={e.id} className="fr-sug">
                    <TeamMark className="mark" src={e.logo} name={e.label} variant="competition" />
                    <bdi className="fr-name">{e.label}</bdi>
                    <button
                      type="button"
                      aria-label={t('addAria', { name: e.label })}
                      onClick={() => addFav('comps', e.id)}
                    >
                      <Icon name="plus" />
                      {t('add')}
                    </button>
                  </li>
                ))}
              </ul>
              <small>{t('suggestNote')}</small>
            </div>
          )}

          {editing && !filtering ? (
            <>
              {favComps.length > 0 && (
                <ul className="fr-list" aria-label={t('favCompetitions')}>
                  {favComps.map((e) =>
                    editRow(
                      { kind: 'comps', id: e.id, label: e.label },
                      <TeamMark
                        className="mark"
                        src={e.logo}
                        name={e.label}
                        variant="competition"
                      />,
                      favComps.length,
                    ),
                  )}
                </ul>
              )}
              {favTeams.length > 0 && (
                <ul className="fr-list" aria-label={t('favTeams')}>
                  {favTeams.map((x) =>
                    editRow({ kind: 'teams', id: x.id, label: x.n }, teamMark(x), favTeams.length),
                  )}
                </ul>
              )}
              <p className="fr-hint">{t('editHint')}</p>
            </>
          ) : (
            <>
              {shownFavComps.length > 0 && (
                <ul className="fr-list" aria-label={t('favCompetitions')}>
                  {shownFavComps.map((e) => compRow(e, true))}
                </ul>
              )}
              {shownFavTeams.length > 0 && (
                <ul className="fr-list" aria-label={t('favTeams')}>
                  {shownFavTeams.map((x) => (
                    <li key={x.id} className="fr-item">
                      <IntentLink
                        href={teamHref(x.h, locale)}
                        className="fr-row team"
                        aria-label={t('open', { name: x.n })}
                      >
                        {teamMark(x)}
                        <bdi className="fr-name">{x.n}</bdi>
                      </IntentLink>
                      <button
                        type="button"
                        className="fr-star"
                        aria-pressed
                        aria-label={t('removeAria', { name: x.n })}
                        onClick={() => removeFav('teams', x.id)}
                      >
                        <Icon name="star" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {!filtering && pendingTeams > 0 && (
            <p className="fr-hint">{t('teamsPending', { n: num(pendingTeams) })}</p>
          )}

          {!filtering && !editing && favourites.matches.length > 0 && (
            <IntentLink href={p.matchesHref} className="fr-row stars">
              <Icon name="star" className="gold" />
              <bdi className="fr-name">{t('starredMatches', { n: favourites.matches.length })}</bdi>
              <Icon name="go" className="go" />
            </IntentLink>
          )}
        </section>
      )}

      {groups.map((g) => {
        const rows = g.rows.filter((r) => matchesFilter(r.entry.label, query));
        if (rows.length === 0) return null;
        const isCollapsed =
          !filtering && favourites.collapsed.includes(g.id) && forcedOpen !== g.id;
        const { shown, hidden } = visibleRows(rows, expanded[g.id] === true, filtering);
        const live = liveTotal(rows.map((r) => r.entry.id));
        const firstSub = shown.findIndex((r) => r.sub);
        const panelId = `fr-g-${g.id}`;
        return (
          <section key={g.id} className="fr-group">
            <h2 className="fr-head">
              <button
                type="button"
                className="fr-toggle"
                aria-expanded={!isCollapsed}
                aria-controls={panelId}
                onClick={() => {
                  setForcedOpen(null);
                  setGroupCollapsed(g.id, !isCollapsed);
                }}
              >
                <Icon name="chevron" className={isCollapsed ? 'closed' : undefined} />
                <span>{groupLabel[g.id]}</span>
                <span className="fr-count">{num(rows.length)}</span>
                {live > 0 && (
                  <span className="fr-livecount">{t('liveCount', { n: num(live) })}</span>
                )}
              </button>
            </h2>
            <div id={panelId} hidden={isCollapsed}>
              <ul className="fr-list">
                {shown.map((r, i) => (
                  <GroupItem
                    key={r.entry.id}
                    subHeading={i === firstSub ? t('groups.womenYouth') : null}
                    row={compRow(r.entry, false)}
                  />
                ))}
              </ul>
              {(hidden > 0 || (expanded[g.id] && !filtering && g.rows.length > GROUP_VISIBLE)) && (
                <button
                  type="button"
                  className="fr-more"
                  aria-expanded={expanded[g.id] === true}
                  onClick={() => setExpanded((cur) => ({ ...cur, [g.id]: !cur[g.id] }))}
                >
                  {expanded[g.id] ? t('showFewer') : t('showMore', { n: num(hidden) })}
                </button>
              )}
            </div>
          </section>
        );
      })}

      {filtering &&
        groups.every((g) => g.rows.every((r) => !matchesFilter(r.entry.label, query))) &&
        !shownFavComps.length &&
        !shownFavTeams.length && <p className="fr-none">{t('noMatch', { q: query.trim() })}</p>}

      <p className="fr-legend">
        <span>
          <i className="fr-dot live" aria-hidden="true" />
          {t('legendLive')}
        </span>
        <span>
          <i className="fr-dot" aria-hidden="true" />
          {t('legendToday')}
        </span>
      </p>

      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>
    </nav>
  );
}

function GroupItem({ row, subHeading }: { row: React.ReactNode; subHeading: string | null }) {
  return (
    <>
      {subHeading && (
        <li className="fr-sub" aria-hidden="true">
          {subHeading}
        </li>
      )}
      {row}
    </>
  );
}
