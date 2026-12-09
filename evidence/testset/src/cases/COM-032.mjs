export default {
  title: 'Eight tool cards in the two rows below the fold are in the page but stay at opacity 0: the reveal script only fades in cards that were on screen at load, even after scrolling',
  viewport: { width: 1280, height: 720 },
  state: 'A tool-library catalogue after load; the probe scrolls to the foot of the page, waits, and reads the cards below the fold.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] .card'],
  probe: async () => {
    scrollTo(0, document.scrollingElement.scrollHeight); await sleep(700);
    const cards = [...document.querySelectorAll('[data-fault] .card')];
    const invisible = cards.filter((c) => Number(getComputedStyle(c).opacity) === 0).length;
    scrollTo(0, 0);
    return { present: cards.length > 0 && invisible === cards.length, value: { cardsBelowFold: cards.length, atOpacityZero: invisible } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Catalogue · Southside Tool Library</title>
<style>
  :root { color-scheme: light; }
  html { background: #f7f6f2; color: #23231f; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; }
  h1 { font-size: 26px; margin: 0 0 16px; }
  .row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 20px; }
  .card { height: 320px; box-sizing: border-box; padding: 16px; background: #ffffff; border: 1px solid #dcd9cf; border-radius: 10px;
          opacity: ⟦0¦1⟧; transition: opacity .4s; }
  .card.in { opacity: 1; }
  .card h2 { font-size: 18px; margin: 0 0 6px; }
  .card svg { display: block; margin-bottom: 10px; }
  .avail { color: #2f5d34; }
  @media (max-width: 700px) { body { padding: 24px 16px; } .row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; } }
</style>
</head>
<body>
<h1>Borrow a tool</h1>
<div class="row">
  <div class="card"><svg width="48" height="48" aria-hidden="true"><rect x="6" y="20" width="36" height="10" rx="3" fill="#8a6d3b"/></svg><h2>Hand saw</h2><p class="avail">3 available</p></div>
  <div class="card"><svg width="48" height="48" aria-hidden="true"><circle cx="24" cy="24" r="14" fill="#5b7a99"/></svg><h2>Orbital sander</h2><p class="avail">1 available</p></div>
  <div class="card"><svg width="48" height="48" aria-hidden="true"><rect x="18" y="6" width="12" height="36" rx="3" fill="#7d5a8c"/></svg><h2>Spirit level</h2><p class="avail">4 available</p></div>
  <div class="card"><svg width="48" height="48" aria-hidden="true"><path d="M8 40 L24 8 L40 40 Z" fill="#9a5b3f"/></svg><h2>Step ladder</h2><p class="avail">2 available</p></div>
</div>
<div class="row">
  <div class="card"><h2>Hedge trimmer</h2><p class="avail">2 available</p></div>
  <div class="card"><h2>Tile cutter</h2><p class="avail">1 available</p></div>
  <div class="card"><h2>Wallpaper steamer</h2><p class="avail">1 available</p></div>
  <div class="card"><h2>Cordless drill</h2><p class="avail">5 available</p></div>
</div>
<div class="row" data-fault>
  <div class="card"><h2>Pressure washer</h2><p class="avail">1 available</p></div>
  <div class="card"><h2>Stud finder</h2><p class="avail">3 available</p></div>
  <div class="card"><h2>Mitre box</h2><p class="avail">2 available</p></div>
  <div class="card"><h2>Lawn aerator</h2><p class="avail">1 available</p></div>
</div>
<div class="row" data-fault>
  <div class="card"><h2>Jigsaw</h2><p class="avail">2 available</p></div>
  <div class="card"><h2>Pipe wrench</h2><p class="avail">4 available</p></div>
  <div class="card"><h2>Sack truck</h2><p class="avail">1 available</p></div>
  <div class="card"><h2>Bolt cutters</h2><p class="avail">2 available</p></div>
</div>
<script>
  // Fade in the cards that are on screen when the page loads.
  for (const card of document.querySelectorAll('.card')) if (card.getBoundingClientRect().top < innerHeight) card.classList.add('in');
</script>
</body>
</html>`,
};
