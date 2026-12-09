export default {
  title: 'Three header buttons on a 360 px phone are allowed to shrink below their text, so all three labels break onto two lines in the middle of a word',
  viewport: { width: 360, height: 780 },
  state: 'A seed-shop page at the top, with the header drawn once and nothing open.',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]', '[data-fault] button'],
  probe: async () => {
    const nav = document.querySelector('[data-fault]');
    const broken = [...nav.querySelectorAll('button')].map((b) => ({ label: b.textContent.trim(), lines: lineCount(b), split: midWordBreaks(b) })).filter((x) => x.split.length);
    // A label that may wrap breaks when its longest word is wider than the button's inside; a label that may not
    // wrap is safe until the whole row of buttons is wider than the header.
    const buttons = [...nav.querySelectorAll('button')];
    const beyond = Math.round(getComputedStyle(buttons[0]).whiteSpace === 'nowrap' ? nav.getBoundingClientRect().width - contentBox(nav.parentElement).width : Math.max(...buttons.map((b) => widestWord(b) - contentBox(b).width)));
    return { present: broken.length > 0, value: { beyondLimitPx: beyond, brokenLabels: broken } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Furrow &amp; Seed · Spring sowing</title>
<style>
  :root { color-scheme: dark; }
  html { background: #141a16; color: #e8efe9; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  header { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #2c3a30; ⟦¦flex-wrap: wrap;⟧ }
  .brand { flex: 0 0 auto; font-weight: 700; font-size: 17px; margin-right: auto; }
  .tools { display: flex; gap: 6px; ⟦min-width: 0;¦⟧ }
  .tools button { ⟦min-width: 0; overflow-wrap: anywhere; flex: 0 1 auto;¦flex: 0 0 auto; white-space: nowrap;⟧
                  min-height: 44px; padding: 4px 10px; font: inherit; font-size: 15px; color: #e8efe9; background: #24302a; border: 1px solid #3f5246; border-radius: 6px; }
  main { padding: 16px; }
  h1 { font-size: 24px; margin: 8px 0; }
  .packets { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
  .packets li { background: #1d2620; border: 1px solid #2c3a30; border-radius: 8px; padding: 12px; }
  .price { color: #b9d6bf; }
</style>
</head>
<body>
<header>
  <span class="brand">Furrow &amp; Seed</span>
  <nav class="tools" aria-label="Your account" data-fault>
    <button type="button">Basket</button>
    <button type="button">Wishlist</button>
    <button type="button">Notifications</button>
  </nav>
</header>
<main>
  <h1>Spring sowing</h1>
  <p>Seeds to start indoors in March and plant out after the last frost.</p>
  <ul class="packets">
    <li><strong>Tomato 'Garden Pearl'</strong><br><span class="price">£2.40 · about 30 seeds</span></li>
    <li><strong>Sweet pepper 'Lunchbox'</strong><br><span class="price">£2.90 · about 20 seeds</span></li>
    <li><strong>Cosmos 'Purity'</strong><br><span class="price">£1.95 · about 60 seeds</span></li>
  </ul>
</main>
</body>
</html>`,
};
