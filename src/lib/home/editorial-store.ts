import { getCloudflareContext } from '@opennextjs/cloudflare';

interface Stored<T> {
  value: T;
  etag: string;
}

interface EditorialStore {
  read<T>(key: string): Promise<Stored<T> | null>;
  write<T>(key: string, value: T, expectedEtag?: string): Promise<boolean>;
}

type EditorialBucket = {
  get(key: string): Promise<{ etag: string; json<T>(): Promise<T> } | null>;
  put(key: string, value: string, options: { onlyIf: Headers }): Promise<object | null>;
};

const globalStore = globalThis as typeof globalThis & {
  dimascoreHomeEditorialLocal?: Map<string, Stored<unknown>>;
};

/** Next running directly in local development has a single, process-shared edition. */
const localStore: EditorialStore = {
  async read<T>(key: string) {
    return (globalStore.dimascoreHomeEditorialLocal?.get(key) ?? null) as Stored<T> | null;
  },
  async write(key, value, expectedEtag) {
    const entries = (globalStore.dimascoreHomeEditorialLocal ??= new Map());
    if (entries.get(key)?.etag !== expectedEtag) return false;
    entries.set(key, { value, etag: crypto.randomUUID() });
    return true;
  },
};

export function homeEditorialStore(): EditorialStore {
  let env: { NEXT_INC_CACHE_R2_BUCKET?: EditorialBucket };
  try {
    env = getCloudflareContext().env as typeof env;
  } catch {
    return localStore;
  }
  const bucket = env.NEXT_INC_CACHE_R2_BUCKET;
  if (!bucket) throw new Error('Homepage editorial store binding is missing');

  return {
    async read<T>(key: string) {
      const entry = await bucket.get(key);
      return entry ? { etag: entry.etag, value: await entry.json<T>() } : null;
    },
    async write(key, value, expectedEtag) {
      const condition = expectedEtag
        ? new Headers({ 'If-Match': `"${expectedEtag}"` })
        : new Headers({ 'If-None-Match': '*' });
      try {
        return (await bucket.put(key, JSON.stringify(value), { onlyIf: condition })) !== null;
      } catch (error) {
        // R2 may throttle two Workers trying to claim the same lease at once.
        if (error instanceof Error && /(?:\b429\b|rate limit)/i.test(error.message)) return false;
        throw error;
      }
    },
  };
}
