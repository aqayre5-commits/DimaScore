import { notFound, permanentRedirect } from 'next/navigation';
import { locales, type Locale } from '@/lib/i18n/config';
import { teamHref } from '@/lib/team/hub-paths';
import { getCachedTeam } from '@/lib/team/team-hub-page';

interface PageProps {
  params: Promise<{ locale: string; slug: string[] }>;
}

export default async function TeamPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!locales.includes(locale as Locale) || slug.length !== 1) notFound();
  const team = await getCachedTeam(slug[0]);
  if (!team) notFound();
  permanentRedirect(teamHref(locale as Locale, team));
}
