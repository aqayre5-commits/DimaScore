'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import type { Locale } from '@/lib/i18n/config';
import { localeSwitchPath } from '@/lib/i18n/locale-switch-path';

const localeLabels: Record<Locale, string> = {
  fr: 'Français',
  en: 'English',
  ar: 'العربية',
};

export function LangSwitcher() {
  const t = useTranslations('nav');
  const locale = useLocale();
  const router = useRouter();
  function switchLocale(newLocale: Locale) {
    if (newLocale === locale) return;
    // The scoreboards update the date and tab through History without a full navigation.
    router.push(localeSwitchPath(window.location, newLocale));
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" aria-label={t('language')} />}>
        <Globe className="size-4" />
        <span className="uppercase text-xs font-semibold">{locale}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8}>
        {Object.entries(localeLabels).map(([code, label]) => (
          <DropdownMenuItem
            key={code}
            onClick={() => switchLocale(code as Locale)}
            className={locale === code ? 'font-semibold text-text-primary' : ''}
          >
            <span className="uppercase text-xs text-text-tertiary w-6">{code}</span>
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
