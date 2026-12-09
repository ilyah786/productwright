export default {
  title: '"Read the minutes" links on meeting cards carry navy from a class inside @layer overrides, but the bare a rule outside any layer wins, so they show sky blue #3fa0c8 on white, about 3.0:1',
  viewport: { width: 1366, height: 768 },
  state: 'A parish council meetings archive, fully drawn.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const pairs = [...document.querySelectorAll('[data-fault]')].map((el) => ({ text: el.textContent.trim(), ...contrastOf(el) }));
    return { present: pairs.some((p) => p.ratio < 4.5), value: { lowest: Math.min(...pairs.map((p) => p.ratio)), first: pairs[0] } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Meetings · Brackenhurst Parish Council</title>
<style>
  @layer foundation, overrides;
  ⟦a { color: #3fa0c8; }¦@layer foundation { a { color: #3fa0c8; } }⟧
  @layer overrides { .navy-text { color: #183a6b; } }
  :root { color-scheme: light; }
  html { background: #ffffff; color: #1c2126; font: 16px/1.6 Georgia, serif; }
  body { margin: 0; padding: 28px 60px 40px; display: grid; grid-template-columns: 220px 1fr; gap: 0 44px; }
  .masthead { grid-column: 1 / -1; border-bottom: 2px solid #1c2126; margin-bottom: 22px; }
  h1 { font: 700 33px/1.15 system-ui, sans-serif; margin: 0 0 10px; }
  aside { font: 15px/1.5 system-ui, sans-serif; color: #3a4148; }
  .meetings { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; align-content: start; }
  article { background: #ffffff; border: 1px solid #d6dee5; border-left: 4px solid #183a6b; padding: 12px 16px 6px; }
  article h2 { font: 600 18px/1.3 system-ui, sans-serif; margin: 0 0 4px; }
  article p { margin: 0; }
  article a { display: inline-flex; align-items: center; min-height: 44px; font: 600 16px system-ui, sans-serif; }
  @media (max-width: 700px) { body { grid-template-columns: minmax(0, 1fr); padding: 24px 16px 32px; gap: 16px; } .meetings { grid-template-columns: minmax(0, 1fr); } }
</style>
</head>
<body>
<div class="masthead"><h1>Council meetings</h1></div>
<aside>Meetings are held on the second Tuesday of the month in the village hall at 19:00. Anyone may attend and speak in the first fifteen minutes.</aside>
<div class="meetings">
  <article><h2>Tuesday 10 March</h2><p>Speed signs on Mill Road; the allotment rent review.</p><a class="navy-text" href="#m-03" data-fault>Read the minutes</a></article>
  <article><h2>Tuesday 10 February</h2><p>Precept for next year agreed; new bench by the pond.</p><a class="navy-text" href="#m-02" data-fault>Read the minutes</a></article>
  <article><h2>Tuesday 13 January</h2><p>Flooding on Church Lane; the defibrillator box.</p><a class="navy-text" href="#m-01" data-fault>Read the minutes</a></article>
  <article><h2>Tuesday 9 December</h2><p>Christmas lights; grass cutting contract.</p><a class="navy-text" href="#m-12" data-fault>Read the minutes</a></article>
</div>
</body>
</html>`,
};
