/** Match a URL hash to a tab's canonical fragment or LANG-006 aliases. */
export function matchTabByHash<T extends { hash: string; hashAliases?: string[] }>(
  tabs: T[],
  hash: string,
): T | undefined {
  let decoded = hash;
  try {
    decoded = decodeURIComponent(hash);
  } catch {
    // Keep a malformed fragment inert.
  }
  return tabs.find(
    (tab) =>
      tab.hash === hash ||
      tab.hash === decoded ||
      tab.hashAliases?.includes(hash) ||
      tab.hashAliases?.includes(decoded),
  );
}
