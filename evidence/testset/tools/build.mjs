// Builds cases/<id>/{bug.html, fixed.html, case.json} from src/cases/<id>.mjs.
//   node tools/build.mjs [ID ...]
// A source file exports { title, viewport, state, probe, axeRules, axeRulesOnFixed, selectors?, html }.
// In html, ⟦bug text¦fixed text⟧ marks the only places where the two pages differ.
// The probe is written as a function; the helpers it uses from tools/helpers.js are copied into it,
// so the string in case.json runs by itself in the page.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const faults = JSON.parse(fs.readFileSync(path.join(root, 'faults.json'), 'utf8'));
const helpers = {};
for (const part of fs.readFileSync(path.join(root, 'tools', 'helpers.js'), 'utf8').split(/\n(?=(?:async )?function )/)) {
  const m = part.match(/^(?:async )?function (\w+)/); if (m) helpers[m[1]] = part.trim();
}

function probeSource(fn) {
  const src = fn.toString(); const need = new Set(); const queue = [src];
  while (queue.length) {
    const s = queue.pop();
    for (const name of Object.keys(helpers)) if (!need.has(name) && new RegExp(`\\b${name}\\(`).test(s)) { need.add(name); queue.push(helpers[name]); }
  }
  const body = [...need].sort().map((n) => helpers[n]).join('\n');
  return `async () => {\n${body}\nreturn await (${src})();\n}`;
}

// Width ranges for each device named in faults.json.
const WIDTHS = { phone: [360, 430], 'small phone': [320, 320], tablet: [1024, 1024], desktop: [1280, 1440] };
const only = process.argv.slice(2);
const problems = []; let built = 0;

for (const f of faults) {
  if (only.length && !only.includes(f.id)) continue;
  const file = path.join(root, 'src', 'cases', `${f.id}.mjs`);
  if (!fs.existsSync(file)) { if (only.length) problems.push(`${f.id}: no source file`); continue; }
  const c = (await import(pathToFileURL(file).href)).default;
  const [lo, hi] = WIDTHS[f.device];
  if (c.viewport.width < lo || c.viewport.width > hi) problems.push(`${f.id}: width ${c.viewport.width} is not a ${f.device} width`);
  const dir = path.join(root, 'cases', f.id); fs.mkdirSync(dir, { recursive: true });
  for (const side of ['bug', 'fixed']) {
    const html = c.html.replace(/⟦([\s\S]*?)¦([\s\S]*?)⟧/g, (_, b, x) => (side === 'bug' ? b : x)).trim() + '\n';
    const lines = html.split('\n').length;
    if (!html.startsWith('<!DOCTYPE html>')) problems.push(`${f.id}/${side}: no doctype`);
    if (!/\sdata-fault[\s>=]/.test(html)) problems.push(`${f.id}/${side}: no data-fault`);
    if (lines >= 150) problems.push(`${f.id}/${side}: ${lines} lines`);
    if (/[⟦⟧¦]/.test(html)) problems.push(`${f.id}/${side}: unbalanced variant marks`);
    // No request may leave the page: the only absolute URL allowed is the SVG namespace, which is not fetched.
    const urls = html.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '').match(/\b(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}/gi);
    if (urls) problems.push(`${f.id}/${side}: outside address ${urls[0]}`);
    fs.writeFileSync(path.join(dir, `${side}.html`), html);
  }
  if (!c.html.includes('⟦')) problems.push(`${f.id}: bug and fixed pages are the same`);
  const kase = {
    id: f.id, group: f.group, measure: f.measure, title: c.title, viewport: c.viewport, theme: f.theme, state: c.state,
    probe: probeSource(c.probe), expect: { selectors: c.selectors || ['[data-fault]'], axeRules: c.axeRules || [], axeRulesOnFixed: c.axeRulesOnFixed || [] },
  };
  fs.writeFileSync(path.join(dir, 'case.json'), JSON.stringify(kase, null, 2) + '\n');
  built++;
}
console.log(`built ${built} case(s)`);
if (problems.length) { console.error(problems.map((p) => '  ' + p).join('\n')); process.exit(1); }
