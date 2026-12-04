'use client';

import { Suspense, use, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { NavigationTeamList } from '@/components/chrome/NavigationTeamList';
import { browserSections, type BrowserSection } from '@/components/chrome/site-navigation';
import {
  CompetitionCategoryList,
  CompetitionFavourites,
  CompetitionRail,
  type CompetitionRailProps,
} from './CompetitionRail';
import { mcFont } from './font';

interface CompetitionSheetProps {
  section: BrowserSection;
  onSectionChange: (section: BrowserSection) => void;
  onClose: () => void;
  rail: Promise<CompetitionRailProps>;
}

function CompetitionBrowseContent({
  rail,
  section,
}: {
  rail: Promise<CompetitionRailProps>;
  section: Exclude<BrowserSection, 'teams' | 'nationalTeams'>;
}) {
  const data = use(rail);
  if (section === 'competitions') return <CompetitionRail {...data} inSheet />;
  if (section === 'favourites') return <CompetitionFavourites groups={data.groups} />;
  return <CompetitionCategoryList key={section} groups={data.groups} category={section} />;
}

export function CompetitionSheet({
  section,
  onSectionChange,
  onClose,
  rail,
}: CompetitionSheetProps) {
  const t = useTranslations('topbar');
  const tRail = useTranslations('matchCentre.rail');
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [section]);

  return createPortal(
    <dialog
      ref={ref}
      className={`mc-sheet ds-navigation-sheet ${mcFont.variable}`}
      aria-labelledby={titleId}
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="competition-sheet-header">
        <h2 id={titleId} className="sr-only">
          {t('browse')}
        </h2>
        <select
          className="ds-navigation-section"
          aria-label={t('browseSection')}
          value={section}
          onChange={(event) => {
            const next = browserSections.find((item) => item === event.currentTarget.value);
            if (next) onSectionChange(next);
          }}
        >
          {browserSections.map((item) => (
            <option key={item} value={item}>
              {t(item === 'competitions' ? 'allCompetitions' : item)}
            </option>
          ))}
        </select>
        <button type="button" aria-label={tRail('close')} onClick={() => ref.current?.close()}>
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      <div
        className="competition-sheet-body"
        onClick={(event) => {
          if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          if (event.target instanceof Element && event.target.closest('a[href]')) {
            ref.current?.close();
          }
        }}
      >
        {section === 'teams' || section === 'nationalTeams' ? (
          <NavigationTeamList key={section} national={section === 'nationalTeams'} />
        ) : (
          <Suspense>
            <CompetitionBrowseContent rail={rail} section={section} />
          </Suspense>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
