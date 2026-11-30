'use client';

import type { RefObject } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { isRtl, type Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { ALL_ENTRIES } from '@/lib/constants/competitions-mega-menu';
import { LangSwitcher } from './LangSwitcher';
import { ThemeToggle } from './ThemeToggle';

const DrawerCompetitionRail = dynamic(
  () => import('@/components/league/LeagueLeftRail').then((module) => module.LeagueLeftRail),
  { ssr: false },
);

// Competition logos come from a fixed CDN path, so derive them by id — no server fetch needed.
const COMPETITION_LOGOS: Record<number, string> = Object.fromEntries(
  ALL_ENTRIES.map((e) => [
    e.competitionId,
    `https://media.api-sports.io/football/leagues/${e.competitionId}.png`,
  ]),
);

export function MobileDrawerPanel({
  open,
  onOpenChange,
  triggerRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations('topbar');
  const tApp = useTranslations('app');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const side = isRtl(locale) ? 'right' : 'left';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="overflow-y-auto" finalFocus={triggerRef}>
        {/* Visually hidden — kept only so the dialog has an accessible title/description. */}
        <SheetHeader className="sr-only">
          <SheetTitle>{tApp('name')}</SheetTitle>
          <SheetDescription>{tApp('tagline')}</SheetDescription>
        </SheetHeader>

        <div className="space-y-2 px-4">
          {/* Home */}
          <Link
            href={`/${locale}`}
            onClick={() => onOpenChange(false)}
            className={cn(
              'block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              pathname === `/${locale}` || pathname === `/${locale}/`
                ? 'bg-bg-surface-2 text-text-primary'
                : 'text-text-secondary hover:bg-bg-surface-2 hover:text-text-primary',
            )}
          >
            {t('home')}
          </Link>

          <Link
            href={`/${locale}/countries`}
            prefetch={false}
            onClick={() => onOpenChange(false)}
            className="block rounded-lg px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-bg-surface-2 hover:text-text-primary"
          >
            {t('countries')}
          </Link>

          {/* The full competitions rail. Tapping any competition/team link closes the drawer —
              the click bubbles from the rail's <a> elements; the "View all" toggle is a <button>,
              so expanding it leaves the drawer open. */}
          <div
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('a')) onOpenChange(false);
            }}
          >
            {open && <DrawerCompetitionRail locale={locale} competitionLogos={COMPETITION_LOGOS} />}
          </div>
        </div>

        <Separator className="mx-4" />

        <div className="flex items-center gap-2 px-4">
          <LangSwitcher />
          <ThemeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
}
