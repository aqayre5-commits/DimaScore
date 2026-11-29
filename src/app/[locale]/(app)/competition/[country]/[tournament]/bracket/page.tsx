import {
  CompetitionBracket,
  competitionBracketMetadata,
  type BracketParams,
} from '../competition-bracket';

interface PageProps {
  params: Promise<BracketParams>;
}

export async function generateMetadata({ params }: PageProps) {
  return competitionBracketMetadata(await params);
}

export default async function CompetitionBracketPage({ params }: PageProps) {
  return <CompetitionBracket {...await params} />;
}
