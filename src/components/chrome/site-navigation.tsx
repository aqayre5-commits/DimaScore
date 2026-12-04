'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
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

const NavigationContext = createContext<{
  section: BrowserSection | null;
  open: (section: BrowserSection, trigger: HTMLElement) => void;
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
  const [section, setSection] = useState<BrowserSection | null>(null);

  useEffect(() => {
    if (!section) return;
    const closeOnHistory = () => setSection(null);
    window.addEventListener('popstate', closeOnHistory);
    return () => window.removeEventListener('popstate', closeOnHistory);
  }, [section]);

  function close() {
    setSection(null);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <NavigationContext.Provider
      value={{
        section,
        open(next, source) {
          trigger.current = source;
          setSection(next);
        },
      }}
    >
      {children}
      {section && (
        <CompetitionSheet
          section={section}
          rail={rail}
          onClose={close}
          onSectionChange={setSection}
        />
      )}
    </NavigationContext.Provider>
  );
}
