// Writes dist/: the files of src/ as JavaScript, for the npm package.  node scripts/build.ts
// Node runs the TypeScript of src/ directly, but not from inside node_modules, so an installed copy needs JavaScript.
// Types are removed with Node's own stripTypeScriptTypes (nothing else is changed, line for line), and the
// ".ts" of every relative import becomes ".js". JSON files of src/ are copied. Nothing is added from outside src/.
import fs from 'node:fs';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'src'), out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
let n = 0;
for (const rel of fs.readdirSync(src, { recursive: true }).map(String).sort()) {
  const from = path.join(src, rel);
  if (!fs.statSync(from).isFile()) continue;
  let to = path.join(out, rel), text = fs.readFileSync(from, 'utf8');
  if (rel.endsWith('.ts')) {
    text = stripTypeScriptTypes(text).replace(/((?:from|import)\s*\(?\s*['"])(\.{1,2}\/[^'"]+)\.ts(['"])/g, '$1$2.js$3');
    to = to.slice(0, -3) + '.js';
  } else if (!rel.endsWith('.json')) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
  n++;
}
const left = fs.readdirSync(out, { recursive: true }).map(String).filter((f) => f.endsWith('.js'))
  .filter((f) => /(?:from|import)\s*\(?\s*['"]\.{1,2}\/[^'"]+\.ts['"]/.test(fs.readFileSync(path.join(out, f), 'utf8')));
if (left.length) { console.error(`build: a relative import of a .ts file is left in ${left.join(', ')}`); process.exit(1); }
console.log(`build: ${n} files written to dist/`);
