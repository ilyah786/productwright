// Repeatable rendering: make two runs of the same commit draw the same screen, so that compare mode shows only what a change did.
// Four measures, each switched on by itself:
//   time     the clock stands still: Date.now() and new Date() give one fixed moment, in the page and in its workers
//   seed     Math.random, crypto.getRandomValues and crypto.randomUUID give the same sequence every time, in the page and in its workers
//   offline  every request to another machine is refused at once, the same way every time (the sandbox refuses them too, but slowly and unevenly)
//   stored data is fixed already: every capture starts in a fresh browser context with no cookies, storage or database
// performance.now() and timers are left alone, so waits and animations still run.
import type { BrowserContext, Page } from 'playwright';

export type Repeat = { time?: number; seed?: number; offline?: boolean };
export const MARK = '__repeat';

// Runs first in every page and worker. Safe to run twice.
export function repeatScript(r: Repeat): string {
  return String.raw`(function __repeat() {
  const g = globalThis; if (g.__repeatInstalled) return; g.__repeatInstalled = true;
  const SELF = '(' + __repeat.toString() + ')();';
  const SEED = ${r.seed === undefined ? 'null' : Number(r.seed)}, TIME = ${r.time === undefined ? 'null' : Number(r.time)};
  if (SEED !== null) {
    let a = SEED >>> 0;
    const next = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Math.random = next;
    const fill = (arr) => { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); for (let i = 0; i < b.length; i++) b[i] = Math.floor(next() * 256); return arr; };
    const uuid = () => { const b = fill(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); };
    if (typeof Crypto !== 'undefined') {
      try { Object.defineProperty(Crypto.prototype, 'getRandomValues', { value: function (arr) { return fill(arr); }, configurable: true, writable: true }); } catch (e) {}
      try { Object.defineProperty(Crypto.prototype, 'randomUUID', { value: function () { return uuid(); }, configurable: true, writable: true }); } catch (e) {}
    }
  }
  if (TIME !== null) {
    const Real = Date;
    function Fixed(...args) { if (!new.target) return new Real(TIME).toString(); return Reflect.construct(Real, args.length ? args : [TIME], new.target); }
    Object.setPrototypeOf(Fixed, Real); Fixed.prototype = Real.prototype; Fixed.now = () => TIME;
    g.Date = Fixed;
  }
  // A worker has its own Math, crypto and Date. A worker loaded from an address gets a mark on it, and the runner puts this same script in front of the answer.
  // A worker made from a blob or a data address never reaches the runner: its text is read here and started again with this script in front.
  // Workers start other workers, so this runs in workers too.
  if ((SEED !== null || TIME !== null) && g.Worker) {
    const RealWorker = g.Worker;
    g.Worker = class extends RealWorker { constructor(url, options) {
      let u = String(url);
      try {
        const abs = new URL(u, location.href);
        if (abs.protocol === 'http:' || abs.protocol === 'https:') { const [head, hash] = abs.href.split('#'); u = head + (head.includes('?') ? '&' : '?') + '${MARK}=1' + (hash ? '#' + hash : ''); }
        else if (abs.protocol === 'blob:' || abs.protocol === 'data:') { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); if (x.status === 200 || x.status === 0) u = URL.createObjectURL(new Blob([SELF + '\n' + x.responseText], { type: 'text/javascript' })) + '#${MARK}'; }
      } catch (e) {}
      super(u, options);
    } };
  }
})();`;
}

const local = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');

// Installs the measures on a context. Returns a counter the runner can report: how many outside requests were refused, how many workers were prepared.
export async function installRepeat(context: BrowserContext, r: Repeat, targetUrls: string[] = []): Promise<{ refused: string[]; workers: string[]; lateWorkers: string[]; asking: Promise<unknown>[] }> {
  const seen = { refused: [] as string[], workers: [] as string[], lateWorkers: [] as string[], asking: [] as Promise<unknown>[] };
  const script = repeatScript(r); const inWorkers = r.seed !== undefined || r.time !== undefined;
  if (inWorkers) {
    await context.addInitScript(script);
    const strip = (u: string) => u.replace(new RegExp(`[?&]${MARK}=1`), '');
    await context.route((u) => u.searchParams.has(MARK), async (route) => {
      const url = strip(route.request().url());
      try {
        const resp = await route.fetch({ url }); const body = await resp.text();
        seen.workers.push(url.slice(0, 200));
        await route.fulfill({ response: resp, body: script + '\n' + body });
      } catch { await route.abort(); }
    });
    // A worker whose address carries the mark has the script as its first lines. Any other worker is asked whether the script ran before its own
    // first line. One that says no gets it late and is recorded, so the run can say it was not repeatable.
    // An unmarked worker that is gone before it can answer is recorded too: nothing shows it was seeded.
    const late = (page: Page) => page.on('worker', (w) => {
      const url = w.url().slice(0, 200); if (url.includes(MARK)) return;
      const ask = w.evaluate('!!globalThis.__repeatInstalled').then((ok) => { if (!ok) { seen.lateWorkers.push(url); return w.evaluate(script).then(() => {}); } }, () => { seen.lateWorkers.push(`${url} (ended before it could be asked)`); });
      seen.asking.push(ask.catch(() => {}));
    });
    context.on('page', late); context.pages().forEach(late);
  }
  if (r.offline) {
    // The app's own machine is never refused, even when it is not this machine.
    const own = new Set<string>(); for (const t of targetUrls) { try { own.add(new URL(t).hostname); } catch { /* not an address */ } }
    const outside = (u: URL) => !local(u.hostname) && !own.has(u.hostname);
    try { await (context as any).routeWebSocket((u: URL) => outside(u), (ws: any) => { if (seen.refused.length < 50) seen.refused.push(String(ws.url()).slice(0, 200)); ws.close({ code: 1008, reason: 'blocked' }); }); } catch { /* older Playwright: sockets are left to the sandbox */ }
    await context.route((u) => (u.protocol === 'http:' || u.protocol === 'https:') && outside(u), (route) => { if (seen.refused.length < 50) seen.refused.push(route.request().url().slice(0, 200)); return route.abort('blockedbyclient'); });
  }
  return seen;
}
