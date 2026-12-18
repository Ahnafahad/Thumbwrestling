// Keeps each template's copy of the playtest harness identical to packages/testing-tools.
//   node scripts/sync-shared.mjs          # copy canonical → templates
//   node scripts/sync-shared.mjs --check  # exit 1 if any copy differs (used in CI)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const canonical = path.join(root, 'packages/testing-tools/src/harness.ts');
const src = fs.readFileSync(canonical, 'utf8');
const check = process.argv.includes('--check');
let bad = 0;
for (const t of fs.readdirSync(path.join(root, 'templates'))) {
  const target = path.join(root, 'templates', t, 'tests/e2e/harness.ts');
  if (!fs.existsSync(path.dirname(target))) continue;
  const same = fs.existsSync(target) && fs.readFileSync(target, 'utf8') === src;
  if (check && !same) { console.error(`out of sync: ${path.relative(root, target)}`); bad++; }
  if (!check && !same) { fs.writeFileSync(target, src); console.log(`synced ${path.relative(root, target)}`); }
}
if (check) console.log(bad ? `${bad} harness copies out of sync` : 'harness copies in sync');
process.exit(bad ? 1 : 0);
