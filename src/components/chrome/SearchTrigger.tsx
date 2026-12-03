'use client';

import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Search } from 'lucide-react';

const SearchModal = dynamic(() => import('./SearchModal').then((m) => m.SearchModal), {
  ssr: false,
});

export function SearchTrigger({ label, initialQuery }: { label: string; initialQuery: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  function closeSearch() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div className="competition-rail-site-search">
      <button
        ref={trigger}
        type="button"
        className="competition-rail-row competition-rail-all"
        data-rail-site-search
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Search className="competition-rail-icon" aria-hidden="true" />
        <span>{label}</span>
      </button>
      {open && <SearchModal open={open} initialQuery={initialQuery} onClose={closeSearch} />}
    </div>
  );
}
