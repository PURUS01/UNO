// The `avatar` Edge Function: player photos, stored on Cloudinary.
// The Cloudinary API secret lives only here (as a function secret), never in the app.
//
//   { action: 'sign' }            -> signature for one upload into your own folder
//   { action: 'save', path }      -> make that upload your photo (path null: remove it)
//   { action: 'lookup', ids }     -> photo URLs for these players
//
// Secrets: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** Every player's photos sit in `uno-avatars/<user id>/`. */
const FOLDER = 'uno-avatars';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LOOKUP = 50;

const CLOUD = Deno.env.get('CLOUDINARY_CLOUD_NAME') ?? '';
const API_KEY = Deno.env.get('CLOUDINARY_API_KEY') ?? '';
const API_SECRET = Deno.env.get('CLOUDINARY_API_SECRET') ?? '';

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (keys.default) return keys.default;
  } catch {
    // fall through to the legacy key
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

class UserError extends Error {}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Cloudinary signature: the params sorted by name, joined as a query string, plus the secret. */
function signParams(params: Record<string, string | number>): Promise<string> {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return sha1Hex(text + API_SECRET);
}

/** The photo as shown in the app: a small square, centred on the face, in a light format. */
function photoUrl(path: string): string {
  return `https://res.cloudinary.com/${CLOUD}/image/upload/c_fill,g_face,w_256,h_256,q_auto,f_auto/${FOLDER}/${path}`;
}

const cloudAuth = () => 'Basic ' + btoa(`${API_KEY}:${API_SECRET}`);

/** Deletes your uploaded photos except `keep`. Best effort. */
async function removeOld(uid: string, keep: string | null) {
  try {
    const list = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD}/resources/image/upload?prefix=${encodeURIComponent(`${FOLDER}/${uid}/`)}&max_results=100`,
      { headers: { Authorization: cloudAuth() } },
    );
    if (!list.ok) return;
    const { resources = [] } = (await list.json()) as { resources?: { public_id: string }[] };
    const keepId = keep ? `${FOLDER}/${keep}` : null;
    const old = resources.map((r) => r.public_id).filter((id) => id !== keepId && id.startsWith(`${FOLDER}/${uid}/`));
    if (!old.length) return;
    const query = old.map((id) => `public_ids[]=${encodeURIComponent(id)}`).join('&');
    await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/resources/image/upload?${query}`, {
      method: 'DELETE',
      headers: { Authorization: cloudAuth() },
    });
  } catch (e) {
    console.error('cloudinary cleanup', e);
  }
}

async function sign(uid: string) {
  const name = Date.now().toString(36);
  const params = {
    public_id: `${FOLDER}/${uid}/${name}`,
    timestamp: Math.floor(Date.now() / 1000),
    allowed_formats: 'jpg,jpeg,png,webp',
    // Whatever arrives is stored at most 512 px, so a stolen signature can't fill the account.
    transformation: 'c_limit,w_512,h_512',
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`,
    apiKey: API_KEY,
    params,
    signature: await signParams(params),
    path: `${uid}/${name}`,
    url: photoUrl(`${uid}/${name}`),
  };
}

async function save(uid: string, body: { path?: unknown }) {
  const path = body.path ?? null;
  if (path !== null && (typeof path !== 'string' || !new RegExp(`^${uid}/[a-z0-9]{1,16}$`).test(path))) {
    throw new UserError('That photo is not yours.');
  }
  if (path) {
    const { error } = await admin.from('avatar_photos').upsert({ user_id: uid, path, updated_at: new Date().toISOString() });
    if (error) throw error;
  } else {
    const { error } = await admin.from('avatar_photos').delete().eq('user_id', uid);
    if (error) throw error;
  }
  await removeOld(uid, path);
  return { ok: true, url: path ? photoUrl(path) : null };
}

async function lookup(body: { ids?: unknown }) {
  const ids = Array.isArray(body.ids)
    ? [...new Set(body.ids.filter((id): id is string => typeof id === 'string' && UUID.test(id)))].slice(0, MAX_LOOKUP)
    : [];
  if (!ids.length) return { photos: {} };
  const { data, error } = await admin.from('avatar_photos').select('user_id, path').in('user_id', ids);
  if (error) throw error;
  const photos: Record<string, string> = {};
  for (const row of data ?? []) photos[row.user_id] = photoUrl(row.path);
  return { photos };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (!CLOUD || !API_KEY || !API_SECRET) return reply(200, { error: 'Photos are not set up yet.' });
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    const { data: auth, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !auth.user) return reply(401, { error: 'Please restart the app and try again.' });
    const uid = auth.user.id;

    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case 'sign':
        return reply(200, await sign(uid));
      case 'save':
        return reply(200, await save(uid, body));
      case 'lookup':
        return reply(200, await lookup(body));
      default:
        return reply(200, { error: 'Unknown action.' });
    }
  } catch (e) {
    if (e instanceof UserError) return reply(200, { error: e.message });
    console.error(e);
    return reply(500, { error: 'Something went wrong on the server. Try again.' });
  }
});
