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
  const className = header ? 'ds-topbar-brand' : 'ds-footer-brand self-start text-xl font-bold';
  const name = header ? 'DimaScore' : t('name');
  const prefix = name.startsWith('ديما') ? 'ديما' : 'Dima';
  const splitAt = name.startsWith(prefix) ? prefix.length : name.length;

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
      <bdi className="text-brand-green" dir={header ? 'ltr' : undefined}>
        {name.slice(0, splitAt)}
        {splitAt < name.length && <span className="text-brand-red">{name.slice(splitAt)}</span>}
      </bdi>
    </DestinationLink>
  );
}
