export default {
  title: 'Four filter buttons keep their width on a 390 px phone and the search form beside them shrinks to a sliver; its Search button runs past the right edge and is cut off',
  viewport: { width: 390, height: 844 },
  state: 'A record-shop stock page at the top, with no filter chosen.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] button'],
  probe: async () => {
    const form = document.querySelector('[data-fault]');
    const btn = form.querySelector('button');
    const f = form.getBoundingClientRect(), b = btn.getBoundingClientRect();
    return { present: b.right > innerWidth + 1, value: { beyondLimitPx: Math.round(b.right - innerWidth), formWidth: Math.round(f.width), searchButtonRight: Math.round(b.right), viewportWidth: innerWidth } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stock · Groove Exchange Records</title>
<style>
  :root { color-scheme: dark; }
  html { background: #141316; color: #ecebef; font: 15px/1.5 system-ui, sans-serif; overflow-x: hidden; }
  body { margin: 0; padding: 12px 16px; }
  h1 { font-size: 22px; margin: 4px 0 12px; }
  .bar { display: flex; gap: 8px; align-items: center; ⟦¦flex-wrap: wrap;⟧ }
  .filter { flex: 0 0 auto; min-height: 44px; padding: 0 12px; font: inherit; color: #ecebef; background: #25232a; border: 1px solid #48444f; border-radius: 22px; }
  form { display: flex; gap: 6px; ⟦flex: 1 1 auto; min-width: 0;¦flex: 1 1 100%;⟧ }
  input { flex: 1 1 auto; min-width: 0; min-height: 44px; padding: 0 10px; font: inherit; color: #ecebef; background: #1d1c21; border: 1px solid #48444f; border-radius: 6px; }
  form button { flex: 0 0 auto; min-height: 44px; padding: 0 14px; font: inherit; color: #16121f; background: #c5b2ff; border: 0; border-radius: 6px; }
  ul { list-style: none; padding: 0; margin: 16px 0 0; }
  li { padding: 10px 0; border-bottom: 1px solid #2f2c35; }
</style>
</head>
<body>
<h1>In stock</h1>
<div class="bar">
  <button class="filter" type="button">Vinyl</button>
  <button class="filter" type="button">CDs</button>
  <button class="filter" type="button">Cassettes</button>
  <button class="filter" type="button">Sale</button>
  <form role="search" data-fault>
    <input type="search" aria-label="Search stock" placeholder="Artist or title">
    <button type="submit">Search</button>
  </form>
</div>
<ul>
  <li>The Lantern Years – <i>Harbour Lights</i>, LP, very good</li>
  <li>Mossgiel – <i>Low Field</i>, CD, as new</li>
  <li>Teo Valdés Trio – <i>Night Market</i>, LP, good</li>
</ul>
</body>
</html>`,
};
