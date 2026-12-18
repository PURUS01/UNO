// On the web the browser's own storage is used (SQLite in the browser needs server headers
// that static hosting like GitHub Pages cannot send).
export const kv = {
  get: (key: string): string | null => globalThis.localStorage?.getItem(key) ?? null,
  set: (key: string, value: string): void => globalThis.localStorage?.setItem(key, value),
  remove: (key: string): void => globalThis.localStorage?.removeItem(key),
};
