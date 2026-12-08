import "server-only";

/**
 * A small in-memory cache of recently served pictures and voice notes, so popular images
 * (avatars, activity covers) are sent straight from memory instead of being fetched again.
 * Least recently used entries are dropped first. The token is checked before the cache is read.
 */
const MAX_BYTES = 48 * 1024 * 1024;
const MAX_ITEM = 4 * 1024 * 1024;

type Entry = { bytes: Uint8Array<ArrayBuffer>; type: string };
const entries = new Map<string, Entry>();
let total = 0;

export function cacheGet(key: string): Entry | undefined {
  const hit = entries.get(key);
  if (!hit) return undefined;
  // Move to the end: most recently used.
  entries.delete(key);
  entries.set(key, hit);
  return hit;
}

export function cacheSet(key: string, entry: Entry): void {
  if (entry.bytes.byteLength > MAX_ITEM) return;
  const old = entries.get(key);
  if (old) {
    total -= old.bytes.byteLength;
    entries.delete(key);
  }
  entries.set(key, entry);
  total += entry.bytes.byteLength;
  for (const [k, v] of entries) {
    if (total <= MAX_BYTES) break;
    entries.delete(k);
    total -= v.bytes.byteLength;
  }
}

/** Drops every cached copy of a file (after it is deleted or replaced). */
export function cacheForget(objectPath: string): void {
  for (const [k, v] of entries) {
    if (k === objectPath || k.startsWith(`${objectPath}|`)) {
      entries.delete(k);
      total -= v.bytes.byteLength;
    }
  }
}
