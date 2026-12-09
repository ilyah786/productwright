export default {
  title: 'A one-row, non-wrapping header on a 320 px screen pushes its last button, "Log in", past the right edge, and the page clips sideways overflow so it cannot be scrolled to',
  viewport: { width: 320, height: 568 },
  state: 'A community-fridge page at the top, signed out.',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]', '[data-fault] button:last-child'],
  probe: async () => {
    const last = document.querySelector('[data-fault] button:last-child');
    const u = unreachable(last);
    const head = document.querySelector('[data-fault]');
    const beyond = Math.round(getComputedStyle(head).flexWrap === 'wrap' ? Math.max(...[...head.children].map((c) => c.getBoundingClientRect().width)) - contentBox(head).width : last.getBoundingClientRect().right - innerWidth);
    return { present: u.length > 0, value: { beyondLimitPx: beyond, lastButton: last.textContent.trim(), box: box(last), viewportWidth: innerWidth, unreachableSides: u } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Elmside Community Fridge</title>
<style>
  :root { color-scheme: dark; }
  html { background: #121513; color: #e7ece8; font: 15px/1.45 system-ui, sans-serif; overflow-x: hidden; }
  body { margin: 0; }
  header { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-bottom: 1px solid #2f3a33; ⟦white-space: nowrap;¦flex-wrap: wrap;⟧ }
  .brand { font-weight: 700; margin-right: auto; ⟦flex: none;¦⟧ }
  header button { flex: none; min-height: 44px; min-width: 44px; padding: 0 10px; font: inherit; color: #e7ece8; background: #222924; border: 1px solid #435047; border-radius: 6px; }
  main { padding: 12px 10px; }
  h1 { font-size: 21px; margin: 0 0 6px; }
  .shelf { padding: 10px 0; border-bottom: 1px solid #2a332d; }
</style>
</head>
<body>
<header data-fault>
  <span class="brand">Elmside Community Fridge</span>
  <button type="button">Map</button>
  <button type="button">Give food</button>
  <button type="button">Log in</button>
</header>
<main>
  <h1>In the fridge now</h1>
  <div class="shelf">Top shelf: yoghurts, a box of tomatoes, two loaves</div>
  <div class="shelf">Middle shelf: cooked rice (labelled, today), cheese</div>
  <div class="shelf">Bottom drawer: carrots, apples, a bag of spinach</div>
</main>
</body>
</html>`,
};
