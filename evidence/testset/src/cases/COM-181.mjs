export default {
  title: 'A questions card fixed at 300 px clips its answers: the last two answers sit behind its own absolutely placed footer and the long kiln answer is cut off mid-sentence',
  viewport: { width: 1280, height: 720 },
  state: 'A pottery-studio page, fully drawn, with the questions card in the right column.',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]', '[data-fault] dd'],
  probe: async () => {
    const card = document.querySelector('[data-fault]');
    const foot = card.querySelector('.card-foot').getBoundingClientRect(), c = card.getBoundingClientRect();
    const hidden = [...card.querySelectorAll('dt, dd')].filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > Math.min(foot.top, c.bottom) + 1; }).map((el) => el.textContent.trim().slice(0, 30));
    const beyond = Math.round(Math.max(...[...card.querySelectorAll('dt, dd')].map((el) => el.getBoundingClientRect().bottom - Math.min(foot.top, c.bottom))));
    return { present: hidden.length > 0, value: { beyondLimitPx: beyond, cardHeight: Math.round(c.height), footerTop: Math.round(foot.top - c.top), hiddenOrCut: hidden } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Open studio · Kiln Yard Pottery</title>
<style>
  :root { color-scheme: light; }
  html { background: #fbf8f4; color: #2a2521; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; display: grid; grid-template-columns: 1fr 380px; gap: 40px; align-items: start; }
  h1 { font-size: 27px; margin: 0 0 8px; }
  .card { position: relative; ⟦height: 300px; overflow: hidden;¦⟧ padding: 16px 18px ⟦64px¦16px⟧; box-sizing: border-box; background: #ffffff; border: 1px solid #e0d6ca; border-radius: 12px; }
  .card h2 { font-size: 18px; margin: 0 0 8px; }
  dl { margin: 0; }
  dt { font-weight: 700; margin-top: 8px; }
  dd { margin: 0; }
  .card-foot { ⟦position: absolute; left: 0; right: 0; bottom: 0;¦margin: 16px -18px -16px;⟧ padding: 0 18px; height: 56px; display: flex; align-items: center; background: #f4ede5; border-top: 1px solid #e0d6ca; border-radius: 0 0 12px 12px; }
  .card-foot a { display: inline-flex; align-items: center; min-height: 44px; color: #7a3410; }
  @media (max-width: 700px) { body { grid-template-columns: minmax(0, 1fr); padding: 24px 16px; gap: 24px; } }
</style>
</head>
<body>
<main>
  <h1>Open studio evenings</h1>
  <p>Thursdays from 18:00 to 21:00. Wheels, tools, glazes and a shelf for your work are included in the evening fee.</p>
  <p>New potters start with a short safety talk and a guided first throw.</p>
</main>
<aside class="card" aria-labelledby="faq" data-fault>
  <h2 id="faq">Questions</h2>
  <dl>
    <dt>Do I need to book?</dt><dd>Yes, there are eight wheels.</dd>
    <dt>When is my work fired?</dt><dd>Bisque firings are on Mondays and glaze firings every second Wednesday, so allow three weeks from throwing to collecting, longer before the Christmas market.</dd>
    <dt>Can I bring my own clay?</dt><dd>Only stoneware that fires to 1260 °C.</dd>
    <dt>Is there parking?</dt><dd>Two spaces in the yard, more on Mill Lane.</dd>
  </dl>
  <div class="card-foot"><a href="#ask">Ask something else</a></div>
</aside>
</body>
</html>`,
};
