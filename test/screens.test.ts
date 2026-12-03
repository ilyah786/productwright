import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildScreenMap, selectScreens, idOf, urlFor } from '../src/screens.ts';

const app = path.resolve(import.meta.dirname, 'fixtures/app');
const declared = path.resolve(import.meta.dirname, 'fixtures/declared');

test('screen ids come from the route, not the file', () => {
  assert.equal(idOf('/'), 'home');
  assert.equal(idOf('/orders/:id/refund'), 'orders.id.refund');
});
test('file routes: every screen is found once, layouts are not screens', () => {
  const map = buildScreenMap(app);
  assert.equal(map.framework, 'file-routes');
  assert.deepEqual(map.screens.map((s) => s.route), ['/', '/orders', '/orders/:id', '/settings']);
  assert.deepEqual(map.screens.map((s) => s.id), ['home', 'orders', 'orders.id', 'settings']);
});
test('a change deep in the imports selects only the screens that reach it', () => {
  const map = buildScreenMap(app);
  assert.deepEqual(selectScreens(map, ['src/parts/money.ts']).screens.sort(), ['orders', 'orders.id']);
  assert.deepEqual(selectScreens(map, ['src/parts/Hero.tsx']).screens, ['home']);
  assert.deepEqual(selectScreens(map, ['src/parts/SettingsPanel.tsx']).screens, ['settings'], 'a lazy import is followed');
  assert.deepEqual(selectScreens(map, ['src/parts/orders.css']).screens, ['orders'], 'a stylesheet imported by one screen selects that screen');
});
test('a changed UI file that no screen imports selects every screen and says why; files that cannot change a screen select nothing', () => {
  const map = buildScreenMap(app);
  const orphan = selectScreens(map, ['src/parts/unused.ts']);
  assert.equal(orphan.all, true); assert.equal(orphan.screens.length, 4); assert.deepEqual(orphan.unmatched, ['src/parts/unused.ts']); assert.match(orphan.reason, /every screen/);
  assert.equal(selectScreens(map, ['src/locales/en.json']).all, true, 'a translation file selects every screen');
  assert.equal(selectScreens(map, ['src/main.tsx']).all, true, 'the app entry selects every screen');
  const none = selectScreens(map, ['README.md', 'src/parts/money.test.ts', '.eslintrc.json', 'vitest.config.ts']);
  assert.deepEqual(none.screens, []); assert.equal(none.ignored.length, 4);
  for (const f of ['yarn.lock', '.env.local', 'postcss.config.mjs', 'src/theme.config.ts', 'src/queries/orders.graphql']) assert.equal(selectScreens(map, [f]).all, true, `${f} can change any screen`);
  assert.deepEqual(selectScreens(map, ['../server/api.ts']).screens, [], 'a file outside the app, in a package the app does not depend on, is left out');
  assert.equal(selectScreens(map, ['README.md', 'src/parts/Hero.tsx']).screens.join(), 'home', 'an ignored file does not widen the selection');
  const all = selectScreens(map, ['package.json']); assert.equal(all.all, true); assert.equal(all.screens.length, 4);
  assert.equal(selectScreens(map, ['src/routes/__root.tsx']).screens.length, 4, 'the root layout reaches every screen');
});
test('declared routes: nested routes, guarded elements over several lines, redirects', () => {
  const map = buildScreenMap(declared);
  assert.equal(map.framework, 'declared-routes');
  assert.deepEqual(map.screens.map((s) => s.route), ['/', '/desk', '/desk/crates', '/desk/crates/:id', '/desk/crates/:id/notes', '/enter']);
  const crates = map.screens.find((s) => s.route === '/desk/crates')!;
  assert.equal(crates.files[0], 'src/pages/Crates.tsx', 'the page inside the guard is the entry, not the guard');
  assert.deepEqual(selectScreens(map, ['src/pages/Enter.tsx']).screens, ['enter']);
  assert.ok(selectScreens(map, ['src/pages/Summary.tsx']).screens.includes('home'), 'a redirect is the screen it leads to');
});
test('a route with parameters has no address until the map gives one', () => {
  const map = buildScreenMap(app);
  assert.equal(urlFor(map.screens.find((s) => s.id === 'orders'), 'http://127.0.0.1:1/'), 'http://127.0.0.1:1/orders');
  assert.equal(urlFor(map.screens.find((s) => s.id === 'orders.id'), 'http://127.0.0.1:1'), null);
});
