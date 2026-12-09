export default {
  title: 'The "Sign in" text link in a phone top bar is only 16 px tall (14 px text on a 16 px line, no padding), far under a 44 px touch target',
  viewport: { width: 390, height: 844 },
  state: 'A repair-café page at the top, signed out.',
  axeRules: [],
  axeRulesOnFixed: ['region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const r = document.querySelector('[data-fault]').getBoundingClientRect();
    return { present: r.height < 44 || r.width < 44, value: { width: Math.round(r.width), height: Math.round(r.height) } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Repair café · Fixit Saturdays</title>
<style>
  :root { color-scheme: light; }
  html { background: #fffdfa; color: #262321; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  .top { display: flex; align-items: center; gap: 8px; padding: 6px 12px; background: #ffffff; border-bottom: 1px solid #e3ddd4; }
  .brand { font-weight: 700; margin-right: auto; }
  .icon-btn { width: 44px; height: 44px; display: grid; place-items: center; background: none; border: 1px solid #b9b1a6; border-radius: 6px; }
  .signin { color: #1f4f8a; font-size: 14px; ⟦line-height: 16px;¦display: inline-flex; align-items: center; min-height: 44px; padding: 0 8px;⟧ }
  main { padding: 16px; }
  h1 { font-size: 23px; margin: 0 0 8px; }
</style>
</head>
<body>
<div class="top">
  <span class="brand">Fixit Saturdays</span>
  <button class="icon-btn" type="button" aria-label="Search"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="#262321" stroke-width="2"/><path d="M13 13 L18 18" stroke="#262321" stroke-width="2"/></svg></button>
  <a class="signin" href="#signin" data-fault>Sign in</a>
</div>
<main>
  <h1>Bring it, we'll help you fix it</h1>
  <p>Toasters, lamps, bikes, jumpers with holes. Volunteers with tools and patience, every second Saturday at the scout hut.</p>
  <p id="signin">Signed-in members can book a slot with a particular fixer.</p>
</main>
</body>
</html>`,
};
