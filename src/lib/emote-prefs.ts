import { cleanEmotes, DefaultEmotes, type Emote } from '@/constants/emotes';
import { kv } from '@/lib/platform/kv';

const KEY = 'myEmotes';

/** The emotes on this player's wheel, in order. Falls back to the defaults. */
export function getMyEmotes(): Emote[] {
  try {
    const raw = kv.get(KEY);
    const saved = raw ? cleanEmotes(JSON.parse(raw)) : [];
    return saved.length > 0 ? saved : [...DefaultEmotes];
  } catch {
    return [...DefaultEmotes];
  }
}

export function saveMyEmotes(list: readonly Emote[]): void {
  kv.set(KEY, JSON.stringify(cleanEmotes(list)));
}
