import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useSyncExternalStore } from 'react';

import { ensureSession } from '@/lib/online';
import { supabase } from '@/lib/supabase';

/** Photos are saved as a square this many pixels wide: sharp enough for any avatar size. */
const PHOTO_PX = 512;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** An uploaded photo: `path` names it to the server, `url` shows it. */
export type Photo = { path: string; url: string };

/** Calls the `avatar` server function, which keeps the Cloudinary secret. */
async function avatarCall<T>(body: Record<string, unknown>): Promise<T> {
  await ensureSession();
  const { data, error } = await supabase.functions.invoke('avatar', { body });
  if (error) throw new Error('Could not reach the server. Check your internet and try again.');
  if (data?.error) throw new Error(data.error);
  return data as T;
}

type Signed = {
  uploadUrl: string;
  apiKey: string;
  params: Record<string, string | number>;
  signature: string;
  path: string;
  url: string;
};

/**
 * Lets the player pick a photo, crops it square, shrinks it and uploads it to Cloudinary.
 * Returns null when they cancel. Throws an Error with a friendly message on failure.
 * The photo only becomes their avatar for others once `setMyPhoto` saves it.
 */
export async function pickAndUploadPhoto(): Promise<Photo | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  let base64: string;
  try {
    // The picker may not report the size, so read it from the image itself.
    const image = await ImageManipulator.manipulate(asset.uri).renderAsync();
    const w = image.width || asset.width;
    const h = image.height || asset.height;
    if (!w || !h) throw new Error('size');
    // Crop the middle square (the Android/iOS crop is square already; the web one isn't),
    // then shrink. Always give exact sizes: the web resizer breaks on a missing one.
    const side = Math.min(w, h);
    const ctx = ImageManipulator.manipulate(asset.uri);
    ctx.crop({ originX: Math.floor((w - side) / 2), originY: Math.floor((h - side) / 2), width: side, height: side });
    if (side > PHOTO_PX) ctx.resize({ width: PHOTO_PX, height: PHOTO_PX });
    const done = await ctx.renderAsync();
    const saved = await done.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    if (!saved.base64) throw new Error('empty');
    base64 = saved.base64.replace(/^data:[^,]*,/, '');
  } catch {
    throw new Error('Could not read that photo. Try a different one.');
  }
  // Base64 is 4 characters for every 3 bytes.
  if ((base64.length * 3) / 4 > PHOTO_MAX_BYTES) throw new Error('That photo is too big. Pick one under 2 MB.');

  const signed = await avatarCall<Signed>({ action: 'sign' });
  const form = new FormData();
  form.append('file', `data:image/jpeg;base64,${base64}`);
  form.append('api_key', signed.apiKey);
  form.append('signature', signed.signature);
  for (const [k, v] of Object.entries(signed.params)) form.append(k, String(v));
  try {
    const res = await fetch(signed.uploadUrl, { method: 'POST', body: form });
    if (!res.ok) throw new Error(String(res.status));
  } catch {
    throw new Error('Could not upload the photo. Check your internet and try again.');
  }
  return { path: signed.path, url: signed.url };
}

/**
 * Makes `photo` your photo for other players (or removes it when null); the server also
 * deletes photos you no longer use. Best effort: failures are ignored.
 */
export async function setMyPhoto(photo: Photo | null): Promise<void> {
  try {
    await avatarCall({ action: 'save', path: photo?.path ?? null });
    const uid = await ensureSession();
    remember(uid, photo?.url ?? null);
  } catch {
    // Offline: your own avatar still shows the photo; others catch up next time.
  }
}

/* ---------- Other players' photos, looked up by user id and shared by every avatar ---------- */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** How long a looked-up photo is trusted before checking again. */
const FRESH_MS = 2 * 60 * 1000;

const known = new Map<string, { url: string | null; at: number }>();
const listeners = new Set<() => void>();
const wanted = new Set<string>();
let batch: ReturnType<typeof setTimeout> | null = null;

function remember(uid: string, url: string | null) {
  known.set(uid, { url, at: Date.now() });
  listeners.forEach((l) => l());
}

async function loadWanted() {
  batch = null;
  const ids = [...wanted];
  wanted.clear();
  if (!ids.length) return;
  try {
    const { photos } = await avatarCall<{ photos: Record<string, string> }>({ action: 'lookup', ids });
    const now = Date.now();
    for (const id of ids) known.set(id, { url: photos[id] ?? null, at: now });
    listeners.forEach((l) => l());
  } catch {
    // Try again the next time an avatar for them appears.
  }
}

function want(uid: string) {
  const k = known.get(uid);
  if (k && Date.now() - k.at < FRESH_MS) return;
  wanted.add(uid);
  // Gather every avatar on screen into one request.
  batch ??= setTimeout(loadWanted, 30);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** A player's uploaded photo URL, or null when they have none (or it isn't loaded yet). */
export function usePlayerPhoto(userId: string | undefined): string | null {
  const id = userId && UUID.test(userId) ? userId : undefined;
  useEffect(() => {
    if (id) want(id);
  }, [id]);
  return useSyncExternalStore(subscribe, () => (id ? (known.get(id)?.url ?? null) : null));
}
