export default {
  title: 'A 260 px sidebar is drawn open, then 500 ms after load the saved "collapsed" setting is applied and it slides to 64 px, moving the whole calendar 196 px to the left',
  viewport: { width: 1440, height: 900 },
  state: 'A hall-bookings calendar from load until the sidebar has finished collapsing; the saved setting is "collapsed".',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]', 'main'],
  probe: async () => {
    const s = await layoutShift(1500);
    return { present: s.total >= 0.05, value: { layoutShift: s.total, shifts: s.count, sidebarWidth: Math.round(document.querySelector('[data-fault]').getBoundingClientRect().width) } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bookings · St Kenelm's Parish Hall</title>
⟦¦<script>
  // Apply the saved sidebar setting before the first paint.
  if ((localStorage.getItem('sidebar') || 'collapsed') === 'collapsed') document.documentElement.classList.add('nav-collapsed');
</script>⟧
<style>
  :root { color-scheme: light; }
  html { background: #f5f6f8; color: #20242c; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; display: flex; min-height: 100vh; }
  .side { flex: none; width: 260px; background: #ffffff; border-right: 1px solid #d9dde4; padding: 16px 10px; box-sizing: border-box; transition: width .3s; overflow: hidden; }
  .nav-collapsed .side { width: 64px; }
  .side a { display: flex; align-items: center; gap: 12px; min-height: 44px; min-width: 44px; padding: 0 10px; color: #20242c; text-decoration: none; white-space: nowrap; box-sizing: border-box; }
  .nav-collapsed .side .text { display: none; }
  main { flex: 1; padding: 24px 32px; }
  h1 { font-size: 26px; margin: 0 0 12px; }
  .week { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; }
  .day { min-height: 120px; padding: 8px; background: #ffffff; border: 1px solid #d9dde4; border-radius: 8px; }
  .day b { display: block; }
  @media (max-width: 700px) { main { min-width: 0; padding: 20px 16px; } .week { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
</head>
<body>
<nav class="side" aria-label="Sections" data-fault>
  <a href="#cal" aria-label="Calendar"><svg width="20" height="20" aria-hidden="true"><rect x="2" y="4" width="16" height="14" rx="2" fill="none" stroke="#20242c" stroke-width="2"/></svg><span class="text">Calendar</span></a>
  <a href="#hirers" aria-label="Hirers"><svg width="20" height="20" aria-hidden="true"><circle cx="10" cy="7" r="4" fill="#20242c"/><rect x="3" y="13" width="14" height="5" rx="2" fill="#20242c"/></svg><span class="text">Hirers</span></a>
  <a href="#invoices" aria-label="Invoices"><svg width="20" height="20" aria-hidden="true"><rect x="4" y="2" width="12" height="16" rx="1" fill="none" stroke="#20242c" stroke-width="2"/></svg><span class="text">Invoices</span></a>
</nav>
<main id="cal">
  <h1>Week of 9 March</h1>
  <div class="week">
    <div class="day"><b>Mon</b>Toddler group 09:30</div><div class="day"><b>Tue</b>Pilates 18:00</div><div class="day"><b>Wed</b>Parish council 19:00</div>
    <div class="day"><b>Thu</b>Lunch club 12:00</div><div class="day"><b>Fri</b>Free</div><div class="day"><b>Sat</b>Birthday party 14:00</div><div class="day"><b>Sun</b>Free</div>
  </div>
</main>
⟦<script>
  // The saved sidebar setting is read once the page has loaded.
  addEventListener('load', () => setTimeout(() => {
    if ((localStorage.getItem('sidebar') || 'collapsed') === 'collapsed') document.documentElement.classList.add('nav-collapsed');
  }, 500));
</script>¦⟧
</body>
</html>`,
};
