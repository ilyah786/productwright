export default {
  title: 'A concert page\'s top block, drawn as a narrow centred box, widens, re-centres and gains a four-line blurb when the event details arrive 600 ms after load, pushing the "Book seats" button and everything below it down',
  viewport: { width: 390, height: 844 },
  state: 'A brass-band concert listing from load until the event details have arrived.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] button'],
  probe: async () => {
    const s = await layoutShift(1500);
    const hero = document.querySelector('[data-fault]');
    const headline = hero.querySelector('h1'), blurb = hero.querySelector('.blurb');
    // Room left in the fixed page's reserved space (a shift case, so this matters on fixed.html only): blurb lines
    // against the reserved height, and the headline against the width of its line.
    const used = lineCount(blurb) * parseFloat(getComputedStyle(blurb).lineHeight);
    const room = Math.round(Math.min(blurb.clientHeight - used, contentBox(headline).width - textWidth(headline, headline.textContent.trim())));
    return { present: s.total >= 0.05, value: { reservedRoomPx: room, layoutShift: s.total, shifts: s.count, heroWidth: Math.round(hero.getBoundingClientRect().width), blurbOverflowPx: blurb.scrollHeight - blurb.clientHeight } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Summer concert · Harbourside Brass</title>
<style>
  :root { color-scheme: light; }
  html { background: #fdfcf9; color: #201a14; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  .hero { ⟦width: fit-content;¦⟧ margin: 0 auto 16px; padding: 18px 16px; text-align: center; background: #fff4dc; border: 1px solid #e8d3a6; border-radius: 14px; }
  .poster { width: 96px; height: 64px; margin: 0 auto 10px; border-radius: 8px; background: #d4a03c; }
  .hero h1 { font-size: 22px; line-height: 1.3; margin: 0 0 6px; ⟦¦min-height: 1.3em;⟧ }
  .stub { display: inline-block; width: 140px; height: 18px; border-radius: 4px; background: #f0e0bb; }
  .blurb { margin: 0 0 14px; ⟦¦height: 7em;⟧ }
  ⟦¦@media (max-width: 370px) { .hero h1 { min-height: 2.6em; } .blurb { height: 8.5em; } }⟧
  ⟦.blurb:empty { display: none; }¦⟧
  .hero button { min-height: 48px; padding: 0 22px; font: inherit; font-weight: 600; color: #ffffff; background: #8c3a12; border: 0; border-radius: 24px; }
  .facts { background: #ffffff; border: 1px solid #eadfcf; border-radius: 12px; padding: 12px 16px; margin: 0; }
  .facts dt { font-weight: 700; }
  .facts dd { margin: 0 0 8px; }
</style>
</head>
<body>
<div class="hero" data-fault>
  <div class="poster"></div>
  <h1><span class="stub" aria-hidden="true"></span></h1>
  <p class="blurb"></p>
  <button type="button">Book seats</button>
</div>
<dl class="facts">
  <dt>Where</dt><dd>The bandstand, Harbour Green</dd>
  <dt>Doors</dt><dd>18:30, music from 19:00</dd>
  <dt>Ends</dt><dd>About 21:15, with a short interval</dd>
  <dt>Seats</dt><dd>Deckchairs for 120; bring a rug for the grass</dd>
  <dt>Tickets</dt><dd>£6, children free</dd>
  <dt>Step-free</dt><dd>Paved path from the car park to the front row</dd>
  <dt>If it rains</dt><dd>Moves to the lifeboat station hall</dd>
</dl>
<script>
  // The event details come from a second request.
  setTimeout(() => {
    document.querySelector('.hero h1').textContent = 'Harbourside Brass in the Park';
    document.querySelector('.blurb').textContent = 'Marches, film themes and a sea-shanty medley on the green, with the junior band playing the first half hour. Ice cream from the kiosk.';
  }, 600);
</script>
</body>
</html>`,
};
