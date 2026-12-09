export default {
  title: 'A stacked list of six text links, each one 18 px line with no padding, gives touch targets 18 px high, well under 44 px',
  viewport: { width: 412, height: 915 },
  state: 'A community-orchestra page scrolled to nothing in particular; the "For players" link list is on screen.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] a'],
  probe: async () => {
    const anchors = [...document.querySelectorAll('[data-fault] a')].map((a) => ({ text: a.textContent.trim(), h: Math.round(a.getBoundingClientRect().height) }));
    const short = anchors.filter((l) => l.h < 44);
    return { present: short.length > 0, value: { anchors: anchors.length, under44: short.length, heights: [...new Set(anchors.map((l) => l.h))] } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>For players · Tenbury Community Orchestra</title>
<style>
  :root { color-scheme: light; }
  html { background: #fdfcfa; color: #23211e; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 24px; margin: 0 0 8px; }
  h2 { font-size: 18px; margin: 20px 0 6px; }
  .useful-list { list-style: none; margin: 0; padding: 0; }
  .useful-list a { display: block; color: #2c4f86; font-size: 15px; ⟦line-height: 18px;¦display: flex; align-items: center; min-height: 44px;⟧ }
</style>
</head>
<body>
<h1>For players</h1>
<p>Rehearsals are on Tuesdays, 19:30 to 21:30, in the upper hall of the Corn Exchange.</p>
<h2>Useful links</h2>
<ul class="useful-list" data-fault>
  <li><a href="#parts">Download your parts</a></li>
  <li><a href="#seating">Seating plan</a></li>
  <li><a href="#absence">Tell us you will be away</a></li>
  <li><a href="#subs">Pay your subs</a></li>
  <li><a href="#concerts">Concert dates</a></li>
  <li><a href="#contacts">Section leaders</a></li>
</ul>
<p id="parts">Parts for the spring concert go up two weeks before the first rehearsal.</p>
</body>
</html>`,
};
