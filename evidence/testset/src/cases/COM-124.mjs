export default {
  title: 'A white play icon on a round amber button (#f2b84b) has about 1.8:1 contrast with the fill, under the 3:1 needed for a meaningful graphic',
  viewport: { width: 414, height: 896 },
  state: 'A community-radio episode page at the top, not playing.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] svg'],
  probe: async () => {
    const btn = document.querySelector('[data-fault]');
    const shape = btn.querySelector('svg path');
    const c = contrastOf(btn, getComputedStyle(shape).fill);
    return { present: c.ratio < 3, value: { iconOnFill: c.ratio, icon: c.fg, fill: c.bg } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Episode 41 · Low Marsh Community Radio</title>
<style>
  :root { color-scheme: light; }
  html { background: #fffcf6; color: #29241c; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  .meta { color: #5c5345; margin: 0 0 16px; }
  .player { display: flex; align-items: center; gap: 14px; padding: 12px; background: #ffffff; border: 1px solid #e6dcc8; border-radius: 12px; }
  .play { width: 56px; height: 56px; border-radius: 50%; border: 0; background: #f2b84b; display: grid; place-items: center; flex: none; }
  .play path { fill: ⟦#ffffff¦#3a2600⟧; }
</style>
</head>
<body>
<h1>Episode 41: The eel fishers</h1>
<p class="meta">42 minutes · first broadcast 3 March</p>
<div class="player">
  <button class="play" type="button" aria-label="Play episode" data-fault><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 L20 12 L7 20 Z"/></svg></button>
  <span>Play the episode</span>
</div>
<p>Two families still set eel traps on the river. We went out with them at dawn and talked about nets, tides and what has changed in fifty years.</p>
</body>
</html>`,
};
