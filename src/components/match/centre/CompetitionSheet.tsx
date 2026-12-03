'use client';

import { Suspense, use, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { CompetitionRail, type CompetitionRailProps } from './CompetitionRail';
import { mcFont } from './font';

export interface CompetitionSheetProps {
  open: boolean;
  onClose: () => void;
  rail: Promise<CompetitionRailProps>;
}

function BrowseContent({ rail, open }: { rail: Promise<CompetitionRailProps>; open: boolean }) {
  return <CompetitionRail {...use(rail)} isVisible={open} />;
}

/** The mobile Browse tab opens the shared rail in a modal dialog. */
export function CompetitionSheet({ open, onClose, rail }: CompetitionSheetProps) {
  const t = useTranslations('matchCentre.rail');
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.scrollTop = 0;
    }
    if (!open && d.open) d.close();
  }, [open]);

  return createPortal(
    <dialog
      ref={ref}
      className={`mc-sheet ${mcFont.variable}`}
      aria-labelledby={titleId}
      onClose={(e) => {
        // React propagates close events from nested elements; only the sheet's own counts.
        if (e.target === e.currentTarget && !e.currentTarget.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="competition-sheet-header">
        <h2 id={titleId}>{t('browse')}</h2>
        <button type="button" aria-label={t('close')} onClick={() => ref.current?.close()}>
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      <div
        className="competition-sheet-body"
        // The rail's links navigate client-side now, so the sheet is not torn down by a page
        // load: close it on any link tap (incl. the current competition, which keeps the URL).
        onClick={(e) => {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          if (e.target instanceof Element && e.target.closest('a[href]')) {
            ref.current?.close();
          }
        }}
      >
        <Suspense>
          <BrowseContent rail={rail} open={open} />
        </Suspense>
      </div>
    </dialog>,
    document.body,
  );
}
