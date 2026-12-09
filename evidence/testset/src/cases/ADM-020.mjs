export default {
  title: 'A job preview in a 340 px grid column holds a 480 px card centred in it: the card\'s left edge is cut off and its fourth button sits past the column\'s right edge',
  viewport: { width: 1440, height: 900 },
  state: 'A bike-workshop job board with the first job selected, so the preview column on the right is filled.',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]', '[data-fault] .actions button:last-child'],
  probe: async () => {
    const pane = document.querySelector('[data-fault]');
    const card = pane.querySelector('.card');
    const last = card.querySelector('.actions button:last-child');
    const p = pane.getBoundingClientRect(), c = card.getBoundingClientRect(), b = last.getBoundingClientRect();
    const cutLeft = Math.round(p.left - c.left), pastRight = Math.round(b.right - p.right);
    const beyond = Math.min(Math.round(p.left - card.querySelector('h2').getBoundingClientRect().left), pastRight);
    return { present: cutLeft > 1 && pastRight > 1, value: { beyondLimitPx: beyond, paneWidth: Math.round(p.width), contentWidth: Math.round(c.width), cutLeftPx: cutLeft, lastButtonPastRightPx: pastRight } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Job board · Spoke &amp; Chain workshop</title>
<style>
  :root { color-scheme: dark; }
  html { background: #121417; color: #e9ebee; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  .layout { display: grid; grid-template-columns: 240px 1fr 340px; min-height: 100vh; }
  nav { background: #1a1e23; padding: 20px 16px; }
  nav a { display: flex; align-items: center; min-height: 44px; padding: 0 12px; color: #e9ebee; text-decoration: none; border-radius: 6px; }
  nav a[aria-current] { background: #2b333d; }
  main { padding: 20px 28px; }
  h1 { font-size: 22px; margin: 0 0 12px; }
  .job { display: flex; justify-content: space-between; padding: 12px 14px; border: 1px solid #2d343c; border-radius: 8px; margin-bottom: 10px; }
  .job[aria-current] { border-color: #6aa7e8; }
  .preview { background: #1a1e23; border-left: 1px solid #2d343c; overflow: hidden; padding: 20px 0;
             display: flex; justify-content: center; align-items: flex-start; }
  .card { ⟦min-width: 480px;¦min-width: 0; width: 100%; padding: 0 16px; box-sizing: border-box;⟧ }
  .card h2 { font-size: 18px; margin: 0 0 8px; }
  .card dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0 0 16px; }
  .card dt { color: #b8c0ca; }
  .card dd { margin: 0; }
  .actions { display: flex; gap: 8px; ⟦¦flex-wrap: wrap;⟧ }
  button { min-height: 44px; padding: 0 14px; border-radius: 6px; border: 1px solid #4a5561; background: #262c33; color: #e9ebee; font: inherit; white-space: nowrap; }
  button.primary { background: #9fd0ff; border-color: #9fd0ff; color: #0c1a28; }
  @media (max-width: 700px) { .layout { grid-template-columns: minmax(0, 1fr); min-height: 0; } main { padding: 20px 16px; } }
</style>
</head>
<body>
<div class="layout">
  <nav aria-label="Workshop">
    <a href="#jobs" aria-current="page">Job board</a>
    <a href="#parts">Parts on order</a>
    <a href="#riders">Riders</a>
  </nav>
  <main id="jobs">
    <h1>Job board</h1>
    <div class="job" aria-current="true"><span>Gravel bike · full service</span><span>Due today</span></div>
    <div class="job"><span>Cargo bike · rear hub</span><span>Due Friday</span></div>
    <div class="job"><span>Road bike · brake bleed</span><span>Due Monday</span></div>
  </main>
  <aside class="preview" aria-label="Selected job" data-fault>
    <div class="card">
      <h2>Gravel bike · full service</h2>
      <dl>
        <dt>Rider</dt><dd>Oona Pettersen</dd>
        <dt>Booked</dt><dd>Tuesday, 08:40</dd>
        <dt>Mechanic</dt><dd>Kofi</dd>
      </dl>
      <div class="actions">
        <button class="primary" type="button">Approve quote</button>
        <button type="button">Reschedule</button>
        <button type="button">Message rider</button>
        <button type="button">Close job</button>
      </div>
    </div>
  </aside>
</div>
</body>
</html>`,
};
