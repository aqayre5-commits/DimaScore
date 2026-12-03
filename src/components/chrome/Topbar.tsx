'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { IntentLink } from '@/components/shared/IntentLink';
import { isCountryDirectoryPath } from '@/lib/seo/country-directory-url';
import { DesktopLangSwitcher } from './DesktopLangSwitcher';
import { ThemeToggle } from './ThemeToggle';
import './topbar.css';

export function Topbar() {
  const t = useTranslations('topbar');
  const locale = useLocale();
  const pathname = usePathname();
  const DestinationLink = isCountryDirectoryPath(pathname) ? IntentLink : Link;

  return (
    <nav data-app-topbar className="ds-topbar" aria-label={t('mainNav')}>
      <div className="ds-public-topbar">
        <DestinationLink href={`/${locale}`} className="ds-topbar-brand">
          <Image src="/master-logo-transparent.png" alt="" width={30} height={32} priority />
          <bdi dir="ltr">
            <span className="text-brand-green">Dima</span>
            <span className="text-brand-red">Score</span>
          </bdi>
        </DestinationLink>

        <div className="ds-topbar-actions">
          <div className="ds-topbar-action">
            <DesktopLangSwitcher />
          </div>
          <div className="ds-topbar-action">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </nav>
  );
}
