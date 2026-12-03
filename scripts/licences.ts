// Lists the licence of every installed dependency (direct and indirect) and writes LICENCES.md.  node scripts/licences.ts
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const direct = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).dependencies || {}));
const WRAPPED: Record<string, string> = { 'axe-core': 'checker', '@spelech/playwright-layout-inspector': 'checker', '@yitec/renderlint': 'checker' };
const rows: { name: string; version: string; licence: string; role: string }[] = [];
for (const [p, info] of Object.entries<any>(lock.packages)) {
  if (!p) continue; const name = p.replace(/^.*node_modules\//, '');
  let licence = info.license; try { const j = JSON.parse(fs.readFileSync(path.join(root, p, 'package.json'), 'utf8')); licence = j.license || licence; } catch {}
  rows.push({ name, version: info.version, licence: String(licence || 'not stated'), role: WRAPPED[name] ? 'wrapped checker' : direct.has(name) ? 'direct' : 'indirect' + (info.optional ? ', optional' : '') });
}
rows.sort((a, b) => a.role.localeCompare(b.role) * -1 || a.name.localeCompare(b.name));
const copyleft = rows.filter((r) => /GPL|AGPL|SSPL/i.test(r.licence));
const md = ['# Licences of everything this tool installs', '', `Written by \`node scripts/licences.ts\` from package-lock.json and each package's own package.json. ${rows.length} packages.`, '',
  copyleft.length ? `**Copyleft (GPL family) packages found: ${copyleft.map((r) => r.name).join(', ')}.**` : 'No GPL, AGPL or SSPL package is installed.', '',
  'MPL-2.0 (axe-core) is a file-level copyleft licence: the package is used unchanged as a dependency and none of its files are copied or edited here.', '',
  '| Package | Version | Licence | Role |', '|---|---|---|---|', ...rows.map((r) => `| ${r.name} | ${r.version} | ${r.licence} | ${r.role} |`), '',
  '## Not installed by this tool', '',
  'The checkers that were only test subjects are not installed, wrapped or copied here. Their licences: ViewLint (AGPL-3.0-only), rlint (MIT), renderlint (MIT), HTML_CodeSniffer (BSD-3-Clause), IBM Equal Access (Apache-2.0), Siteimprove Alfa (MIT), QualWeb (ISC), Viewport Sentinel (Apache-2.0), Playwright Layout Inspector (MIT), layout-inspector-mcp (MIT), ViewProbe (MIT), responsive-audit (MIT); and Lighthouse (Apache-2.0). No code of ViewLint or of any other GPL or AGPL project is in this repository.', ''].join('\n');
fs.writeFileSync(path.join(root, 'LICENCES.md'), md); console.log(`${rows.length} packages; copyleft: ${copyleft.length}`); for (const r of rows) console.log(r.role.padEnd(18), r.licence.padEnd(14), r.name + '@' + r.version);
