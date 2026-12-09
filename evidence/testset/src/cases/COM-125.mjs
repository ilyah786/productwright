export default {
  title: 'Five kinds of control on one booking form (link, text field, select, button, icon button) are 30 to 40 px high: over the 24 px minimum, under the 44 px house target',
  viewport: { width: 390, height: 844 },
  state: 'A library events booking form at the top, with nothing filled in.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const all = [...document.querySelectorAll('[data-fault]')].map((el) => { const r = el.getBoundingClientRect(); return { el: el.tagName.toLowerCase() + (el.type ? ':' + el.type : ''), w: Math.round(r.width), h: Math.round(r.height) }; });
    const between = all.filter((c) => Math.min(c.w, c.h) < 44 && Math.min(c.w, c.h) >= 24);
    const kinds = new Set(between.map((c) => c.el)).size;
    return { present: kinds >= 2, value: { kindsUnder44: kinds, controls: all } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Book a place · Weavers Hill Library events</title>
<style>
  :root { color-scheme: light; --tap: ⟦0px¦44px⟧; }
  html { background: #ffffff; color: #20242a; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 23px; margin: 0 0 4px; }
  .when { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
  .when a { display: inline-flex; align-items: center; height: 32px; min-height: var(--tap); padding: 0 6px; color: #1f4f8a; }
  label { display: block; margin: 12px 0 4px; }
  input, select { box-sizing: border-box; width: 100%; height: 34px; min-height: var(--tap); padding: 0 8px; font: inherit; border: 1px solid #727a85; border-radius: 6px; background: #ffffff; color: #20242a; }
  input { height: 30px; }
  .row { display: flex; align-items: center; gap: 10px; margin-top: 16px; }
  .add { height: 36px; min-height: var(--tap); padding: 0 14px; font: inherit; color: #ffffff; background: #2a5d8f; border: 0; border-radius: 6px; }
  .info { width: 40px; height: 40px; min-width: var(--tap); min-height: var(--tap); display: grid; place-items: center; border: 1px solid #727a85; border-radius: 50%; background: #ffffff; }
</style>
</head>
<body>
<h1>Family storytelling morning</h1>
<div class="when"><span>Saturday 14 March, 10:30</span><a href="#dates" data-fault>Change date</a></div>
<label for="name">Name for the booking</label>
<input id="name" autocomplete="name" data-fault>
<label for="kids">Children coming</label>
<select id="kids" data-fault><option>1</option><option>2</option><option>3</option><option>4</option></select>
<div class="row">
  <button class="add" type="button" data-fault>Add a grown-up</button>
  <button class="info" type="button" aria-label="About this event" data-fault><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="4" r="1.6" fill="#20242a"/><rect x="7.8" y="7" width="2.4" height="8" fill="#20242a"/></svg></button>
</div>
<p id="dates">Places are free. Please cancel if you cannot come so someone else can.</p>
</body>
</html>`,
};
