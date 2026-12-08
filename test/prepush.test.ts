// The pre-push check (scripts/prepush-check.sh): a push is refused when a tracked file holds a local path or a private word,
// and when the check has no private words to look for. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SCRIPT = path.resolve(import.meta.dirname, '..', 'scripts', 'prepush-check.sh');
const INSTALL = path.resolve(import.meta.dirname, '..', 'scripts', 'install-hooks.sh');
const git = (cwd: string, ...a: string[]) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, a.join(' ') + r.stderr); return r.stdout.trim(); };
// A home folder path, put together so that this file does not hold one.
const HOMEPATH = ['', 'Users', 'someone', 'work', 'x.txt'].join('/'), TMPPATH = ['', 'private', 'tmp', 'run-1'].join('/'), WORD = 'Zanzibar' + 'Works';
function repo(files: Record<string, string>, words: string | null = WORD + '\n') {
  const d = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'prepush-')); git(d, 'init', '-q');
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'one');
  if (words !== null) fs.writeFileSync(path.join(d, '.git', 'private-words'), words);
  return d;
}
const check = (d: string, input = '') => { const r = spawnSync('/bin/sh', [SCRIPT], { cwd: d, encoding: 'utf8', input }); return { code: r.status, out: r.stdout + r.stderr }; };
const asHook = (d: string, sha = git(d, 'rev-parse', 'HEAD')) => check(d, `refs/heads/main ${sha} refs/heads/main ${'0'.repeat(40)}\n`);

test('a clean tree is let through, by hand and as a hook', () => {
  const d = repo({ 'a.md': 'nothing private here\n', 'src/b.ts': 'export const home = "~/work";\n' });
  assert.equal(check(d).code, 0, check(d).out); assert.equal(asHook(d).code, 0); assert.match(asHook(d).out, /no local path and no private word in 1 commit/);
});

test('a local path in a tracked file refuses the push and names the file and line', () => {
  for (const p of [HOMEPATH, TMPPATH, ['', 'home', 'someone', 'x'].join('/'), ['', 'var', 'folders', 'ab', 'c'].join('/')]) {
    const d = repo({ 'docs/notes.md': 'first line\nsee ' + p + ' for the run\n' }); const r = asHook(d);
    assert.equal(r.code, 1, p + r.out); assert.match(r.out, /local path in a tracked file/); assert.match(r.out, /docs\/notes\.md:2:/); assert.match(r.out, /push refused/);
  }
});

test('a private word refuses the push in any case, in a file or in a file name, and its line is not printed', () => {
  const d = repo({ 'a.md': 'one\ntwo\nbuilt for ' + WORD.toUpperCase() + ' with a secret beside it\n' }); const r = asHook(d);
  assert.equal(r.code, 1, r.out); assert.match(r.out, /a\.md:3/); assert.doesNotMatch(r.out, /secret beside it/); assert.doesNotMatch(r.out, new RegExp(WORD, 'i'));
  const n = asHook(repo({ ['docs/' + WORD.toLowerCase() + '-plan.md']: 'plain\n' })); assert.equal(n.code, 1, n.out); assert.match(n.out, /file's name/);
});

test('no private words file, or an empty one, refuses: the check never passes with nothing to look for', () => {
  const none = repo({ 'a.md': 'clean\n' }, null); assert.equal(asHook(none).code, 1); assert.match(asHook(none).out, /no private words/);
  const empty = repo({ 'a.md': 'clean\n' }, ' \n\n'); assert.equal(asHook(empty).code, 1); assert.match(asHook(empty).out, /no private words/);
});

test('every commit that is pushed is checked, not only the checkout; a file that is not tracked is not', () => {
  const d = repo({ 'a.md': 'clean\n' }); const first = git(d, 'rev-parse', 'HEAD');
  fs.writeFileSync(path.join(d, 'b.md'), 'at ' + HOMEPATH + '\n'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'two'); const second = git(d, 'rev-parse', 'HEAD');
  git(d, 'checkout', '-q', first);
  assert.equal(asHook(d, second).code, 1, 'the pushed commit holds the path'); assert.equal(asHook(d, first).code, 0);
  fs.writeFileSync(path.join(d, 'scratch.txt'), HOMEPATH); assert.equal(asHook(d, first).code, 0, 'an untracked file is not pushed');
  // A word that one commit adds and the next removes still goes out with the push: both commits are checked, on a new branch and on an old one.
  const w = repo({ 'a.md': 'clean\n' }); const base = git(w, 'rev-parse', 'HEAD');
  fs.writeFileSync(path.join(w, 'b.md'), 'for ' + WORD + '\n'); git(w, 'add', '-A'); git(w, 'commit', '-q', '-m', 'adds');
  fs.writeFileSync(path.join(w, 'b.md'), 'for nobody\n'); git(w, 'add', '-A'); git(w, 'commit', '-q', '-m', 'removes'); const tip = git(w, 'rev-parse', 'HEAD');
  assert.equal(check(w).code, 0, 'the tip alone is clean');
  assert.equal(asHook(w, tip).code, 1, 'a new branch: every commit of it is read');
  assert.equal(check(w, `refs/heads/main ${tip} refs/heads/main ${base}\n`).code, 1, 'an old branch: every commit after the remote\'s is read');
  // A deleted ref (all zeros as the local sha) is nothing to check: HEAD is checked instead.
  assert.equal(check(d, `(delete) ${'0'.repeat(40)} refs/heads/x ${second}\n`).code, 0);
});

test('this repository holds no local path, and the installer writes a hook that runs the check', () => {
  const top = path.resolve(import.meta.dirname, '..'); const w = path.join(fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'words-')), 'w'); fs.writeFileSync(w, WORD + '\n');
  const r = spawnSync('/bin/sh', [SCRIPT], { cwd: top, encoding: 'utf8', input: '', env: { ...process.env, PRIVATE_WORDS_FILE: w } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const d = repo({ 'a.md': 'at ' + HOMEPATH + '\n', 'scripts/prepush-check.sh': fs.readFileSync(SCRIPT, 'utf8'), 'scripts/install-hooks.sh': fs.readFileSync(INSTALL, 'utf8') });
  const i = spawnSync('/bin/sh', ['scripts/install-hooks.sh'], { cwd: d, encoding: 'utf8' }); assert.equal(i.status, 0, i.stderr);
  const hook = path.join(d, '.git', 'hooks', 'pre-push'); assert.ok(fs.statSync(hook).mode & 0o100, 'the hook can be run');
  fs.chmodSync(path.join(d, 'scripts', 'prepush-check.sh'), 0o755);
  const h = spawnSync(hook, [], { cwd: d, encoding: 'utf8', input: `refs/heads/main ${git(d, 'rev-parse', 'HEAD')} refs/heads/main ${'0'.repeat(40)}\n` });
  assert.equal(h.status, 1, h.stdout + h.stderr); assert.match(h.stderr, /push refused/);
});
