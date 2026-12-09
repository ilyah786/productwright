export default {
  title: 'A row of four 240 px placeholder cards collapses to a one-line "No workshops yet" message when an early empty answer comes in, then grows back when the real cards arrive, moving everything below it up and down',
  viewport: { width: 1440, height: 900 },
  state: 'A makerspace home page from load until the workshop cards have arrived (about 1 s).',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const s = await layoutShift(1700);
    return { present: s.total >= 0.05, value: { layoutShift: s.total, shifts: s.count, cards: document.querySelectorAll('[data-fault] .card').length } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>This week · Foundry Row Makerspace</title>
<style>
  :root { color-scheme: light; }
  html { background: #f7f7f5; color: #222423; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 56px; }
  h1 { font-size: 28px; margin: 0 0 16px; }
  h2 { font-size: 20px; margin: 24px 0 8px; }
  .row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
  .card, .ghost { height: 240px; box-sizing: border-box; border-radius: 10px; }
  .ghost { background: #e6e7e3; }
  .card { padding: 16px; background: #ffffff; border: 1px solid #d9dbd5; }
  .card h3 { font-size: 18px; margin: 0 0 6px; }
  .empty { grid-column: 1 / -1; margin: 0; padding: 12px 0; }
  .projects p { max-width: 760px; }
  @media (max-width: 700px) { body { padding: 24px 16px; } .row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } }
</style>
</head>
<body>
<h1>This week at the makerspace</h1>
<h2>Workshops</h2>
<div class="row" data-fault>
  <div class="ghost"></div><div class="ghost"></div><div class="ghost"></div><div class="ghost"></div>
</div>
<section class="projects">
  <h2>Members' projects</h2>
  <p>A walnut ukulele, a plotter that draws with a fountain pen, and a set of stools made from one old scaffold board.</p>
  <p>Bring your project to the open evening on Thursday and tell us how you made it.</p>
  <div class="row"><div class="card"><h3>Pen plotter</h3><p>By Ana</p></div><div class="card"><h3>Walnut ukulele</h3><p>By Dev</p></div><div class="card"><h3>Scaffold-board stools</h3><p>By Lou</p></div><div class="card"><h3>Bat box</h3><p>By Rhys</p></div></div>
</section>
<script>
  const row = document.querySelector('.row');
  const cards = [['Laser cutting basics', 'Tue 18:30'], ['Intro to the lathe', 'Wed 19:00'], ['Soldering for beginners', 'Thu 18:00'], ['Sharpening chisels', 'Sat 10:00']];
  ⟦// The first answer comes from a cache that is still empty.
  setTimeout(() => { row.innerHTML = '<p class="empty">No workshops yet.</p>'; }, 400);¦⟧
  setTimeout(() => { row.innerHTML = cards.map((c) => '<div class="card"><h3>' + c[0] + '</h3><p>' + c[1] + '</p></div>').join(''); }, 1000);
</script>
</body>
</html>`,
};
