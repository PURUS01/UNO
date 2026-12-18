// Turns `expo export --platform web` output into a site GitHub Pages can serve, which
// phones can also add to their home screen like an app:
//   node scripts/finish-web.mjs <export dir>
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.resolve(process.argv[2] ?? 'dist-web');
const app = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
const base = `${app.experiments?.baseUrl ?? ''}/`;

for (const icon of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
  copyFileSync(path.join(root, 'assets/web', icon), path.join(out, icon));
}

// "Add to Home Screen": name, icons and full-screen mode.
writeFileSync(
  path.join(out, 'manifest.webmanifest'),
  JSON.stringify(
    {
      name: app.web.name,
      short_name: app.web.shortName,
      description: app.web.description,
      start_url: base,
      scope: base,
      display: 'standalone',
      orientation: 'portrait',
      background_color: app.web.backgroundColor,
      theme_color: app.web.themeColor,
      icons: [
        { src: `${base}icon-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png' },
      ],
    },
    null,
    2,
  ),
);

const tags = [
  `<link rel="manifest" href="${base}manifest.webmanifest">`,
  `<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">`,
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  `<meta name="apple-mobile-web-app-title" content="${app.web.shortName}">`,
  // Fill the whole screen under the iPhone notch, and stop double-tap zoom while playing.
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">',
].join('\n    ');

const indexPath = path.join(out, 'index.html');
let html = readFileSync(indexPath, 'utf8')
  .replace(/<meta name="viewport"[^>]*>\s*/, '')
  .replace('</head>', `    ${tags}\n  <style>body { background: ${app.web.backgroundColor}; } input, textarea { outline: none; }</style>\n</head>`);
writeFileSync(indexPath, html);

// GitHub Pages has no app routing: unknown paths (e.g. /UNO/room/ABCD) serve 404.html,
// so make it the app too. And skip Jekyll, which would hide the _expo folder.
writeFileSync(path.join(out, '404.html'), html);
writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`Web site ready in ${out} (base ${base})`);
