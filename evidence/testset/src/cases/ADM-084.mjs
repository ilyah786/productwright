export default {
  title: 'On a 390 px phone four 104 px totals and a wide bookings table run off the right edge, and the only button that opens the slide-in drawer sits in a toolbar that is shown on wide screens alone',
  viewport: { width: 390, height: 844 },
  state: 'A canal-boat hire office\'s bookings page at the top, with the drawer closed.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const se = document.scrollingElement;
    const lastTotal = document.querySelector('.totals > div:last-child').getBoundingClientRect();
    const table = document.querySelector('table').getBoundingClientRect();
    const drawer = document.querySelector('[data-fault][id]');
    const toggle = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-controls') === drawer.id && b.checkVisibility() && b.getBoundingClientRect().width > 0);
    const overflow = se.scrollWidth > innerWidth + 1;
    return { present: overflow || !toggle, value: { beyondLimitPx: Math.round(pageRight() - innerWidth), pageScrollWidth: se.scrollWidth, viewportWidth: innerWidth, lastTotalRight: Math.round(lastTotal.right), tableRight: Math.round(table.right), drawerToggle: !!toggle } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bookings · Kestrel Lock Boat Hire</title>
<style>
  :root { color-scheme: dark; }
  html { background: #0f1412; color: #dfe7e4; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  .topbar { display: flex; align-items: center; gap: 12px; padding: 8px 16px; border-bottom: 1px solid #2a3531; }
  .topbar strong { margin-right: auto; }
  .wide-tools { display: ⟦none¦contents⟧; }
  @media (min-width: 900px) { .wide-tools { display: contents; } }
  .drawer-toggle { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; padding: 0 14px; font: inherit; color: #dfe7e4; background: #1f2a26; border: 1px solid #3c4a45; border-radius: 22px; }
  #drawer { position: fixed; inset: 0 auto 0 0; width: 272px; padding: 20px 16px; box-sizing: border-box; background: #17201d; translate: -100% 0; visibility: hidden; }
  #drawer[data-open] { translate: none; visibility: visible; }
  #drawer a { display: flex; align-items: center; min-height: 44px; color: #b9e3d3; }
  .page { padding: 16px; }
  h1 { font-size: 23px; margin: 0 0 12px; }
  .totals { display: grid; grid-template-columns: ⟦repeat(4, 104px)¦repeat(2, 1fr)⟧; gap: 10px; margin-bottom: 20px; }
  .totals > div { background: #18221f; border: 1px solid #2a3531; border-radius: 10px; padding: 10px; color: #a6b5af; }
  .totals b { display: block; font-size: 24px; color: #dfe7e4; }
  .pan { overflow-x: auto; }
  table { border-collapse: collapse; }
  th, td { text-align: left; padding: 8px 10px; white-space: nowrap; border-bottom: 1px solid #2a3531; }
  th { color: #a6b5af; font-weight: 600; }
</style>
</head>
<body>
<div class="topbar">
  <strong>Kestrel Lock Boat Hire</strong>
  <div class="wide-tools"><button class="drawer-toggle" type="button" aria-controls="drawer" aria-expanded="false">Sections</button></div>
</div>
<nav id="drawer" aria-label="Sections" data-fault>
  <a href="#bookings">Bookings</a>
  <a href="#boats">Boats</a>
  <a href="#moorings">Moorings</a>
</nav>
<div class="page" id="bookings">
  <h1>Bookings this month</h1>
  <div class="totals" data-fault>
    <div><b>24</b>trips</div>
    <div><b>9</b>boats</div>
    <div><b>3</b>waiting</div>
    <div><b>2</b>repairs</div>
  </div>
  ⟦¦<div class="pan" role="region" aria-label="Bookings table" tabindex="0">⟧
  <table data-fault>
    <thead><tr><th>Boat</th><th>From</th><th>Nights</th><th>Berths</th><th>Skipper</th></tr></thead>
    <tbody>
      <tr><td>Little Grebe</td><td>Fri 6 June</td><td>3</td><td>4</td><td>Ottilie Brandt</td></tr>
      <tr><td>Water Vole</td><td>Sat 7 June</td><td>7</td><td>6</td><td>Kwame Asante</td></tr>
      <tr><td>Kingfisher Lady</td><td>Mon 9 June</td><td>2</td><td>2</td><td>Ines Carvalho</td></tr>
    </tbody>
  </table>
  ⟦¦</div>⟧
</div>
<script>
  const toggle = document.querySelector('.drawer-toggle'), drawer = document.getElementById('drawer');
  toggle.addEventListener('click', () => {
    const opening = !drawer.hasAttribute('data-open');
    drawer.toggleAttribute('data-open', opening); toggle.setAttribute('aria-expanded', String(opening));
  });
</script>
</body>
</html>`,
};
