export default {
  title: 'Plot tiles are placed absolutely on a plan fixed at 220 px high; the third row of tiles hangs below it and covers the heading and text of the next section',
  viewport: { width: 1280, height: 720 },
  state: 'A community-garden admin page showing the plot plan and, under it, the waiting-list section.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '.waiting h2', '.waiting p'],
  probe: async () => {
    const plan = document.querySelector('[data-fault]');
    const tiles = [...plan.querySelectorAll('.tile')];
    const covered = [];
    for (const el of document.querySelectorAll('.waiting h2, .waiting p')) {
      for (const r of textRects(el)) {
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (hit && tiles.some((t) => t === hit || t.contains(hit))) { covered.push(el.tagName.toLowerCase() + ': ' + el.textContent.trim().slice(0, 30)); break; }
      }
    }
    const pb = plan.getBoundingClientRect();
    const below = tiles.filter((t) => t.getBoundingClientRect().bottom > pb.bottom + 1).length;
    const textTop = Math.min(...[...document.querySelectorAll('.waiting h2, .waiting p')].flatMap((el) => textRects(el).map((r) => r.top)));
    const beyond = Math.round(Math.max(...tiles.map((t) => t.getBoundingClientRect().bottom)) - textTop);
    return { present: covered.length > 0, value: { beyondLimitPx: beyond, planHeight: Math.round(pb.height), tilesBelowPlan: below, coveredText: covered } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plot plan · Hazel Lane Community Garden</title>
<style>
  :root { color-scheme: dark; }
  html { background: #161816; color: #ecefe9; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 20px 40px; }
  h1 { font-size: 24px; margin: 0 0 12px; }
  h2 { font-size: 19px; margin: 0 0 6px; }
  .plan { position: relative; height: ⟦220px¦324px⟧; max-width: 760px; background: #1f251f; border: 1px solid #364036; border-radius: 8px; }
  .tile { position: absolute; width: 168px; height: 88px; border-radius: 6px; background: #35523a; color: #f1f6ef; padding: 8px 10px; box-sizing: border-box; }
  .tile.taken { background: #5a4630; }
  .tile b { display: block; }
  .waiting { margin-top: 16px; max-width: 760px; }
  @media (max-width: 700px) { body { padding: 20px 16px; } .plan { height: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; padding: 8px; } .tile { position: static; width: auto; } }
</style>
</head>
<body>
<h1>Plot plan</h1>
<div class="plan" role="group" aria-label="Plan of nine plots in three rows" data-fault>
  <div class="tile" style="left: 12px; top: 12px"><b>Plot 1</b>Free</div>
  <div class="tile taken" style="left: 192px; top: 12px"><b>Plot 2</b>Ahmed</div>
  <div class="tile" style="left: 372px; top: 12px"><b>Plot 3</b>Free</div>
  <div class="tile taken" style="left: 12px; top: 116px"><b>Plot 4</b>Lindsay</div>
  <div class="tile taken" style="left: 192px; top: 116px"><b>Plot 5</b>Okonjo</div>
  <div class="tile" style="left: 372px; top: 116px"><b>Plot 6</b>Free</div>
  <div class="tile taken" style="left: 12px; top: 220px"><b>Plot 7</b>Marsh</div>
  <div class="tile taken" style="left: 192px; top: 220px"><b>Plot 8</b>Ferreira</div>
  <div class="tile taken" style="left: 372px; top: 220px"><b>Plot 9</b>Quinn</div>
</div>
<section class="waiting">
  <h2>Waiting list</h2>
  <p>Six households are waiting for a plot. Offers go out in the order people joined, starting with the Brennans.</p>
  <p>Plots that are not dug by the end of May are offered to the next household.</p>
</section>
</body>
</html>`,
};
