export default {
  title: 'A centred finishing time sits about 16 px right of the screen\'s centre on a 390 px phone, because its column has a 40 px margin on the left and only 8 px on the right',
  viewport: { width: 390, height: 844 },
  state: 'A running-group results page at the top, fully drawn.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const out = [...document.querySelectorAll('[data-fault]')].map((el) => {
      const rs = textRects(el); const left = Math.min(...rs.map((r) => r.left)), right = Math.max(...rs.map((r) => r.right));
      return { text: el.textContent.trim().slice(0, 24), offsetFromScreenCentre: Math.round(((left + right) / 2 - innerWidth / 2) * 10) / 10 };
    });
    return { present: out.some((o) => Math.abs(o.offsetFromScreenCentre) > 4), value: { items: out } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Your result · Riverside 5k Running Group</title>
<style>
  :root { color-scheme: dark; }
  html { background: #121417; color: #e8eaee; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px 0; }
  .col { margin: 0 ⟦8px 0 40px¦24px⟧; }
  .result { text-align: center; padding: 20px 12px; background: #1c2026; border-radius: 12px; }
  .result h1 { font-size: 20px; margin: 0 0 4px; }
  .time { font-size: 40px; font-weight: 700; margin: 0; font-variant-numeric: tabular-nums; }
  .pos { margin: 4px 0 0; }
  .splits { list-style: none; padding: 0; margin: 16px 0 0; }
  .splits li { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #2e333b; }
</style>
</head>
<body>
<div class="col">
  <section class="result">
    <h1 data-fault>Your time on Saturday</h1>
    <p class="time" data-fault>24:51</p>
    <p class="pos" data-fault>38th of 112 · a new best</p>
  </section>
  <ul class="splits">
    <li><span>First kilometre</span><span>4:42</span></li>
    <li><span>Halfway</span><span>12:20</span></li>
    <li><span>Last kilometre</span><span>4:58</span></li>
  </ul>
</div>
</body>
</html>`,
};
