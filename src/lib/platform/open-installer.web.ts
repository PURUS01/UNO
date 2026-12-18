/** The web version updates by itself, so there is nothing to install. */
export async function openInstaller(_fileUri: string): Promise<void> {
  throw new Error('Installing an APK is only possible on Android.');
}
