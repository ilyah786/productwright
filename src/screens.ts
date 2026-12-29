// Scope: which screens does a change touch?
// 1. buildScreenMap: find the screens of a routed web app from its files. Each gets a stable id made from its route.
// 2. selectScreens: follow imports from each screen's entry files; a screen is touched when a changed file is among them.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Screen, ScreenMap } from './types.ts';
import { SCREEN_MAP_SCHEMA } from './constants.ts';

const CODE = ['.tsx', '.ts', '.jsx', '.js', '.mjs', '.cjs'];
const RESOLVE = [...CODE, '.css', '.scss', '.json', '.svg'];
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'out', 'coverage', '.turbo', '.vercel']);

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), out); }
    else out.push(path.join(dir, e.name));
  }
  return out;
}
const rel = (root: string, f: string) => path.relative(root, f).split(path.sep).join('/');
const read = (f: string) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const isTest = (f: string) => /(\.|\/)(test|spec|stories)\.[a-z]+$|\/__tests__\/|\/__mocks__\//.test(f);

// A stable id from a route: "/" -> "home", "/orders/:id/refund" -> "orders.id.refund". It does not change when files move.
export function idOf(route: string): string {
  const parts = route.split('/').filter(Boolean).map((p) => p.replace(/[:$*]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'any');
  return parts.length ? parts.join('.') : 'home';
}

// ---------- finding the screens ----------
function nextApp(root: string, appDir: string): Screen[] {
  const out: Screen[] = [];
  for (const f of walk(appDir)) {
    if (!/\/page\.(tsx|jsx|ts|js|mdx)$/.test(f)) continue;
    const segs = rel(appDir, path.dirname(f)).split('/').filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith('@'));
    const route = '/' + segs.map((s) => s.replace(/^\[\[?\.\.\.(.+?)\]?\]$/, '*$1').replace(/^\[(.+)\]$/, ':$1')).join('/');
    const files = [rel(root, f)];
    for (let d = path.dirname(f); d.startsWith(appDir); d = path.dirname(d)) for (const n of ['layout', 'template', 'loading', 'error']) for (const x of CODE) if (fs.existsSync(path.join(d, n + x))) files.push(rel(root, path.join(d, n + x)));
    out.push({ id: idOf(route), route, files });
  }
  return out;
}
function nextPages(root: string, pagesDir: string): Screen[] {
  const out: Screen[] = [];
  for (const f of walk(pagesDir)) {
    const r = rel(pagesDir, f); if (!CODE.includes(path.extname(f)) || /^(api\/|_app|_document|_error)/.test(r) || isTest(r)) continue;
    const route = '/' + r.replace(/\.[a-z]+$/, '').replace(/(^|\/)index$/, '').replace(/\[\.\.\.(.+?)\]/g, '*$1').replace(/\[(.+?)\]/g, ':$1');
    const files = [rel(root, f)]; for (const x of CODE) if (fs.existsSync(path.join(pagesDir, '_app' + x))) files.push(rel(root, path.join(pagesDir, '_app' + x)));
    out.push({ id: idOf(route), route: route.replace(/\/$/, '') || '/', files });
  }
  return out;
}
// File routes in the TanStack Router style: src/routes, flat ("orders.$id.tsx") or in folders; "_name" segments are layouts without a path.
function fileRoutes(root: string, routesDir: string): Screen[] {
  const all = walk(routesDir).filter((f) => CODE.includes(path.extname(f)) && !isTest(f) && !/\/-/.test(rel(routesDir, f)));
  const info = all.map((f) => {
    const raw = rel(routesDir, f).replace(/\.[a-z]+$/, '').replace(/\[\.\]/g, '\u0000').split(/[./]/).map((s) => s.replaceAll('\u0000', '.'));
    return { f, raw };
  });
  const out: Screen[] = [];
  for (const { f, raw } of info) {
    const last = raw[raw.length - 1];
    if (last === '__root' || last === 'route' && raw.length === 1) continue;
    const isLayout = last === 'route' || (raw.length && raw[raw.length - 1].startsWith('_') && last !== 'index') || info.some((o) => o !== undefined && o.f !== f && o.raw.length > raw.length && raw.every((s, i) => o.raw[i] === s));
    const segs = raw.filter((s) => s !== 'index' && s !== 'route' && !s.startsWith('_') ).map((s) => s.replace(/_$/, '').replace(/^\$$/, '*').replace(/\{-?\$(\w+)\}/g, ':$1').replace(/^\$(.+)$/, ':$1'));
    const route = '/' + segs.join('/');
    if (isLayout && last !== 'index') continue;                       // a layout is not a screen by itself; it is added to its children below
    const files = [rel(root, f)];
    for (const o of info) if (o.f !== f && o.raw.length <= raw.length && (o.raw[o.raw.length - 1] === '__root' || o.raw.filter((s) => s !== 'route').every((s, i) => raw[i] === s))) files.push(rel(root, o.f));
    out.push({ id: idOf(route), route, files });
  }
  return out;
}
// Routes declared in code, React Router style: <Route path="..." element={<X />}> or { path: '...', element: <X /> }.
function declaredRoutes(root: string, srcDir: string): Screen[] {
  const out: Screen[] = [];
  for (const f of walk(srcDir)) {
    if (!CODE.includes(path.extname(f)) || isTest(f)) continue;
    const src = read(f); if (!/<Route[\s>]|createBrowserRouter|createHashRouter|RouteObject|useRoutes\(/.test(src)) continue;
    const imports = importsOf(src); const lazy: Record<string, string> = {};
    for (const m of src.matchAll(/(?:const|let|var)\s+([A-Z]\w*)\s*=\s*(?:React\.)?lazy\(\s*\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"]\s*\)/g)) lazy[m[1]] = m[2];
    const fileOfComp = (name: string | undefined) => { if (!name) return null; const spec = lazy[name] || imports.named[name]; return spec ? resolveImport(root, f, spec) : null; };
    // JSX form, with nesting. The opening tag is read with brace depth, because element={...} holds tags of its own.
    const stack: { path: string; files: string[] }[] = []; const redirects: { from: string; to: string }[] = [];
    for (const m of src.matchAll(/<Route(?=[\s/>])|<\/Route>/g)) {
      if (m[0] === '</Route>') { stack.pop(); continue; }
      let i = m.index! + 6, depth = 0, quote = '', top = '';
      for (; i < src.length; i++) {
        const ch = src[i];
        if (quote) { if (ch === quote) quote = ''; if (depth === 0) top += ch; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { quote = ch; if (depth === 0) top += ch; continue; }
        if (ch === '{') { depth++; continue; }
        if (ch === '}') { depth--; if (depth === 0) top += '{}'; continue; }
        if (depth === 0) { if (ch === '>') break; top += ch; }
      }
      const attrs = src.slice(m.index! + 6, i); const selfClosing = /\/\s*$/.test(top);
      const p = /\bpath=["']([^"']*)["']/.exec(top)?.[1] ?? /\bpath=\{\s*["'`]([^"'`]*)["'`]\s*\}/.exec(attrs)?.[1]; const index = /(^|\s)index(\s|=|\/|$)/.test(top);
      const comps = [...attrs.matchAll(/<\s*([A-Z][\w]*)|\bComponent=\{\s*([A-Z]\w*)/g)].map((x) => x[1] || x[2]);
      const parent = stack.map((s) => s.path).filter(Boolean).join('/');
      const full = '/' + [parent, p || ''].join('/').split('/').filter(Boolean).join('/');
      const files = comps.map(fileOfComp).filter(Boolean).map((x) => rel(root, x as string)).reverse();   // innermost component first
      const to = comps[0] === 'Navigate' ? /\bto=["']([^"']+)["']/.exec(attrs)?.[1] : undefined;
      if (to && p !== undefined && p !== '*') redirects.push({ from: full, to: to.startsWith('/') ? to : '/' + [parent, to].join('/').split('/').filter(Boolean).join('/') });
      else if ((p !== undefined || index) && files.length && p !== '*') out.push({ id: idOf(full), route: full, files: [...new Set([...files, ...stack.flatMap((s) => s.files)])], declaredIn: [rel(root, f)] });
      if (!selfClosing) stack.push({ path: p || '', files });
    }
    // a route that only redirects is the screen it redirects to, under its own route
    for (const r of redirects) { const t = out.find((s) => s.route === r.to.split('?')[0]); if (t && !out.some((s) => s.route === r.from)) out.push({ id: idOf(r.from), route: r.from, files: t.files, declaredIn: t.declaredIn }); }
    // object form, nesting by "children:" brace depth
    if (/createBrowserRouter|createHashRouter|RouteObject|useRoutes\(/.test(src)) {
      const frames: { depth: number; path: string }[] = []; let depth = 0;
      const re = /[{}]|\bpath:\s*["'`]([^"'`]*)["'`]|\b(?:element:\s*<|Component:\s*)([A-Z]\w*)|\blazy:\s*\(\)\s*=>\s*import\(\s*["'`]([^"'`]+)["'`]/g; let cur: { depth: number; path?: string; comp?: string; lazy?: string } | null = null;
      const flush = () => { if (cur && cur.path !== undefined && (cur.comp || cur.lazy)) { const parent = frames.filter((x) => x.depth < cur!.depth).map((x) => x.path).filter(Boolean).join('/'); const full = '/' + [parent, cur.path].join('/').split('/').filter(Boolean).join('/');
        const file = cur.lazy ? resolveImport(root, f, cur.lazy) : fileOfComp(cur.comp); if (file && cur.path !== '*') out.push({ id: idOf(full), route: full, files: [rel(root, file)], declaredIn: [rel(root, f)] }); } };
      for (const m of src.matchAll(re)) {
        if (m[0] === '{') { depth++; continue; }
        if (m[0] === '}') { if (cur && cur.depth === depth) { flush(); cur = null; } while (frames.length && frames[frames.length - 1].depth >= depth) frames.pop(); depth--; continue; }
        if (m[1] !== undefined) { if (cur && cur.depth === depth) flush(); else if (cur && cur.path !== undefined) { frames.push({ depth: cur.depth, path: cur.path }); flush(); } cur = { depth, path: m[1] }; }
        else if (cur && cur.depth === depth) { if (m[2]) cur.comp = m[2]; if (m[3]) cur.lazy = m[3]; }
      }
    }
  }
  // one screen per route: a parent route and its index child are the same address, so their files are joined (the index page first)
  const byRoute = new Map<string, Screen>();
  for (const s of out) { const have = byRoute.get(s.route); if (have) { have.files = [...new Set([...s.files, ...have.files])]; have.declaredIn = [...new Set([...(have.declaredIn || []), ...(s.declaredIn || [])])]; } else byRoute.set(s.route, s); }
  return [...byRoute.values()];
}

export function buildScreenMap(root: string): ScreenMap {
  let screens: Screen[] = []; let framework = 'unknown';
  const first = (...c: string[]) => c.map((x) => path.join(root, x)).find((x) => fs.existsSync(x));
  const app = first('src/app', 'app'); const pages = first('src/pages', 'pages'); const routes = first('src/routes', 'app/routes');
  const hasNext = fs.existsSync(path.join(root, 'next.config.js')) || fs.existsSync(path.join(root, 'next.config.mjs')) || fs.existsSync(path.join(root, 'next.config.ts')) || /"next"\s*:/.test(read(path.join(root, 'package.json')));
  if (hasNext && app && walk(app).some((f) => /\/page\.(tsx|jsx|ts|js|mdx)$/.test(f))) { screens = nextApp(root, app); framework = 'next-app-router'; }
  if (hasNext && pages && !screens.length) { screens = nextPages(root, pages); framework = 'next-pages-router'; }
  if (!screens.length && routes) { screens = fileRoutes(root, routes); framework = 'file-routes'; }
  if (!screens.length) { screens = declaredRoutes(root, first('src') || root); framework = 'declared-routes'; }
  // two files for one route (rare): keep ids unique
  screens.sort((a, b) => a.route.localeCompare(b.route) || a.files.join().localeCompare(b.files.join()));   // sorted first, so the ~2 suffix does not depend on the order files were found in
  const count: Record<string, number> = {};
  for (const s of screens) { count[s.id] = (count[s.id] || 0) + 1; if (count[s.id] > 1) s.id = `${s.id}~${count[s.id]}`; }
  // Files that reach every screen without being imported by one: global styles and build configuration.
  const shared = ['tailwind.config.js', 'tailwind.config.ts', 'tailwind.config.cjs', 'postcss.config.js', 'postcss.config.cjs', 'index.html', 'vite.config.ts', 'vite.config.js', 'next.config.js', 'next.config.mjs', 'next.config.ts', 'package.json']
    .filter((f) => fs.existsSync(path.join(root, f)));
  return { schema: SCREEN_MAP_SCHEMA, root, framework, screens, shared };
}

// ---------- following imports ----------
function importsOf(src: string): { specs: string[]; named: Record<string, string> } {
  const specs: string[] = []; const named: Record<string, string> = {};
  for (const m of src.matchAll(/\bimport\s+(?:type\s+)?([^'"`;]*?)\s*from\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)|\brequire\(\s*['"]([^'"]+)['"]\s*\)|\bexport\s+[^'"`;]*?\s+from\s*['"]([^'"]+)['"]|@import\s+(?:url\()?['"]([^'"]+)['"]/g)) {
    const spec = m[2] || m[3] || m[4] || m[5] || m[6] || m[7]; if (!spec) continue; specs.push(spec);
    if (m[1]) for (const n of m[1].replace(/[{}]/g, ',').split(',').map((s) => s.trim().split(/\s+as\s+/).pop()!.trim()).filter(Boolean)) named[n] = spec;
  }
  return { specs, named };
}
const aliasCache: Record<string, [string, string][]> = {};
function aliases(root: string): [string, string][] {
  if (aliasCache[root]) return aliasCache[root];
  const out: [string, string][] = [];
  for (const name of ['tsconfig.json', 'tsconfig.app.json', 'jsconfig.json']) {
    const text = read(path.join(root, name)); if (!text) continue;
    try {
      // comments and trailing commas are allowed in these files; strings (which may hold "/*") are kept whole
      const clean = text.replace(/"(?:[^"\\]|\\.)*"|\/\*[\s\S]*?\*\/|\/\/.*$/gm, (m) => (m[0] === '"' ? m : '')).replace(/,(\s*[}\]])/g, '$1');
      const j = JSON.parse(clean);
      const base = j.compilerOptions?.baseUrl || '.';
      for (const [k, v] of Object.entries<any>(j.compilerOptions?.paths || {})) if (Array.isArray(v) && v[0]) out.push([k.replace(/\*$/, ''), path.join(base, String(v[0]).replace(/\*$/, ''))]);
    } catch {}
  }
  try {                                                                 // package.json "imports": { "#/*": "./src/*" }
    for (const [k, v] of Object.entries<any>(JSON.parse(read(path.join(root, 'package.json')) || '{}').imports || {})) { const t = typeof v === 'string' ? v : v?.default; if (typeof t === 'string' && !out.some(([a]) => a === k.replace(/\*$/, ''))) out.push([k.replace(/\*$/, ''), t.replace(/\*$/, '')]); }
  } catch {}
  if (!out.some(([k]) => k === '@/')) out.push(['@/', fs.existsSync(path.join(root, 'src')) ? 'src/' : './']);
  if (!out.some(([k]) => k === '~/')) out.push(['~/', fs.existsSync(path.join(root, 'src')) ? 'src/' : './']);
  return (aliasCache[root] = out);
}
function resolveImport(root: string, from: string, spec: string): string | null {
  let base: string | null = null;
  if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else if (spec.startsWith('/')) base = path.join(root, spec);
  else for (const [k, v] of aliases(root)) if (spec.startsWith(k)) { base = path.join(root, v, spec.slice(k.length)); break; }
  if (!base) return null;                                              // a package: not followed
  base = base.replace(/\?.*$/, '');
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  const noJs = base.replace(/\.(js|mjs)$/, '');
  for (const b of [base, noJs]) for (const x of RESOLVE) { if (fs.existsSync(b + x)) return b + x; }
  for (const x of CODE) if (fs.existsSync(path.join(base, 'index' + x))) return path.join(base, 'index' + x);
  return null;
}
function closure(root: string, entries: string[], memo: Map<string, string[]>): Set<string> {
  const seen = new Set<string>(); const todo = entries.map((e) => path.join(root, e));
  while (todo.length) {
    const f = todo.pop()!; if (seen.has(f)) continue; seen.add(f);
    let next = memo.get(f);
    if (!next) { next = []; if (/\.(tsx?|jsx?|mjs|cjs|css|scss)$/.test(f)) for (const s of importsOf(read(f)).specs) { const r = resolveImport(root, f, s); if (r) next.push(r); } memo.set(f, next); }
    for (const n of next) if (!seen.has(n)) todo.push(n);
  }
  return seen;
}

export type Selection = { screens: string[]; reason: string; byScreen: Record<string, string[]>; unmatched: string[]; ignored: string[]; all: boolean };
// Files that can change what a screen looks like. A changed file of this kind that no screen imports selects every screen: the map cannot say where it shows.
// Lock files and environment files are in: a dependency bump or a changed setting can change any screen.
const UI_FILE = /\.(tsx?|[mc]ts|jsx?|mjs|cjs|vue|svelte|astro|mdx|css|pcss|scss|sass|less|styl|html?|ejs|hbs|pug|svg|png|jpe?g|gif|bmp|webp|avif|ico|mp4|webm|woff2?|ttf|otf|eot|json|ya?ml|toml|po|ftl|properties|graphql|gql|csv|webmanifest|lock)$|(^|\/)(\.env[^/]*|\.browserslistrc|pnpm-lock\.yaml)$/i;
const NOT_UI = /(^|\/)(\.eslint[^/]*|\.prettier[^/]*|\.stylelint[^/]*|\.github\/.*|\.vscode\/.*|\.husky\/.*|docs?\/.*|e2e\/.*|cypress\/.*|playwright[^/]*\/.*|renovate\.json|(vitest|jest|playwright|eslint|prettier|stylelint|cypress)\.config\.[cm]?[jt]s)$/i;
const nearestPackage = (file: string): { dir: string; name: string } | null => {
  for (let d = path.dirname(file); d !== path.dirname(d); d = path.dirname(d)) { const p = path.join(d, 'package.json'); if (fs.existsSync(p)) { try { return { dir: d, name: JSON.parse(read(p)).name || '' }; } catch { return null; } } }
  return null;
};
// changed: paths relative to the map's root ("../" for files of the same repository outside it).
// Selects every screen when: a shared file changed; a UI file inside the app changed that no screen imports; a UI file changed in a package the app depends on.
// Files that cannot change a screen (tests, lock files, docs, tool configuration, anything that is not a UI file) are listed under "ignored".
export function selectScreens(map: ScreenMap, changed: string[], root: string = map.root): Selection {
  const files = changed.map((f) => f.replace(/^\.\//, ''));
  const memo = new Map<string, string[]>(); const byScreen: Record<string, string[]> = {}; const matched = new Set<string>();
  const closures = map.screens.map((s) => { const set = closure(root, s.files, memo); for (const d of s.declaredIn || []) set.add(path.join(root, d)); return { s, set }; });
  for (const { s, set } of closures) for (const f of files) if (set.has(path.join(root, f))) { (byScreen[s.id] ||= []).push(f); matched.add(f); }
  const rest = files.filter((f) => !matched.has(f));
  let deps: Record<string, string> = {};
  try { const pj = JSON.parse(read(path.join(root, 'package.json')) || '{}'); deps = { ...pj.dependencies, ...pj.devDependencies, ...pj.peerDependencies }; } catch {}
  const unmatched: string[] = []; const ignored: string[] = [];
  for (const f of rest) {
    if (map.shared.includes(f)) { unmatched.push(f); continue; }
    if (isTest(f) || NOT_UI.test(f) || !UI_FILE.test(f)) { ignored.push(f); continue; }
    if (f.startsWith('../')) { const pk = nearestPackage(path.join(root, f)); if (pk && pk.name && pk.name in deps) unmatched.push(f); else ignored.push(f); continue; }
    unmatched.push(f);
  }
  if (unmatched.length) return { screens: map.screens.map((s) => s.id), reason: `every screen, because ${unmatched.length} changed file(s) can reach any screen and no screen imports them by name: ${unmatched.slice(0, 3).join(', ')}${unmatched.length > 3 ? ', ...' : ''}`, byScreen, unmatched, ignored, all: true };
  const ids = Object.keys(byScreen);
  return { screens: ids, reason: ids.length ? `${matched.size} changed file(s) are imported by ${ids.length} screen(s)` : 'no changed file can change a screen', byScreen, unmatched, ignored, all: false };
}

export function changedFiles(root: string, base: string, head?: string): string[] {
  const top = execFileSync('git', ['-C', root, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  let out = execFileSync('git', ['-C', root, 'diff', '--name-only', head ? `${base}...${head}` : base], { encoding: 'utf8' });
  if (!head) out += execFileSync('git', ['-C', top, 'ls-files', '--others', '--exclude-standard', '--full-name'], { encoding: 'utf8' });   // against the working tree: new files that git does not track yet count too
  const prefix = path.relative(top, path.resolve(root)).split(path.sep).join('/');
  // files outside the app folder keep a "../" path, so a change in a shared package of the same repository is not lost
  return out.split('\n').filter(Boolean).map((f) => (!prefix ? f : f.startsWith(prefix + '/') ? f.slice(prefix.length + 1) : path.relative(prefix, f).split(path.sep).join('/')));
}

// The URL to open for a screen: its own "url" if the map has one, else the route when it has no parameters.
export function urlFor(screen: Screen | undefined, baseUrl: string): string | null {
  if (!screen) return null;
  if (screen.url) return /^https?:/.test(screen.url) ? screen.url : baseUrl.replace(/\/$/, '') + screen.url;
  if (/[:*]/.test(screen.route)) return null;
  return baseUrl.replace(/\/$/, '') + screen.route;
}
