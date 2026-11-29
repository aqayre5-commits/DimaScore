'use client';

import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { CompetitionRail, type CompetitionRailProps } from './CompetitionRail';
import { NavIcon } from './icons';
import { mcFont } from './font';
import './match-centre.css';

export interface CompetitionSheetProps {
  open: boolean;
  onClose: () => void;
  rail: CompetitionRailProps;
}

/**
 * The mobile Competitions sheet (the navbar's Competitions button opens the rail in this dialog).
 * A native modal <dialog>: the rest of the page is inert while it is open (focus stays inside),
 * Escape and the backdrop close it, and focus returns to the picker button. Loaded on demand so
 * pages without the picker never ship the rail styles.
 */
export function CompetitionSheet({ open, onClose, rail }: CompetitionSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const t = useTranslations('matchCentre.rail');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return createPortal(
    <div className={`mc mc-sheet-host ${mcFont.variable}`}>
      <dialog
        ref={ref}
        className="mc-sheet"
        aria-labelledby={titleId}
        onClose={(e) => {
          // React propagates the nested Tournament editions dialog's close event; ignore it.
          if (e.target === e.currentTarget) onClose();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="dialogbar">
          <h2 id={titleId}>{t('competitions')}</h2>
          <button
            type="button"
            className="iconbtn"
            aria-label={t('close')}
            onClick={() => ref.current?.close()}
          >
            <NavIcon name="close" />
          </button>
        </div>
        <div
          className="dialogbody"
          // The rail's links navigate client-side now, so the sheet is not torn down by a page
          // load: close it on any link tap (incl. the current competition, which keeps the URL).
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) ref.current?.close();
          }}
        >
          <CompetitionRail {...rail} />
        </div>
      </dialog>
    </div>,
    document.body,
  );
}
