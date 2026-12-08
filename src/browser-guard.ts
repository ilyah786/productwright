// A machine can require that every browser job runs under its own queue, so that nobody has to remember it.
// The rule is a local file beside the tool, never committed: .productwright-local.json
//   { "browserGuard": { "env": "<variable the queue sets>", "contains": "<value it must contain>", "hint": "<how to start the job under the queue>" } }
// With the file in place, a browser is not started (by the tool or by its browser tests) unless the variable is set as stated.
// Without the file nothing is checked.
import fs from 'node:fs';
import path from 'node:path';

const LOCAL = path.resolve(import.meta.dirname, '..', '.productwright-local.json');
type Guard = { env: string; contains?: string; hint?: string };

// Returns the reason a browser may not start here, or null.
export function browserRefusal(file = LOCAL, env: Record<string, string | undefined> = process.env): string | null {
  if (!fs.existsSync(file)) return null;
  let g: Guard | undefined; try { g = JSON.parse(fs.readFileSync(file, 'utf8')).browserGuard; } catch (e) { return `${file} cannot be read (${String((e as Error).message).slice(0, 80)}), so the browser rule of this machine is not known: no browser is started`; }
  if (!g) return null;
  if (typeof g.env !== 'string' || !g.env) return `${file}: browserGuard needs "env", the variable the machine's queue sets: no browser is started`;
  const v = env[g.env] || '';
  if (v && (!g.contains || v.split(',').includes(g.contains))) return null;
  return `this machine starts browsers only under its queue (${g.env}${g.contains ? ` must contain "${g.contains}"` : ' must be set'}; it is ${v ? `"${v}"` : 'not set'}). ${g.hint || ''}`.trim();
}
export function assertBrowserAllowed(): void { const why = browserRefusal(); if (why) throw new Error(`no browser started: ${why}`); }
