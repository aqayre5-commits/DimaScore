'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDown, Star } from 'lucide-react';
import { IntentLink } from '@/components/shared/IntentLink';
import { isCountryDirectoryPath } from '@/lib/seo/country-directory-url';
import { DesktopLangSwitcher } from './DesktopLangSwitcher';
import { SettingsSheet } from './SettingsSheet';
import { ThemeToggle } from './ThemeToggle';
import { navigationSection, primarySections, useSiteNavigation } from './site-navigation';
import './topbar.css';

export function Topbar() {
  const t = useTranslations('topbar');
  const locale = useLocale();
  const pathname = usePathname();
  const { section, open, openFlyout, deferFlyoutClose } = useSiteNavigation();
  const DestinationLink = isCountryDirectoryPath(pathname) ? IntentLink : Link;
  const home = pathname === `/${locale}` || pathname === `/${locale}/`;
  const currentSection = navigationSection(pathname);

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

        <div className="ds-topbar-links">
          <DestinationLink
            href={`/${locale}`}
            className="ds-topbar-link"
            aria-current={home ? 'page' : undefined}
          >
            {t('home')}
          </DestinationLink>
          {primarySections.map((item) => (
            <button
              key={item}
              type="button"
              className="ds-topbar-link"
              aria-haspopup="dialog"
              aria-expanded={section === item}
              aria-current={!section && item === currentSection ? 'location' : undefined}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') openFlyout(item, event.currentTarget, false);
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') deferFlyoutClose();
              }}
              onClick={(event) => openFlyout(item, event.currentTarget, true)}
            >
              {t(item)}
            </button>
          ))}
        </div>

        <div className="ds-topbar-mobile">
          <button
            type="button"
            className="ds-topbar-mobile-button ds-topbar-browser-trigger"
            aria-haspopup="dialog"
            aria-expanded={section === 'competitions'}
            onClick={(event) => open('competitions', event.currentTarget)}
          >
            {t('browse')}
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ds-topbar-mobile-button"
            aria-label={t('favourites')}
            aria-haspopup="dialog"
            aria-expanded={section === 'favourites'}
            onClick={(event) => open('favourites', event.currentTarget)}
          >
            <Star size={20} aria-hidden="true" />
          </button>
          <SettingsSheet className="ds-topbar-mobile-button" />
        </div>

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
