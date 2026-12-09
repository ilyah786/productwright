export default {
  title: 'The small paw and campfire marks on campsite pitch cards are spans with aria-label and no role, so the label is not allowed and is not reliably announced',
  viewport: { width: 1280, height: 800 },
  state: 'A campsite pitch list, fully drawn; three cards carry marks.',
  axeRules: ['aria-prohibited-attr'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const marks = [...document.querySelectorAll('[data-fault]')].map((el) => ({ tag: el.tagName.toLowerCase(), role: el.getAttribute('role'), label: el.getAttribute('aria-label') }));
    const bad = marks.filter((m) => m.label && !m.role && ['span', 'div', 'i', 'b'].includes(m.tag));
    return { present: bad.length > 0, value: { marks: marks.length, labelledWithoutRole: bad.length, example: marks[0] } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pitches · Larch Hollow Campsite</title>
<style>
  :root { color-scheme: light; }
  html { background: #f7f8f3; color: #20251d; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; }
  h1 { font-size: 27px; margin: 0 0 16px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; max-width: 1000px; }
  .pitch { padding: 16px; background: #ffffff; border: 1px solid #d6dccd; border-radius: 10px; }
  .pitch h2 { font-size: 19px; margin: 0 0 4px; display: flex; align-items: center; gap: 8px; }
  .mark { display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: #e3ead8; }
  .pitch a { display: inline-flex; align-items: center; min-height: 44px; color: #2b5a1f; }
  @media (max-width: 700px) { body { padding: 24px 16px; } .grid { grid-template-columns: minmax(0, 1fr); } }
</style>
</head>
<body>
<h1>Pitches for 21–23 August</h1>
<div class="grid">
  <div class="pitch"><h2>Pitch 4 <span class="mark" ⟦¦role="img" ⟧aria-label="Dogs welcome" data-fault><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="10" r="4" fill="#3b4a2e"/><circle cx="3.5" cy="5" r="1.8" fill="#3b4a2e"/><circle cx="12.5" cy="5" r="1.8" fill="#3b4a2e"/><circle cx="8" cy="3" r="1.8" fill="#3b4a2e"/></svg></span></h2>
    <p>Grass, electric hook-up, near the stream.</p><a href="#p4">Book pitch 4</a></div>
  <div class="pitch"><h2>Pitch 9 <span class="mark" ⟦¦role="img" ⟧aria-label="Campfires allowed" data-fault><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 C11 5 12 8 8 15 C4 8 5 5 8 1 Z" fill="#9a4a12"/></svg></span></h2>
    <p>Hardstanding, sea view, fire pit.</p><a href="#p9">Book pitch 9</a></div>
  <div class="pitch"><h2>Pitch 12 <span class="mark" ⟦¦role="img" ⟧aria-label="Dogs welcome" data-fault><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="10" r="4" fill="#3b4a2e"/><circle cx="3.5" cy="5" r="1.8" fill="#3b4a2e"/><circle cx="12.5" cy="5" r="1.8" fill="#3b4a2e"/><circle cx="8" cy="3" r="1.8" fill="#3b4a2e"/></svg></span></h2>
    <p>Woodland, no hook-up, quiet area.</p><a href="#p12">Book pitch 12</a></div>
</div>
</body>
</html>`,
};
