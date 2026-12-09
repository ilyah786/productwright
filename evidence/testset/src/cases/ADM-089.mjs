export default {
  title: 'A trip description sits in a min-content grid column, so it prints one or two words per line in a 76 px strip while about 720 px beside it stay empty',
  viewport: { width: 1280, height: 800 },
  state: 'A kayak-club trip page, fully drawn.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const el = document.querySelector('[data-fault]');
    const words = el.textContent.trim().split(/\s+/).length;
    const lines = lineCount(el);
    const grid = el.parentElement.getBoundingClientRect(), own = el.getBoundingClientRect();
    const side = el.nextElementSibling.getBoundingClientRect();
    const free = Math.round(grid.width - own.width - side.width);
    return { present: words >= 8 && lines >= words * 0.5 && free > own.width * 3, value: { beyondLimitPx: Math.round(free - own.width * 3), words, lines, wordsPerLine: Math.round((words / lines) * 10) / 10, columnWidth: Math.round(own.width), unusedWidth: free } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Estuary paddle · Tidewater Kayak Club</title>
<style>
  :root { color-scheme: dark; }
  html { background: #11161a; color: #e3eaee; font: 16px/1.55 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; }
  h1 { font-size: 26px; margin: 0 0 16px; }
  .trip { display: grid; grid-template-columns: ⟦min-content 300px¦minmax(0, 1fr) 300px⟧; gap: 32px; max-width: 1100px; }
  .about p { margin: 0 0 12px; }
  .meet { background: #1b2228; border: 1px solid #2f3a43; border-radius: 8px; padding: 16px; align-self: start; }
  .meet h2 { font-size: 17px; margin: 0 0 8px; }
  .meet a { display: inline-flex; align-items: center; min-height: 44px; color: #93c9f5; }
  @media (max-width: 700px) { body { padding: 24px 16px; } .trip { grid-template-columns: minmax(0, 1fr); } }
</style>
</head>
<body>
<h1>Estuary paddle, Sunday 14 June</h1>
<div class="trip">
  <div class="about" data-fault>
    <p>A gentle six kilometre paddle up the estuary on the rising tide, with a stop for lunch on the shingle bank below the old mill. Suitable for members who have finished the beginners' course.</p>
    <p>We return on the turn of the tide, so the trip ends at the slipway around three o'clock.</p>
  </div>
  <aside class="meet">
    <h2>Meet</h2>
    <p>09:30 at the boathouse. Boats and paddles are provided.</p>
    <a href="#book">Book a place</a>
  </aside>
</div>
<p id="book">Twelve places, eight booked.</p>
</body>
</html>`,
};
