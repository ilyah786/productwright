export default {
  title: 'A pool-notice card fetched 700 ms after load is inserted above the lane-booking list that came in the first markup and pushes the whole list down about 170 px',
  viewport: { width: 414, height: 896 },
  state: 'A swimming-pool booking page from load until the notice card has arrived.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '.lanes'],
  probe: async () => {
    const s = await layoutShift(1600);
    const card = document.querySelector('[data-fault] .notice');
    return { present: s.total >= 0.05, value: { layoutShift: s.total, shifts: s.count, noticeArrived: !!card } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lane bookings · Millbrook Lido</title>
<style>
  :root { color-scheme: light; }
  html { background: #f4f8fb; color: #1b2733; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 23px; margin: 0 0 12px; }
  .slot { ⟦¦height: 160px; margin-bottom: 12px;⟧ }
  .notice { box-sizing: border-box; height: 160px; ⟦margin-bottom: 12px;¦⟧ padding: 14px 16px; background: #fff6dc; border: 1px solid #e3cf8f; border-radius: 10px; }
  .notice h2 { font-size: 17px; margin: 0 0 4px; }
  .notice p { margin: 0; }
  .lanes { list-style: none; margin: 0; padding: 0; }
  .lanes li { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; margin-bottom: 8px; background: #ffffff; border: 1px solid #d5e0ea; border-radius: 8px; }
  .lanes button { min-height: 44px; padding: 0 14px; font: inherit; color: #ffffff; background: #1f5f8b; border: 0; border-radius: 6px; }
</style>
</head>
<body>
<h1>Book a lane</h1>
<div class="slot" data-fault></div>
<ul class="lanes">
  <li><span>Lane 1 · slow · 07:00</span><button type="button">Book</button></li>
  <li><span>Lane 2 · medium · 07:00</span><button type="button">Book</button></li>
  <li><span>Lane 4 · fast · 07:30</span><button type="button">Book</button></li>
  <li><span>Lane 5 · medium · 08:00</span><button type="button">Book</button></li>
  <li><span>Lane 1 · slow · 08:30</span><button type="button">Book</button></li>
  <li><span>Lane 2 · aqua jog · 09:00</span><button type="button">Book</button></li>
</ul>
<script>
  // The notice comes from a separate request that answers about 700 ms after the page is drawn.
  setTimeout(() => {
    document.querySelector('.slot').innerHTML = '<div class="notice"><h2>Lane 3 closed this week</h2><p>The lane rope is being replaced. Lanes 2 and 4 stay open.</p><p>Early swims start at 06:30 as usual.</p></div>';
  }, 700);
</script>
</body>
</html>`,
};
