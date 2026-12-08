// Shared pieces of the measurement harness: arguments, the case list, the local page server,
// module loading from the checker install folder, and the result-file shape.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// --key value and --flag; a key may also come from the environment as HARNESS_KEY.
export function parseArgs(argv, spec) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`unexpected argument ${a}`);
    const k = a.slice(2);
    if (!(k in spec)) throw new Error(`unknown option --${k}`);
    if (spec[k] === 'flag') out[k] = true;
    else { if (i + 1 >= argv.length) throw new Error(`--${k} needs a value`); out[k] = argv[++i]; }
  }
  for (const k of Object.keys(spec)) {
    if (out[k] !== undefined) continue;
    const env = process.env['HARNESS_' + k.replace(/-/g, '_').toUpperCase()];
    if (env !== undefined && env !== '') out[k] = spec[k] === 'flag' ? env === '1' : env;
  }
  return out;
}

export function need(opts, key) {
  if (opts[key] === undefined) throw new Error(`--${key} (or HARNESS_${key.replace(/-/g, '_').toUpperCase()}) is required`);
  return opts[key];
}

// The test set: cases/<id>/{bug.html,fixed.html,case.json} and faults.json. Read only.
export function loadCases(testset, only) {
  const dir = path.join(testset, 'cases');
  const ids = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'case.json'))).sort();
  const faults = new Map(JSON.parse(fs.readFileSync(path.join(testset, 'faults.json'), 'utf8')).map((f) => [f.id, f]));
  const cases = ids.filter((id) => !only || only.includes(id)).map((id) => {
    const c = JSON.parse(fs.readFileSync(path.join(dir, id, 'case.json'), 'utf8'));
    return { ...c, faultLine: faults.get(id) || null };
  });
  if (only) for (const id of only) if (!ids.includes(id)) throw new Error(`no such case: ${id}`);
  return cases;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.css': 'text/css', '.png': 'image/png' };

// Serves the test set folder on 127.0.0.1. GET only, files only, nothing outside the folder.
export async function startServer(root, port = 0) {
  root = fs.realpathSync(root);
  const server = http.createServer((req, res) => {
    let file;
    try { file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)); } catch { res.writeHead(400); res.end(); return; }
    // A browser asks for /favicon.ico by itself; the test set has none, and a 404 would put an error in every page's console.
    if (req.method === 'GET' && req.url === '/favicon.ico' && !fs.existsSync(path.join(root, 'favicon.ico'))) { res.writeHead(204); res.end(); return; }
    if (req.method !== 'GET' || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(Number(port), '127.0.0.1', resolve); });
  const got = server.address().port;
  if (got <= 5900) { server.close(); throw new Error(`page server got port ${got}; it must be above 5900`); }
  return { origin: `http://127.0.0.1:${got}`, port: got, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }) };
}

export async function freePort() {
  const s = http.createServer();
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}

// Finds a package in <dir>/node_modules and reads its package.json.
export function packageInfo(dir, name) {
  const root = path.join(dir, 'node_modules', name);
  const json = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  return { root, json, version: json.version, license: json.license };
}

function pickExport(e) {
  if (typeof e === 'string') return e;
  if (e && typeof e === 'object') for (const k of ['import', 'node', 'default', 'require']) if (k in e) { const r = pickExport(e[k]); if (r) return r; }
  return null;
}

// The file a package (or one of its subpaths) resolves to for an ES import, from <dir>/node_modules.
export function entryFile(dir, spec) {
  const parts = spec.split('/');
  const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  const sub = '.' + spec.slice(name.length);
  const { root, json } = packageInfo(dir, name);
  let rel = null;
  if (json.exports !== undefined) {
    const ex = json.exports;
    const table = typeof ex === 'string' || !Object.keys(ex).some((k) => k.startsWith('.')) ? { '.': ex } : ex;
    rel = pickExport(table[sub]);
    if (!rel) throw new Error(`${name} does not export ${sub}`);
  } else rel = sub === '.' ? json.module || json.main || 'index.js' : sub;
  return path.join(root, rel);
}

export async function importFrom(dir, spec) { return import(pathToFileURL(entryFile(dir, spec)).href); }
export function requireFrom(dir, spec) { return createRequire(path.join(dir, 'package.json'))(spec); }

export function resultPath(runDir, checker, caseId, side) { return path.join(runDir, checker, `${caseId}-${side}.json`); }

// One normalised result file. A page that crashed or timed out carries `error`; its findings list
// is empty because nothing was measured, and readers must look at `error` first.
export function writeResult(runDir, r) {
  for (const f of r.findings) for (const k of ['rule', 'severity', 'message', 'target']) f[k] = f[k] === undefined || f[k] === null ? '' : String(f[k]);
  const file = resultPath(runDir, r.checker, r.case, r.page);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(r, null, 1) + '\n');
  return file;
}

export function clip(s, n = 400) { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

export function withTimeout(promise, ms, what) {
  let t;
  const timer = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${what} took over ${Math.round(ms / 1000)} s`)), ms); });
  return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}

// Runs in the page: a CSS path for an element, used where a checker hands back an element and no selector.
export const SELECTOR_FN = `(el) => {
  if (!el || el.nodeType !== 1) return '';
  const parts = [];
  for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
    if (n.id) { parts.unshift('#' + CSS.escape(n.id)); break; }
    let i = 1; for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
    parts.unshift(n.tagName.toLowerCase() + ':nth-of-type(' + i + ')');
  }
  return parts.length ? parts.join(' > ') : 'html';
}`;
