export default {
  title: 'The "Delete list" item in an open menu is coral red #f28b82 on the menu\'s #fff8f6 surface, about 2.3:1',
  viewport: { width: 1440, height: 900 },
  state: 'A shared shopping-list page with the list\'s "More" menu built already open.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const c = contrastOf(document.querySelector('[data-fault]'));
    return { present: c.ratio < 4.5, value: c };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Weekend shop · Flat 3 lists</title>
<style>
  :root { color-scheme: light; }
  html { background: #ffffff; color: #262626; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 56px; }
  .head { display: flex; align-items: center; gap: 16px; position: relative; max-width: 640px; }
  h1 { font-size: 27px; margin: 0; margin-right: auto; }
  .more { min-height: 44px; padding: 0 14px; font: inherit; background: #ffffff; color: #262626; border: 1px solid #8a8a8a; border-radius: 6px; }
  .menu { position: absolute; right: 0; top: 52px; width: 220px; margin: 0; padding: 6px; list-style: none; background: #fff8f6; border: 1px solid #e8d6d1; border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, .12); }
  .menu button { display: block; width: 100%; min-height: 44px; padding: 0 12px; text-align: left; font: inherit; color: #262626; background: none; border: 0; border-radius: 6px; }
  .menu .danger { color: ⟦#f28b82¦#b3261e⟧; }
  .items { list-style: none; padding: 0; max-width: 640px; }
  .items li { padding: 10px 0; border-bottom: 1px solid #e4e4e4; }
</style>
</head>
<body>
<div class="head">
  <h1>Weekend shop</h1>
  <button class="more" type="button" aria-haspopup="menu" aria-expanded="true" aria-controls="list-menu">More</button>
  <ul class="menu" id="list-menu" role="menu" aria-label="List options">
    <li role="none"><button role="menuitem" type="button">Rename list</button></li>
    <li role="none"><button role="menuitem" type="button">Share with flatmates</button></li>
    <li role="none"><button role="menuitem" type="button">Untick everything</button></li>
    <li role="none"><button role="menuitem" type="button" class="danger" data-fault>Delete list</button></li>
  </ul>
</div>
<ul class="items">
  <li>Oat milk, two cartons</li><li>Washing-up liquid</li><li>Lemons</li><li>Bread for Sunday</li><li>Bin bags</li>
</ul>
</body>
</html>`,
};
