// Fails the build if test hooks leaked into a production bundle.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2] ?? 'dist';
const hits = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html)$/.test(e.name) && fs.readFileSync(p, 'utf8').includes('__GAME__')) hits.push(p);
  }
};
walk(dir);
if (hits.length) {
  console.error(`Test hooks found in production build: ${hits.join(', ')}`);
  process.exit(1);
}
console.log(`prod build clean: no test hooks in ${dir}/`);
