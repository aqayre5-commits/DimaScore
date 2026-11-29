import { notFound } from 'next/navigation';
import { isSeasonSegment } from '@/lib/seo/competition-tab-redirects';
import {
  CompetitionBracket,
  competitionBracketMetadata,
  type BracketParams,
} from '../../competition-bracket';

interface PageProps {
  params: Promise<BracketParams & { season: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const route = await params;
  if (!isSeasonSegment(route.season)) notFound();
  return competitionBracketMetadata(route, Number(route.season));
}

export default async function CompetitionSeasonBracketPage({ params }: PageProps) {
  const route = await params;
  if (!isSeasonSegment(route.season)) notFound();
  return <CompetitionBracket {...route} season={Number(route.season)} />;
}
