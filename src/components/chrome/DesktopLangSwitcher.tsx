'use client';

import { useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { useLocale } from 'next-intl';
import { Globe } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

// Matches the Topbar's md:flex breakpoint.
const query = '(min-width: 48rem)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function desktopMatches() {
  return window.matchMedia(query).matches;
}

function LanguageButtonPlaceholder() {
  const locale = useLocale();

  return (
    <span aria-hidden="true" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
      <Globe className="size-4" />
      <span className="uppercase text-xs font-semibold">{locale}</span>
    </span>
  );
}

const LanguageMenu = dynamic(() => import('./LangSwitcher').then((module) => module.LangSwitcher), {
  ssr: false,
  loading: LanguageButtonPlaceholder,
});

export function DesktopLangSwitcher() {
  const desktop = useSyncExternalStore(subscribe, desktopMatches, () => false);
  return desktop ? <LanguageMenu /> : <LanguageButtonPlaceholder />;
}
