import Storage from 'expo-sqlite/kv-store';

export type Profile = {
  name: string;
  avatarColor: string;
};

const KEY = 'profile';

export const NAME_MIN = 2;
export const NAME_MAX = 16;

export function getProfile(): Profile | null {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Profile;
    return parsed.name ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile): void {
  Storage.setItemSync(KEY, JSON.stringify(profile));
}

export function clearProfile(): void {
  Storage.removeItemSync(KEY);
}

/** Returns an error message, or null when the name is fine. */
export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < NAME_MIN) return `Use at least ${NAME_MIN} letters.`;
  if (trimmed.length > NAME_MAX) return `Keep it under ${NAME_MAX + 1} letters.`;
  return null;
}
