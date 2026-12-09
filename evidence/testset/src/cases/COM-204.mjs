export default {
  title: 'In a pale pink warning section (#fdecea), the red heading and the red label of the "Pay now" button (#e5534b) reach only about 3.2:1',
  viewport: { width: 1280, height: 800 },
  state: 'A library account page with overdue charges, fully drawn.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const items = [...document.querySelectorAll('[data-fault]')].map((el) => ({ el: el.tagName.toLowerCase(), ...contrastOf(el) }));
    return { present: items.some((i) => i.ratio < 4.5), value: { items } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Your account · Hartfield Libraries</title>
<style>
  :root { color-scheme: light; --warn: ⟦#e5534b¦#a8231b⟧; }
  html { background: #ffffff; color: #22252a; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 56px; max-width: 820px; }
  h1 { font-size: 27px; margin: 0 0 16px; }
  .warning { padding: 16px 20px; margin-bottom: 20px; background: #fdecea; border: 1px solid #f3c1bb; border-radius: 10px; }
  .warning h2 { font-size: 17px; margin: 0 0 4px; color: var(--warn); }
  .warning p { margin: 0 0 12px; }
  .warning button { min-height: 44px; padding: 0 16px; font: inherit; font-weight: 600; color: var(--warn); background: transparent; border: 2px solid currentColor; border-radius: 6px; }
  .loans li { margin: 6px 0; }
</style>
</head>
<body>
<h1>Your account</h1>
<section class="warning" aria-labelledby="owe">
  <h2 id="owe" data-fault>You owe £4.80 in late charges</h2>
  <p>You can still borrow, but holds are paused until the charges are paid.</p>
  <button type="button" data-fault>Pay now</button>
</section>
<h2>On loan</h2>
<ul class="loans">
  <li>The Glass Orchard, due 18 May</li>
  <li>Knitting for Beginners, due 22 May</li>
</ul>
</body>
</html>`,
};
