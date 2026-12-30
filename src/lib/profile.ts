import { kv } from '@/lib/platform/kv';

export type Profile = {
  name: string;
  avatarColor: string;
  /** Uploaded photo, shown instead of the color or buddy. */
  photo?: { path: string; url: string } | null;
};

const KEY = 'profile';

export const NAME_MIN = 2;
export const NAME_MAX = 16;

export function getProfile(): Profile | null {
  try {
    const raw = kv.get(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Profile;
    return parsed.name ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile): void {
  kv.set(KEY, JSON.stringify(profile));
}

export function clearProfile(): void {
  kv.remove(KEY);
}

/** Returns an error message, or null when the name is fine. */
export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < NAME_MIN) return `Use at least ${NAME_MIN} letters.`;
  if (trimmed.length > NAME_MAX) return `Keep it under ${NAME_MAX + 1} letters.`;
  return null;
}
