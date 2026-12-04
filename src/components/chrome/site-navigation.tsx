'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import dynamic from 'next/dynamic';
import type { CompetitionRailProps } from '@/components/match/centre/competition-rail-data';
import { railGroupOf } from '@/lib/constants/competition-directory';
import { parseCompetitionPath } from '@/lib/seo/competition-canonical';
import { parseTeamRequest } from '@/lib/team/hub-paths';

const CompetitionSheet = dynamic(
  () =>
    import('@/components/match/centre/CompetitionSheet').then((module) => module.CompetitionSheet),
  { ssr: false },
);

export const competitionSections = ['leagues', 'cups', 'tournaments'] as const;
export const primarySections = [
  ...competitionSections,
  'teams',
  'nationalTeams',
  'favourites',
] as const;
export const browserSections = ['competitions', ...primarySections] as const;
export type BrowserSection = (typeof browserSections)[number];

export function navigationSection(pathname: string): BrowserSection | undefined {
  const team = parseTeamRequest(pathname);
  if (team?.kind === 'national') return 'nationalTeams';
  if (team?.kind === 'club') return 'teams';

  const competitionId = parseCompetitionPath(pathname)?.entry?.competitionId;
  if (competitionId == null) return undefined;
  const group = railGroupOf(competitionId);
  if (group === 'leagues' || group === 'cups' || group === 'tournaments') return group;
}

export interface NavigationFlyout {
  host: HTMLElement;
  anchor: number;
  focus: boolean;
}

interface NavigationSelection {
  section: BrowserSection;
  flyout: NavigationFlyout | null;
}

const NavigationContext = createContext<{
  section: BrowserSection | null;
  open: (section: BrowserSection, trigger: HTMLElement) => void;
  openFlyout: (section: BrowserSection, trigger: HTMLElement, activate: boolean) => void;
  deferFlyoutClose: () => void;
} | null>(null);

export function useSiteNavigation() {
  const navigation = useContext(NavigationContext);
  if (!navigation) throw new Error('Site navigation requires its provider');
  return navigation;
}

export function SiteNavigation({
  children,
  rail,
}: {
  children: ReactNode;
  rail: Promise<CompetitionRailProps>;
}) {
  const trigger = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selection, setSelection] = useState<NavigationSelection | null>(null);
  const opened = selection !== null;
  const flyoutOpen = selection?.flyout != null;

  const cancelFlyoutClose = useCallback(() => {
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
    leaveTimer.current = null;
  }, []);

  const close = useCallback(
    (restoreFocus: boolean) => {
      cancelFlyoutClose();
      setSelection(null);
      if (restoreFocus) trigger.current?.focus({ preventScroll: true });
    },
    [cancelFlyoutClose],
  );

  useEffect(() => cancelFlyoutClose, [cancelFlyoutClose]);

  useEffect(() => {
    if (!opened) return;
    const closeOnHistory = () => close(false);
    window.addEventListener('popstate', closeOnHistory);
    return () => window.removeEventListener('popstate', closeOnHistory);
  }, [close, opened]);

  useEffect(() => {
    if (!flyoutOpen) return;

    function dismissOutside(event: FocusEvent | PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (trigger.current?.contains(event.target) || panel.current?.contains(event.target)) return;
      close(false);
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const focusedInside = panel.current?.contains(document.activeElement) === true;
      if (focusedInside) event.preventDefault();
      close(focusedInside);
    }

    function dismissOnResize() {
      close(false);
    }

    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissOnEscape, true);
    window.addEventListener('resize', dismissOnResize);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside, true);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissOnEscape, true);
      window.removeEventListener('resize', dismissOnResize);
    };
  }, [close, flyoutOpen]);

  function open(section: BrowserSection, source: HTMLElement) {
    cancelFlyoutClose();
    trigger.current = source;
    setSelection({ section, flyout: null });
  }

  function openFlyout(section: BrowserSection, source: HTMLElement, activate: boolean) {
    cancelFlyoutClose();
    if (selection?.flyout && selection.section === section && trigger.current === source) {
      if (activate && selection.flyout.focus) close(true);
      if (!activate || selection.flyout.focus) return;
    }
    const host = source.closest<HTMLElement>('[data-app-topbar]');
    if (!host) return;
    const { left, width } = source.getBoundingClientRect();
    const anchor = left + width / 2 - host.getBoundingClientRect().left;
    trigger.current = source;
    setSelection({ section, flyout: { host, anchor, focus: activate } });
  }

  function deferFlyoutClose() {
    cancelFlyoutClose();
    // Allow time to cross from a tab into its panel, including diagonal movement.
    leaveTimer.current = setTimeout(() => {
      leaveTimer.current = null;
      if (!panel.current?.contains(document.activeElement)) close(false);
    }, 220);
  }

  return (
    <NavigationContext.Provider
      value={{ section: selection?.section ?? null, open, openFlyout, deferFlyoutClose }}
    >
      {children}
      {selection && (
        <CompetitionSheet
          key={selection.flyout ? 'flyout' : 'drawer'}
          section={selection.section}
          flyout={selection.flyout}
          panelRef={panel}
          rail={rail}
          onClose={(restoreFocus) => close(restoreFocus)}
          onSectionChange={(section) =>
            setSelection((current) => current && { ...current, section })
          }
          onPointerEnter={cancelFlyoutClose}
          onPointerLeave={deferFlyoutClose}
        />
      )}
    </NavigationContext.Provider>
  );
}
