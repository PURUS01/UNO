// Copies the game engine (src/game) into the Edge Function's shared folder.
// Deno needs explicit ".ts" extensions on relative imports, so they are added here.
// Run after changing anything in src/game:  npm run sync-engine
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'src', 'game');
const to = join(root, 'supabase', 'functions', '_shared', 'game');
const FILES = ['types.ts', 'deck.ts', 'rules.ts', 'seating.ts', 'engine.ts', 'bot.ts'];

mkdirSync(to, { recursive: true });
for (const file of FILES) {
  const source = readFileSync(join(from, file), 'utf8');
  const fixed = source.replace(/from '(\.{1,2}\/[^']+?)(?<!\.ts)'/g, "from '$1.ts'");
  writeFileSync(join(to, file), `// Generated from src/game/${file} by scripts/sync-engine.mjs. Do not edit.\n${fixed}`);
  console.log(`synced ${file}`);
}
