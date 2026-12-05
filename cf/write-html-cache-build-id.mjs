import { readFileSync, writeFileSync } from 'node:fs';

const nextBuildId = new URL(
  '../.open-next/server-functions/default/.next/BUILD_ID',
  import.meta.url,
);
const manifest = new URL('../.open-next/html-cache-build-id.json', import.meta.url);
const buildId = readFileSync(nextBuildId, 'utf8').trim();
if (!buildId) throw new Error('Next.js emitted an empty BUILD_ID');

writeFileSync(manifest, JSON.stringify({ buildId }) + '\n');
