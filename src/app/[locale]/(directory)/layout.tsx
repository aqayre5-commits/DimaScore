import '../../directory.css';
import '@/components/league/competition-page.css';
import '@/components/home/home-page.css';

import { mcFont } from '@/components/match/centre/font';
import { LocaleAppLayout } from '@/components/providers/LocaleAppLayout';
import type { ComponentProps } from 'react';

export default function DirectoryLayout({
  children,
  ...props
}: Omit<ComponentProps<typeof LocaleAppLayout>, 'directory'>) {
  return (
    <LocaleAppLayout {...props} directory>
      <div className={`mc ${mcFont.variable}`}>{children}</div>
    </LocaleAppLayout>
  );
}
