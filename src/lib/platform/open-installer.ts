import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';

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
