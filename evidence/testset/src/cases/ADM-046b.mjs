export default {
  title: 'A dialog centred with position: fixed and a translate is about 1,000 px tall on a 740 px phone screen: its heading is above the top edge, its "Accept" button below the bottom, and the page behind is locked',
  viewport: { width: 360, height: 740 },
  state: 'An allotment-society page with the "Plot rules" dialog built already open and page scrolling locked behind it.',
  axeRules: [],
  axeRulesOnFixed: ['region'],
  selectors: ['[data-fault]', '[data-fault] h2', '[data-fault] .primary'],
  probe: async () => {
    const dlg = document.querySelector('[data-fault]');
    const parts = { heading: dlg.querySelector('h2'), primaryButton: dlg.querySelector('.primary') };
    const lost = {};
    for (const [k, el] of Object.entries(parts)) { const u = unreachable(el); if (u.length) lost[k] = { off: u, box: box(el) }; }
    return { present: Object.keys(lost).length > 0, value: { dialogHeight: Math.round(dlg.getBoundingClientRect().height), viewportHeight: innerHeight, unreachable: lost } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plot rules · Wyre Bank Allotments</title>
<style>
  :root { color-scheme: dark; }
  html { background: #121513; color: #e7ece6; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; overflow: hidden; height: 100vh; box-sizing: border-box; }
  .scrim { position: fixed; inset: 0; background: rgba(0, 0, 0, .7); }
  .dialog { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: calc(100% - 32px); box-sizing: border-box;
            background: #1d221e; border: 1px solid #3a443b; border-radius: 10px;
            ⟦¦max-height: calc(100vh - 32px); display: flex; flex-direction: column;⟧ }
  .dialog h2 { margin: 0; padding: 16px 16px 8px; font-size: 19px; }
  .rules { padding: 0 16px; ⟦¦overflow-y: auto; flex: 1 1 auto; min-height: 0;⟧ }
  .rules p { margin: 0 0 12px; }
  .row { display: flex; gap: 10px; padding: 12px 16px 16px; border-top: 1px solid #3a443b; }
  button { min-height: 44px; flex: 1; font: inherit; border-radius: 6px; border: 1px solid #5b685c; background: #262d27; color: #e7ece6; }
  button.primary { background: #a7d8a9; border-color: #a7d8a9; color: #0f2411; }
</style>
</head>
<body>
<h1>Your plot</h1>
<p>Plot 14, half size. Rent is due on 1 October.</p>
<div class="scrim"></div>
<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="rules-title" data-fault>
  <h2 id="rules-title">Plot rules</h2>
  <div class="rules" role="region" aria-label="Rules" tabindex="0">
    <p>1. Keep at least three quarters of the plot in cultivation from April to September.</p>
    <p>2. Paths between plots stay clear and are mown by the plot holders on either side.</p>
    <p>3. No bonfires between 1 May and 30 September. Outside those months, only after 17:00 and never on Sundays.</p>
    <p>4. Hosepipes are allowed only at the two marked taps and must not be left running.</p>
    <p>5. Sheds may be no taller than 2 metres and need the committee's approval before they are built.</p>
    <p>6. Ponds must have a fence or a fixed grid over them.</p>
    <p>7. Chickens are allowed on full plots only, with a maximum of six birds and no cockerels.</p>
    <p>8. Rubbish, glass and carpet are taken home, not left on the plot or in the hedges.</p>
    <p>9. Dogs stay on a lead and off other people's plots.</p>
    <p>10. The committee walks the site in June and September. Plots that are not being worked get a letter, then a second letter, then a notice to quit.</p>
    <p>11. Sub-letting a plot, or sharing it without telling the secretary, is not allowed.</p>
    <p>12. Rent increases are agreed at the annual meeting in November and apply from the next October.</p>
  </div>
  <div class="row">
    <button type="button">Later</button>
    <button type="button" class="primary">Accept rules</button>
  </div>
</div>
</body>
</html>`,
};
