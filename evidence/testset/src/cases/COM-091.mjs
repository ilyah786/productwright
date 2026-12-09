export default {
  title: 'A floor-plan banner arrives above the first paragraph and a ticket offer between the second and third, about 700 ms after load, and push the gallery guide text down',
  viewport: { width: 390, height: 844 },
  state: 'A small museum\'s gallery guide from load until both late blocks have arrived.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const s = await layoutShift(1600);
    const arrived = [...document.querySelectorAll('[data-fault]')].filter((el) => el.children.length).length;
    return { present: s.total >= 0.05, value: { layoutShift: s.total, shifts: s.count, blocksArrived: arrived } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gallery 3: Clocks and tides · Portwell Town Museum</title>
<style>
  :root { color-scheme: light; }
  html { background: #ffffff; color: #1b2a2f; font: 18px/1.6 system-ui, sans-serif; }
  body { margin: 0; padding: 20px 18px; }
  h1 { font-size: 26px; line-height: 1.2; margin: 0 0 6px; }
  .kicker { font-size: 15px; color: #4a5a60; margin: 0 0 14px; }
  .hold { ⟦¦display: block; height: 96px; margin: 0 0 18px;⟧ }
  .hold.mid { ⟦¦height: 124px;⟧ }
  .plan, .offer { box-sizing: border-box; font-size: 16px; line-height: 1.4; border-radius: 12px; padding: 14px; }
  .plan { height: 96px; ⟦margin: 0 0 18px;¦⟧ background: #e6f4f1; }
  .offer { height: 124px; ⟦margin: 0 0 18px;¦⟧ background: #fdeee6; }
  .plan a, .offer a { display: inline-flex; align-items: center; min-height: 44px; color: #0b5c52; font-weight: 600; }
  p { margin: 0 0 18px; }
</style>
</head>
<body>
<h1>Gallery 3: Clocks and tides</h1>
<p class="kicker">Ground floor · about 20 minutes</p>
<div class="hold" data-fault></div>
<p>The long case clock by the door kept time for the harbour master for ninety years. Its second dial shows the height of the tide, worked out by a gear that turns once every lunar day.</p>
<p>Fishermen checked it before going out. A brass plate inside the door lists the boats that paid for its repair after the flood of 1881.</p>
<div class="hold mid" data-fault></div>
<p>In the case on the right are pocket watches left at the pawn shop on Quay Street. Most were never collected, and the shop's ledger beside them gives the names of their owners.</p>
<p>The last clock in the room still runs. A volunteer winds it every Friday at ten, and visitors may watch.</p>
<script>
  // The plan and the offer come from two other requests that answer about 700 ms after the page is drawn.
  setTimeout(() => {
    const holds = document.querySelectorAll('.hold');
    holds[0].innerHTML = '<div class="plan">You are in Gallery 3. <a href="#plan">Open the floor plan</a></div>';
    holds[1].innerHTML = '<div class="offer">A year\'s pass costs the same as two visits. <a href="#pass">See the year pass</a></div>';
  }, 700);
</script>
</body>
</html>`,
};
