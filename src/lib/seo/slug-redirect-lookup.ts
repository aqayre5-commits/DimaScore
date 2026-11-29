/** Canonical slug for an id. Throws if the database is unreachable. */

import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import type { SlugRedirectRef } from '@/lib/seo/slug-redirect';
import { slugify } from '@/lib/ingestion/slug';

export async function lookupCanonicalSlug(ref: SlugRedirectRef): Promise<string | null> {
  if (ref.kind === 'coach') {
    const [row] = await db
      .select({ name: schema.coaches.name })
      .from(schema.coaches)
      .where(eq(schema.coaches.id, ref.id))
      .limit(1);
    return row ? `${slugify(row.name)}-${ref.id}` : null;
  }
  const [row] = await db
    .select({ slug: schema.players.slug })
    .from(schema.players)
    .where(eq(schema.players.id, ref.id))
    .limit(1);
  return row?.slug ?? null;
}
