export default {
  title: 'Placeholder rows 40 px high are replaced by 88 px rows, and a collection-hours block arrives late at the top of the side column, so both the list and the side column move down after load',
  viewport: { width: 1366, height: 768 },
  state: 'A lost-property list from load until the rows have been filled (600 ms) and the side block has arrived (900 ms).',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const s = await layoutShift(1700);
    return { present: s.total >= 0.05, value: { layoutShift: s.total, shifts: s.count, rows: document.querySelectorAll('.list .item').length } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lost property · Saltford Heritage Railway</title>
<style>
  :root { color-scheme: light; }
  html { background: #f8f7f4; color: #23221f; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; display: grid; grid-template-columns: 1fr 320px; gap: 32px; }
  h1 { grid-column: 1 / -1; font-size: 27px; margin: 0; }
  .list { list-style: none; margin: 0; padding: 0; }
  .ph, .item { box-sizing: border-box; margin-bottom: 8px; border-radius: 8px; }
  .ph { height: ⟦40px¦88px⟧; background: #e7e5df; }
  .item { height: 88px; padding: 10px 14px; background: #ffffff; border: 1px solid #dad6cc; }
  .item b { display: block; }
  aside .block { box-sizing: border-box; padding: 14px 16px; margin-bottom: 16px; background: #ffffff; border: 1px solid #dad6cc; border-radius: 10px; }
  .hours-slot { ⟦¦height: 220px; margin-bottom: 16px;⟧ }
  .hours-slot .block { height: 220px; ⟦¦margin-bottom: 0;⟧ }
  aside h2 { font-size: 18px; margin: 0 0 6px; }
  @media (max-width: 700px) { body { grid-template-columns: minmax(0, 1fr); padding: 24px 16px; } }
</style>
</head>
<body>
<h1>Lost property</h1>
<ul class="list" data-fault>
  <li class="ph"></li><li class="ph"></li><li class="ph"></li><li class="ph"></li><li class="ph"></li><li class="ph"></li><li class="ph"></li>
</ul>
<aside data-fault>
  <div class="hours-slot"></div>
  <div class="block"><h2>Contact</h2><p>Ask at the booking office on the platform, or ring the station on Saturdays.</p></div>
  <div class="block"><h2>After 90 days</h2><p>Unclaimed items go to the charity shop in the high street.</p></div>
</aside>
<script>
  const items = [['Blue umbrella', 'Found on the 11:15 to Kelston, 2 May'], ['Child\'s red welly, left foot', 'Platform 1 bench, 2 May'], ['Reading glasses in a green case', 'Buffet car, 3 May'],
    ['Wool scarf, grey', 'Waiting room, 3 May'], ['Camera lens cap', 'Signal box viewing area, 4 May'], ['Toy steam engine', 'Carriage 3, 4 May'], ['Walking stick', 'Ticket office, 5 May']];
  // The rows are filled in place.
  setTimeout(() => { document.querySelectorAll('.list li').forEach((li, n) => { li.className = 'item'; li.innerHTML = '<b>' + items[n][0] + '</b>' + items[n][1]; }); }, 600);
  setTimeout(() => { document.querySelector('.hours-slot').innerHTML = '<div class="block"><h2>Collection hours</h2><p>Saturdays and Sundays, 10:00 to 16:00, from the booking office.</p></div>'; }, 900);
</script>
</body>
</html>`,
};
