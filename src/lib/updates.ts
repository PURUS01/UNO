import * as Application from 'expo-application';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';

/** Where new versions of the app are published (GitHub Releases, one APK per release). */
export const RELEASES_REPO = 'PURUS01/UNO';
/** File name of the APK attached to each release. */
export const APK_NAME = 'UNO.apk';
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
 * Asks GitHub for the latest release. Returns it when it is newer than the installed app,
 * or null when the app is up to date. Throws when GitHub cannot be reached.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (res.status === 404) return null; // nothing published yet
  if (!res.ok) throw new Error('Could not reach the update server. Check your internet and try again.');
  const release = (await res.json()) as {
    tag_name: string;
    body?: string | null;
    assets?: { name: string; browser_download_url: string; size?: number }[];
  };
  const version = release.tag_name.replace(/^v/i, '');
  if (compareVersions(version, currentVersion()) <= 0) return null;
  const apk = release.assets?.find((a) => a.name.toLowerCase().endsWith('.apk'));
  return {
    version,
    notes: (release.body ?? '').trim(),
    apkUrl: apk?.browser_download_url ?? LATEST_APK_URL,
    sizeBytes: apk?.size ?? null,
  };
}

/**
 * Downloads the update inside the app (reporting progress from 0 to 1), then opens
 * Android's installer for it. Android always asks the player to confirm with "Update";
 * the first time it may also ask to allow installs from this app. Returns the downloaded
 * file, so the installer can be opened again if the player closed it.
 */
export async function downloadUpdate(url: string, onProgress: (fraction: number) => void): Promise<string> {
  const destination = new File(Paths.cache, 'UNO-update.apk');
  if (destination.exists) destination.delete();
  const task = File.createDownloadTask(url, destination, {
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (totalBytes > 0) onProgress(Math.min(1, bytesWritten / totalBytes));
    },
  });
  const file = await task.downloadAsync();
  if (!file) throw new Error('The download stopped. Try again.');
  onProgress(1);
  return file.uri;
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
