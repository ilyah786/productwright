export default {
  title: 'Book titles clamped to two lines in a box 2.3 lines high: the bottom of the second line, where the descenders of g, y and p hang, is cut off',
  viewport: { width: 360, height: 740 },
  state: 'A children\'s book-swap list at the top, fully drawn.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const out = [];
    for (const el of document.querySelectorAll('[data-fault]')) {
      const rects = textRects(el); const tops = [...new Set(rects.map((r) => Math.round(r.top)))].sort((a, b) => a - b).slice(0, 2);
      const shown = rects.filter((r) => tops.includes(Math.round(r.top)));
      const textBottom = Math.max(...shown.map((r) => r.bottom)), boxBottom = el.getBoundingClientRect().bottom;
      out.push({ title: el.textContent.trim().slice(0, 28), lines: lineCount(el), cutPx: Math.round((textBottom - boxBottom) * 10) / 10 });
    }
    return { present: out.some((o) => o.cutPx > 0.5), value: { beyondLimitPx: Math.max(...out.map((o) => o.cutPx)), titles: out } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Book swap · Bramble Lane Primary PTA</title>
<style>
  :root { color-scheme: light; }
  html { background: #fbf8f3; color: #2b2521; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 23px; margin: 0 0 12px; }
  .book { padding: 14px 16px; margin-bottom: 12px; background: #ffffff; border: 1px solid #e2d9cc; border-radius: 10px; }
  .book h2 { font-size: 18px; line-height: 1.3; margin: 0 0 6px; height: ⟦2.3em¦2.6em⟧; overflow: hidden;
             display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .book p { margin: 0; color: #5a5048; }
</style>
</head>
<body>
<h1>Books to swap this Friday</h1>
<div class="book"><h2 data-fault>Puppy's big day out along the gusty grey quayside</h2><p>Age 4 to 6 · paperback</p></div>
<div class="book"><h2 data-fault>Twiggy the hedgehog and the soggy jumping frog</h2><p>Age 3 to 5 · board book</p></div>
<div class="book"><h2 data-fault>A pygmy goat's guide to playing hopscotch properly</h2><p>Age 6 to 8 · hardback</p></div>
<div class="book"><h2 data-fault>Gregory and the mystery of the giggling pyjamas</h2><p>Age 5 to 7 · paperback</p></div>
</body>
</html>`,
};
