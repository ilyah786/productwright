export default {
  title: 'Eight section tabs in one clipped row on a 412 px phone: the last four tabs are past the right edge and nothing scrolls to them',
  viewport: { width: 412, height: 915 },
  state: 'A choir organiser\'s page with the first tab, "Overview", selected.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] [role=tab]'],
  probe: async () => {
    const tabs = [...document.querySelectorAll('[data-fault] [role=tab]')];
    const lost = tabs.filter((t) => unreachable(t).length).map((t) => t.textContent.trim());
    const list = document.querySelector('[data-fault]');
    const beyond = Math.round(getComputedStyle(list).flexWrap === 'wrap' ? Math.max(...tabs.map((t) => t.getBoundingClientRect().width)) - contentBox(list).width : Math.max(...tabs.map((t) => t.getBoundingClientRect().right)) - list.getBoundingClientRect().right);
    return { present: lost.length > 0, value: { beyondLimitPx: beyond, tabs: tabs.length, unreachableTabs: lost } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Spring concert · Larkfield Community Choir</title>
<style>
  :root { color-scheme: dark; }
  html { background: #16141a; color: #ece8f1; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  header { padding: 14px 16px 6px; }
  h1 { font-size: 21px; margin: 0; }
  .tabs { display: flex; gap: 4px; padding: 0 12px; border-bottom: 1px solid #36303f; ⟦overflow: hidden;¦flex-wrap: wrap;⟧ }
  .tabs button { flex: 0 0 auto; white-space: nowrap; min-height: 44px; padding: 0 14px; font: inherit; color: #ece8f1; background: none; border: 0; border-bottom: 3px solid transparent; }
  .tabs button[aria-selected="true"] { border-bottom-color: #c9a7ff; font-weight: 600; }
  section { padding: 16px; }
  .facts { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; }
  .facts dt { color: #c3bacf; }
  .facts dd { margin: 0; }
</style>
</head>
<body>
<header><h1>Spring concert</h1></header>
<div class="tabs" role="tablist" aria-label="Concert sections" data-fault>
  <button role="tab" aria-selected="true" aria-controls="panel">Overview</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Rehearsals</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Music</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Singers</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Seating</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Tickets</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Travel</button>
  <button role="tab" aria-selected="false" aria-controls="panel" tabindex="-1">Budget</button>
</div>
<section id="panel" role="tabpanel" aria-label="Overview">
  <dl class="facts">
    <dt>Date</dt><dd>Saturday 25 April, 19:30</dd>
    <dt>Venue</dt><dd>St Aldhelm's Hall</dd>
    <dt>Singers</dt><dd>46 confirmed, 5 to reply</dd>
    <dt>Programme</dt><dd>Folk songs of the north, arranged for four parts</dd>
  </dl>
</section>
</body>
</html>`,
};
