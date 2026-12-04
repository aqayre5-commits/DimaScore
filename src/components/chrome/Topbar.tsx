'use client';

import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { isCountryDirectoryPath } from '@/lib/seo/country-directory-url';
import { BrandLink } from './BrandLink';
import { DesktopLangSwitcher } from './DesktopLangSwitcher';
import { ThemeToggle } from './ThemeToggle';
import './topbar.css';

export function Topbar() {
  const t = useTranslations('topbar');
  const locale = useLocale();
  const pathname = usePathname();
  const intent = isCountryDirectoryPath(pathname);

  return (
    <nav data-app-topbar className="ds-topbar" aria-label={t('mainNav')}>
      <div className="ds-public-topbar">
        <BrandLink locale={locale} placement="header" intent={intent} />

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
