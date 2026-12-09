export default {
  title: 'The same low-contrast red (#e5534b, about 3.2:1) in a warning section whose pink tint is painted by a ::before layer between the page ground and the content, not by the section\'s own background',
  viewport: { width: 1366, height: 768 },
  state: 'An energy co-op member page with a missed meter reading, fully drawn.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const items = [...document.querySelectorAll('[data-fault]')].map((el) => ({ el: el.tagName.toLowerCase(), ...contrastOf(el) }));
    const sec = document.querySelector('.alert');
    return { present: items.some((i) => i.ratio < 4.5), value: { items, sectionOwnBackground: getComputedStyle(sec).backgroundColor, tintLayer: getComputedStyle(sec, '::before').backgroundColor } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Your meter · Coldwater Community Energy</title>
<style>
  :root { color-scheme: light; --alert: ⟦#e5534b¦#a8231b⟧; }
  html { background: #ffffff; color: #22252a; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 56px; max-width: 820px; }
  h1 { font-size: 27px; margin: 0 0 16px; }
  .alert { position: relative; isolation: isolate; padding: 16px 20px; margin-bottom: 20px; border-radius: 10px; }
  .alert::before { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: #fdecea; border: 1px solid #f3c1bb; }
  .alert h2 { font-size: 17px; margin: 0 0 4px; color: var(--alert); }
  .alert p { margin: 0 0 12px; }
  .alert button { min-height: 44px; padding: 0 16px; font: inherit; font-weight: 600; color: var(--alert); background: transparent; border: 2px solid currentColor; border-radius: 6px; }
</style>
</head>
<body>
<h1>Your meter</h1>
<section class="alert" aria-labelledby="missed">
  <h2 id="missed" data-fault>We did not get your April reading</h2>
  <p>Without it, your next bill will be estimated from last year's use.</p>
  <button type="button" data-fault>Send a reading</button>
</section>
<p>Last reading: 14 832 kWh on 2 March.</p>
</body>
</html>`,
};
