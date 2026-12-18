import * as Application from 'expo-application';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Directory, File, Paths, type DownloadTask } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';

/** Where new versions of the app are published (GitHub Releases, one APK per release). */
export const RELEASES_REPO = 'PURUS01/UNO';
/** File name of the APK attached to each release. */
export const APK_NAME = 'UNO.apk';
/** Checksums published with each release, checked before an update is installed. */
export const SUMS_NAME = 'SHA256SUMS.txt';
/** Always points at the newest APK, so it can be shared as the download link. */
export const LATEST_APK_URL = `https://github.com/${RELEASES_REPO}/releases/latest/download/${APK_NAME}`;

/** Running inside Expo Go (development), where the app cannot update itself. */
export const inExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient || Application.applicationId === 'host.exp.exponent';

/** Version of the installed app, e.g. "1.0.0". */
export function currentVersion(): string {
  // In Expo Go the native version is Expo Go's own, so use the app's config instead.
  if (inExpoGo) return Constants.expoConfig?.version ?? '0.0.0';
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
}

/** Build number of the installed app (Android versionCode). */
export function currentBuild(): string | null {
  return inExpoGo ? null : Application.nativeBuildVersion;
}

export type UpdateInfo = {
  version: string;
  /** What changed, from the release description. */
  notes: string;
  apkUrl: string;
  /** Download size in bytes, when GitHub reports it. */
  sizeBytes: number | null;
  /** The APK's published SHA-256 (from the release's SHA256SUMS.txt), or null when missing. */
  sha256: string | null;
};

/** "28.1 MB" style size for showing to players. */
export function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Compares "1.2.0" style versions: >0 when a is newer than b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Reads SHA256SUMS.txt as `sha256sum` writes it, one "<sha256>  <file name>" line per file,
 * into { file name: lowercase sha256 }.
 */
export function parseSums(text: string): Record<string, string> {
  const sums: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    // sha256sum marks a file read in binary mode with "*" instead of the second space.
    const m = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(line.trimEnd());
    if (m) sums[m[2]] = m[1].toLowerCase();
  }
  return sums;
}

type ReleaseAsset = { name: string; browser_download_url: string; size?: number };

/**
 * Asks GitHub for the latest release. Returns it when it is newer than the installed app,
 * or null when the app is up to date. Throws when GitHub cannot be reached.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (res.status === 404) return null; // nothing published yet
  if (!res.ok) throw new Error('Could not reach the update server. Check your internet and try again.');
  const release = (await res.json()) as { tag_name: string; body?: string | null; assets?: ReleaseAsset[] };
  const version = release.tag_name.replace(/^v/i, '');
  if (compareVersions(version, currentVersion()) <= 0) return null;
  const assets = release.assets ?? [];
  const apk = assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  const sumsAsset = assets.find((a) => a.name === SUMS_NAME);
  let sha256: string | null = null;
  if (apk && sumsAsset) {
    try {
      const sums = await fetch(sumsAsset.browser_download_url);
      if (sums.ok) sha256 = parseSums(await sums.text())[apk.name] ?? null;
    } catch {
      // Without the checksum the update is still shown, but it cannot be installed in the app.
    }
  }
  return {
    version,
    notes: (release.body ?? '').trim(),
    apkUrl: apk?.browser_download_url ?? LATEST_APK_URL,
    sizeBytes: apk?.size ?? null,
    sha256,
  };
}

/**
 * Why an update download stopped, so the screen can say what to do next.
 * - cancelled: the player tapped Cancel
 * - stalled: nothing arrived for a while (the connection dropped)
 * - mismatch: the file is not exactly the published one, so it was deleted
 * - unverified: the release has no checksum, so it is not installed in the app
 * - network: the download failed
 */
export type UpdateFailure = 'cancelled' | 'stalled' | 'mismatch' | 'unverified' | 'network';

export class UpdateError extends Error {
  constructor(readonly reason: UpdateFailure) {
    super(reason);
  }
}

/** A download that receives nothing for this long has lost its connection. */
const STALL_MS = 30_000;

/** The cache folder where downloaded updates wait for Android's installer. */
function updatesFolder(): Directory {
  return new Directory(Paths.cache, 'updates');
}

const updateFileName = (version: string) => `UNO-${version}.apk`;

/**
 * Starts downloading the update inside the app, reporting progress from 0 to 1. `done`
 * resolves with the file only once it is downloaded AND its SHA-256 matches the one
 * published with the release; otherwise it rejects with an UpdateError and leaves no file
 * behind. An update downloaded earlier (say while Android asked to allow installs) is
 * reused when it still checks out. Then openInstaller shows Android's Update screen.
 */
export function startUpdateDownload(
  update: UpdateInfo,
  onProgress: (fraction: number) => void,
): { done: Promise<string>; cancel: () => void } {
  let task: DownloadTask | null = null;
  let stopped: 'cancelled' | 'stalled' | null = null;
  let watchdog: ReturnType<typeof setInterval> | undefined;
  const stop = (why: 'cancelled' | 'stalled') => {
    if (stopped) return;
    stopped = why;
    task?.cancel();
  };

  const run = async (): Promise<string> => {
    // Never install something that cannot be checked.
    if (!update.sha256) throw new UpdateError('unverified');
    const folder = updatesFolder();
    folder.create({ intermediates: true, idempotent: true });
    const apk = new File(folder, updateFileName(update.version));

    if (apk.exists) {
      if ((await apk.digest('SHA-256')) === update.sha256) {
        onProgress(1);
        return apk.uri;
      }
      apk.delete();
    }

    let lastProgress = Date.now();
    watchdog = setInterval(() => {
      if (Date.now() - lastProgress > STALL_MS) stop('stalled');
    }, 5_000);
    task = File.createDownloadTask(update.apkUrl, apk, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        lastProgress = Date.now();
        const total = totalBytes > 0 ? totalBytes : (update.sizeBytes ?? 0);
        if (total > 0) onProgress(Math.min(1, bytesWritten / total));
      },
    });
    if (stopped) throw new UpdateError(stopped);

    let file: File | null;
    try {
      file = await task.downloadAsync();
    } catch {
      file = null;
    }
    if (!file) {
      if (apk.exists) apk.delete();
      throw new UpdateError(stopped ?? 'network');
    }
    onProgress(1);
    if ((await file.digest('SHA-256')) !== update.sha256) {
      file.delete();
      throw new UpdateError('mismatch');
    }
    return file.uri;
  };

  const done = run().finally(() => clearInterval(watchdog));
  return { done, cancel: () => stop('cancelled') };
}

/**
 * Deletes downloaded updates the app no longer needs (this version and older), so old APKs
 * do not use up the phone's storage. Safe to call on every launch.
 */
export function cleanUpUpdates(): void {
  if (inExpoGo) return;
  try {
    // Where version 1.0.2 saved its download.
    const legacy = new File(Paths.cache, 'UNO-update.apk');
    if (legacy.exists) legacy.delete();
    const folder = updatesFolder();
    if (!folder.exists) return;
    for (const entry of folder.list()) {
      const m = /^UNO-(\d+\.\d+\.\d+)\.apk$/.exec(entry.name);
      if (!m || compareVersions(m[1], currentVersion()) <= 0) entry.delete();
    }
  } catch {
    // Only tidying up; never get in the player's way.
  }
}

/** Opens Android's "Update this app?" screen for a downloaded APK. */
export async function openInstaller(fileUri: string): Promise<void> {
  const contentUri = await getContentUriAsync(fileUri);
  await startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    type: 'application/vnd.android.package-archive',
    // FLAG_GRANT_READ_URI_PERMISSION: lets the installer read the file.
    flags: 1,
  });
}
