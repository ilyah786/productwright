export default {
  title: 'Reply and view counts at the foot of a thread card sit in a 160 px box that does not wrap; long counts run on over the "Read thread" target beside them',
  viewport: { width: 412, height: 900 },
  state: 'A local-history forum list at the top, fully drawn; the second thread has six- and seven-figure counts.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] + a'],
  probe: async () => {
    const out = [];
    for (const counts of document.querySelectorAll('[data-fault]')) {
      const target = counts.nextElementSibling.getBoundingClientRect();
      const over = textRects(counts).reduce((s, r) => s + overlapArea(r, target), 0);
      const rs = textRects(counts), right = Math.max(...rs.map((r) => r.right)), top = Math.min(...rs.map((r) => r.top)), bottom = Math.max(...rs.map((r) => r.bottom));
      out.push({ counts: counts.textContent.trim(), overlapPx2: over, beyond: Math.round(Math.min(right - target.left, Math.min(bottom, target.bottom) - Math.max(top, target.top))) });
    }
    return { present: out.some((o) => o.overlapPx2 > 0), value: { beyondLimitPx: Math.max(...out.map((o) => o.beyond)), feet: out } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Threads · Overton Local History Forum</title>
<style>
  :root { color-scheme: light; }
  html { background: #f6f5f1; color: #24231f; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 22px; margin: 0 0 12px; }
  .thread { padding: 14px 16px; margin-bottom: 12px; background: #ffffff; border: 1px solid #dcd8cc; border-radius: 10px; }
  .thread h2 { font-size: 17px; margin: 0 0 8px; }
  .foot { display: flex; align-items: center; gap: 12px; ⟦¦flex-wrap: wrap;⟧ }
  .counts { ⟦width: 160px; flex: none;¦flex: 1 1 auto;⟧ white-space: nowrap; color: #55524a; }
  .foot a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; color: #ffffff; background: #3d5a80; border-radius: 6px; text-decoration: none; }
</style>
</head>
<body>
<h1>Recent threads</h1>
<div class="thread"><h2>Who ran the ferry before the bridge?</h2>
  <div class="foot"><span class="counts" data-fault>14 replies · 380 views</span><a href="#t1">Read thread</a></div></div>
<div class="thread"><h2>Photos of the 1953 flood, street by street</h2>
  <div class="foot"><span class="counts" data-fault>12,480 replies · 1,906,233 views</span><a href="#t2">Read thread</a></div></div>
<div class="thread"><h2>The old brickworks chimney</h2>
  <div class="foot"><span class="counts" data-fault>3 replies · 97 views</span><a href="#t3">Read thread</a></div></div>
</body>
</html>`,
};
