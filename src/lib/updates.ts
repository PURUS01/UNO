import * as Application from 'expo-application';
import Constants, { ExecutionEnvironment } from 'expo-constants';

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
};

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
    assets?: { name: string; browser_download_url: string }[];
  };
  const version = release.tag_name.replace(/^v/i, '');
  if (compareVersions(version, currentVersion()) <= 0) return null;
  const apk = release.assets?.find((a) => a.name.toLowerCase().endsWith('.apk'));
  return {
    version,
    notes: (release.body ?? '').trim(),
    apkUrl: apk?.browser_download_url ?? LATEST_APK_URL,
  };
}
