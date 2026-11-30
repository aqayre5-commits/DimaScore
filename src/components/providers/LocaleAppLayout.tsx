import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { requireLocale } from '@/lib/i18n/require-locale';
import { pickClientMessages } from '@/lib/i18n/client-messages';
import { AppShell } from './AppShell';

const directoryNamespaces = [
  'app', 'chrome', 'footer', 'matchDetail', 'megaMenu', 'mobileTabBar', 'nav', 'search',
  'theme', 'topNav', 'topStrip', 'topbar', 'shared',
] as const;

export async function LocaleAppLayout({
  children,
  params,
  directory = false,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
  directory?: boolean;
}) {
  const locale = requireLocale((await params).locale);
  setRequestLocale(locale);
  const messages = (await import(`@/lib/i18n/messages/${locale}.json`)).default;
  const clientMessages = directory
    ? {
        ...Object.fromEntries(directoryNamespaces.map((name) => [name, messages[name]])),
        matchCentre: { rail: messages.matchCentre.rail },
      }
    : pickClientMessages(messages);

  return (
    <NextIntlClientProvider locale={locale} messages={clientMessages}>
      <AppShell locale={locale}>{children}</AppShell>
    </NextIntlClientProvider>
  );
}
