import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { IntentLink } from '@/components/shared/IntentLink';
import './brand-link.css';

interface BrandLinkProps {
  locale: string;
  placement: 'header' | 'footer';
  intent?: boolean;
}

export function BrandLink({ locale, placement, intent }: BrandLinkProps) {
  const t = useTranslations('app');
  const header = placement === 'header';
  const DestinationLink = intent ? IntentLink : Link;
  const size = header ? 32 : 24;
  const className = header
    ? 'ds-topbar-brand'
    : 'ds-footer-brand self-start text-xl font-bold text-text-primary';

  return (
    <DestinationLink href={`/${locale}`} className={`ds-brand-link ${className}`}>
      <Image
        src="/dimascore-logo-small.svg"
        alt=""
        width={size}
        height={size}
        className="ds-brand-emblem"
        loading={header ? 'eager' : undefined}
        unoptimized
      />
      {header ? (
        <bdi dir="ltr">
          <span className="text-brand-green">Dima</span>
          <span className="text-brand-red">Score</span>
        </bdi>
      ) : (
        <bdi>{t('name')}</bdi>
      )}
    </DestinationLink>
  );
}
