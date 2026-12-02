import { connection } from 'next/server';
import { getHomeFeaturedSnapshot } from '@/lib/home/editorial';

export async function GET() {
  await connection();
  const featured = await getHomeFeaturedSnapshot();
  if (!featured) return new Response(null, { status: 503 });
  return Response.json(featured, {
    headers: { 'Cache-Control': 'public, max-age=0, must-revalidate, s-maxage=1' },
  });
}
