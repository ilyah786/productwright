// Reads an installed package's version and licence without going through its "exports" map.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function pkgInfo(name: string): { version: string; license: string; dir: string } {
  for (let dir = path.dirname(fileURLToPath(import.meta.url)); ; dir = path.dirname(dir)) {
    const file = path.join(dir, 'node_modules', name, 'package.json');
    if (fs.existsSync(file)) { const p = JSON.parse(fs.readFileSync(file, 'utf8')); return { version: p.version, license: typeof p.license === 'string' ? p.license : 'see package', dir: path.dirname(file) }; }
    if (dir === path.dirname(dir)) throw new Error(`package ${name} is not installed`);
  }
}
