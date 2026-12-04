'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ListOrdered, Network, Shield, Trophy } from 'lucide-react';
import { competitionSections, navigationSection, useSiteNavigation } from './site-navigation';

const sections = [...competitionSections, 'teams'] as const;
const icons = { leagues: ListOrdered, cups: Trophy, tournaments: Network, teams: Shield };

export function MobileBottomTabBar() {
  const t = useTranslations('topbar');
  const tMobile = useTranslations('mobileTabBar');
  const pathname = usePathname();
  const current = navigationSection(pathname);
  const { section, open } = useSiteNavigation();

  return (
    <nav className="ds-mobile-nav" aria-label={tMobile('navLabel')}>
      {sections.map((item) => {
        const Icon = icons[item];
        return (
          <button
            key={item}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={section === item}
            aria-current={!section && current === item ? 'location' : undefined}
            onClick={(event) => open(item, event.currentTarget)}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{t(item)}</span>
          </button>
        );
      })}
    </nav>
  );
}
