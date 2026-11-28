'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';
import { LIMITS } from '@/lib/favourites/store';
import { onFavEvent, undoFav, type FavEvent } from '@/lib/favourites/client';
import { useNavCompetition } from './nav-competition-store';
import './favourites-toast.css';

const SHOW_MS = 6000;

/**
 * "Added to Favourites · Undo" after every add or remove. A polite live region (role=status):
 * it never takes focus, and stays 6 seconds. Competition names come from the rail the page
 * registered; team names from the snapshot stored with the star.
 */
export function FavouritesToast() {
  const t = useTranslations('favourites');
  const nav = useNavCompetition();
  const [ev, setEv] = useState<FavEvent | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () =>
      onFavEvent((e) => {
        window.clearTimeout(timer.current);
        setEv(e);
        timer.current = window.setTimeout(() => setEv(null), SHOW_MS);
      }),
    [],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);

  let text = '';
  if (ev) {
    const name =
      ev.kind === 'comps'
        ? (nav?.rail.all.find((c) => c.id === ev.id)?.label ?? '')
        : ev.kind === 'teams'
          ? (ev.name ?? t('thisTeam'))
          : t('thisMatch');
    if (ev.action === 'full') {
      text =
        ev.kind === 'comps'
          ? t('fullComps', { n: LIMITS.comps })
          : t('fullTeams', { n: LIMITS.teams });
    } else {
      text = t(ev.action === 'added' ? 'added' : 'removed', { name });
    }
  }

  return (
    <div className="ds-toast" role="status" aria-live="polite">
      {ev && (
        <div key={ev.seq}>
          <Star className="star" aria-hidden="true" />
          <span>{text}</span>
          {ev.action !== 'full' && (
            <button
              type="button"
              onClick={() => {
                undoFav(ev);
                window.clearTimeout(timer.current);
                setEv(null);
              }}
            >
              {t('undo')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
