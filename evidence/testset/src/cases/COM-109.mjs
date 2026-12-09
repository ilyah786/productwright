export default {
  title: 'Four equal tabs on a 320 px screen are 80 px wide and allowed to break anywhere, so the longest label, "Standings", wraps in the middle of the word',
  viewport: { width: 320, height: 568 },
  state: 'A youth football club page with the "Games" tab selected.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] [role=tab]'],
  probe: async () => {
    const tabs = [...document.querySelectorAll('[data-fault] [role=tab]')];
    const broken = tabs.map((t) => ({ label: t.textContent.trim(), split: midWordBreaks(t), width: Math.round(t.getBoundingClientRect().width) })).filter((t) => t.split.length);
    const list = document.querySelector('[data-fault]');
    const beyond = Math.round(Math.max(...tabs.map((t) => getComputedStyle(t).whiteSpace === 'nowrap' ? t.getBoundingClientRect().width - contentBox(list).width : widestWord(t) - contentBox(t).width)));
    return { present: broken.length > 0, value: { beyondLimitPx: beyond, brokenTabs: broken } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Under-11s · Riverside Rovers Youth FC</title>
<style>
  :root { color-scheme: light; }
  html { background: #ffffff; color: #1d2430; font: 15px/1.4 system-ui, sans-serif; }
  body { margin: 0; }
  h1 { font-size: 21px; margin: 0; padding: 12px 16px 8px; }
  .tabs { display: flex; border-bottom: 1px solid #ccd3dd; ⟦¦flex-wrap: wrap;⟧ }
  .tabs button { ⟦flex: 1 1 0; min-width: 0; overflow-wrap: anywhere;¦flex: 1 0 auto; white-space: nowrap;⟧ min-height: 48px; padding: 4px 12px; font: inherit; font-size: 16px; color: #1d2430; background: none; border: 0; border-bottom: 3px solid transparent; }
  .tabs button[aria-selected="true"] { border-bottom-color: #1f6f43; font-weight: 700; }
  section { padding: 12px 16px; }
  .match { padding: 10px 0; border-bottom: 1px solid #e3e7ed; }
</style>
</head>
<body>
<h1>Under-11s</h1>
<div class="tabs" role="tablist" aria-label="Team" data-fault>
  <button role="tab" aria-selected="true" aria-controls="panel">Games</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">News</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Standings</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Team</button>
</div>
<section id="panel" role="tabpanel" aria-label="Games">
  <div class="match">Sat 9 May · away at Kingsmead Colts · 10:00</div>
  <div class="match">Sat 16 May · home to Hollybush United · 10:30</div>
  <div class="match">Sat 23 May · cup, home to Abbey Park · 11:00</div>
</section>
</body>
</html>`,
};
