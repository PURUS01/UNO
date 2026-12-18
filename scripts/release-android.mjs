// Releases a new version of the Android app:
//
//   npm run release -- 1.0.1 "What changed in this version"
//
// Bumps the version in app.json, commits it, tags the commit v1.0.1 (the tag message is
// the release notes), pushes, and starts .github/workflows/android-release.yml. GitHub
// then builds the signed APK and publishes it as a Release, which the app's
// "Check for updates" button finds. Needs the GitHub CLI logged in (gh auth login).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const [version, notes = ''] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  console.error('Usage: npm run release -- <version like 1.0.1> "<what changed>"');
  process.exit(1);
}

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

if (git('status', '--porcelain')) {
  console.error('Commit or stash your changes first, so the release contains exactly what you tested.');
  process.exit(1);
}
const tag = `v${version}`;
if (git('tag', '-l', tag)) {
  console.error(`${tag} already exists.`);
  process.exit(1);
}

const appJsonPath = path.join(root, 'app.json');
const app = JSON.parse(readFileSync(appJsonPath, 'utf8'));
const old = app.expo.version;
app.expo.version = version;
// Android only installs an update with a higher build number.
app.expo.android.versionCode = (app.expo.android.versionCode ?? 0) + 1;
writeFileSync(appJsonPath, JSON.stringify(app, null, 2) + '\n');
console.log(`Version ${old} -> ${version} (build ${app.expo.android.versionCode})`);

git('add', 'app.json');
git('commit', '-m', `Release ${version}`);
git('tag', '-a', tag, '-m', notes || `Version ${version}`);
git('push', 'origin', 'HEAD', tag);
execFileSync('gh', ['workflow', 'run', 'android-release.yml', '-R', 'PURUS01/UNO', '--ref', 'main', '-f', `tag=${tag}`], {
  cwd: root,
  stdio: 'inherit',
});
// The website gets the same version.
execFileSync('gh', ['workflow', 'run', 'web.yml', '-R', 'PURUS01/UNO', '--ref', 'main', '-f', `ref=${tag}`], {
  cwd: root,
  stdio: 'inherit',
});

console.log(`\nPushed ${tag}. GitHub is building the APK: https://github.com/PURUS01/UNO/actions`);
console.log('When it finishes, the app offers the update and the download link serves it:');
console.log('https://github.com/PURUS01/UNO/releases/latest/download/UNO.apk');
console.log('The website updates too: https://purus01.github.io/UNO/');
