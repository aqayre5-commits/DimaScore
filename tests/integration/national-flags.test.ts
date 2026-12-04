import { describe, it, expect } from 'vitest';
import { neon } from '@neondatabase/serverless';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { flagImageSrc } from '@/lib/logos/flag-src';

/**
 * Check the rendered flag resolution against national teams in the database.
 * Run with a database connection and network access.
 */
const sql = neon(process.env.DATABASE_URL!);
const q = (s: string, p: unknown[] = []) =>
  sql.query(s, p).then((r) => r as Record<string, unknown>[]);

const EXPECTED: Record<string, string> = {
  England: 'GB-ENG',
  Scotland: 'GB-SCT',
  Wales: 'GB-WLS',
  'Northern Ireland': 'GB-NIR',
  Kosovo: 'XK',
  Palestine: 'PS',
};

async function flagOk(src: string): Promise<boolean> {
  if (src.startsWith('/')) return existsSync(resolve(process.cwd(), 'public', src.slice(1)));
  try {
    const res = await fetch(src, { method: 'HEAD' });
    return res.status === 200;
  } catch {
    return false;
  }
}

describe('national-team flags (integration)', () => {
  it('home nations, Kosovo and Palestine keep their exact country_code', async () => {
    const rows = await q(
      `SELECT name->>'en' AS en, country_code FROM teams WHERE name->>'en' = ANY($1)`,
      [Object.keys(EXPECTED)],
    );
    const got = Object.fromEntries(rows.map((r) => [String(r.en), r.country_code]));
    for (const [name, code] of Object.entries(EXPECTED)) {
      expect(got[name], `${name} should exist`).toBeDefined();
      expect(got[name], `${name} country_code`).toBe(code);
    }
  });

  it('every national team resolves to an available flag', async () => {
    const rows = await q(`SELECT id, country_code AS cc FROM teams WHERE is_national = true`);
    const files = new Set<string>();
    const missing: number[] = [];
    for (const row of rows) {
      const teamId = Number(row.id);
      const countryCode = row.cc == null ? null : String(row.cc);
      const src = flagImageSrc({ teamId, countryCode, isNational: true });
      if (src) files.add(src);
      else missing.push(teamId);
    }
    expect(missing, 'national teams without a resolved flag').toEqual([]);

    const broken: string[] = [];
    const sources = [...files];
    for (let offset = 0; offset < sources.length; offset += 8) {
      await Promise.all(
        sources.slice(offset, offset + 8).map(async (src) => {
          if (!(await flagOk(src))) broken.push(src);
        }),
      );
    }
    expect(broken, 'unavailable flag images').toEqual([]);
  }, 60_000);
});
