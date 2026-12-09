export default {
  title: 'A route card is fitted to its content height by script at load; the setter\'s notes inside it grow 500 ms later and their last lines are cut off by the card\'s fixed height',
  viewport: { width: 1024, height: 768 },
  state: 'A climbing-wall route page about one second after load, after the setter\'s notes have arrived.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] .notes'],
  probe: async () => {
    await sleep(1000);
    const card = document.querySelector('[data-fault]');
    const cut = card.scrollHeight - card.clientHeight;
    const notes = card.querySelector('.notes').getBoundingClientRect(), c = card.getBoundingClientRect();
    return { present: getComputedStyle(card).overflowY !== 'visible' && cut > 1, value: { beyondLimitPx: cut, cardHeight: Math.round(c.height), contentHeight: card.scrollHeight, cutPx: cut, notesBottomPastCard: Math.round(notes.bottom - c.bottom) } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Route 27 · Gritstone Climbing Wall</title>
<style>
  :root { color-scheme: dark; }
  html { background: #141517; color: #e9e9ec; font: 16px/1.55 system-ui, sans-serif; }
  body { margin: 0; padding: 28px 40px; }
  h1 { font-size: 26px; margin: 0 0 8px; }
  .card { max-width: 640px; padding: 18px 20px; background: #1f2125; border: 1px solid #383b42; border-radius: 12px; overflow: hidden; box-sizing: border-box; }
  .card dl { display: grid; grid-template-columns: 120px 1fr; gap: 4px 12px; margin: 0 0 12px; }
  .card dd { margin: 0; }
  .notes h2 { font-size: 17px; margin: 0 0 4px; }
  .notes p { margin: 0 0 8px; }
</style>
</head>
<body>
<h1>Route 27, the slab</h1>
<p>Set on 2 November. Grade and notes are from the setter.</p>
<div class="card" data-fault>
  <dl><dt>Grade</dt><dd>6a</dd><dt>Holds</dt><dd>Yellow</dd><dt>Setter</dt><dd>Nadia</dd></dl>
  <div class="notes"><h2>Setter's notes</h2><p>Loading…</p></div>
</div>
<script>
  const card = document.querySelector('.card');
  function fit() { card.style.height = (card.scrollHeight + card.offsetHeight - card.clientHeight) + 'px'; }
  fit();
  ⟦¦new ResizeObserver(() => { card.style.height = 'auto'; fit(); }).observe(card.querySelector('.notes'));⟧
  setTimeout(() => {
    card.querySelector('.notes').innerHTML = '<h2>Setter\'s notes</h2><p>Trust your feet on the small smears low down; the crux is the rock-over at two thirds height.</p>' +
      '<p>Clip the third bolt from the good sidepull, not from the crimp above it.</p><p>Finish matched on the yellow jug, not on the volume.</p>';
  }, 500);
</script>
</body>
</html>`,
};
