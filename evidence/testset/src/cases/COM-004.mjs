export default {
  title: 'A "tap to see more" hint fades to opacity 0 after load but keeps taking pointer events, so it still sits over the "Change order" and "Delivery times" anchors',
  viewport: { width: 393, height: 852 },
  state: 'A bakery order page about one second after load, when the hint has finished fading out.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '.foot-go'],
  probe: async () => {
    await sleep(900);
    const layer = document.querySelector('[data-fault]');
    const anchors = [...document.querySelectorAll('.foot-go')];
    const covered = anchors.filter((a) => { const t = coveredBy(a); return t && (t === layer || layer.contains(t)); }).map((a) => a.textContent.trim());
    const cs = getComputedStyle(layer);
    return { present: covered.length > 0, value: { layerOpacity: cs.opacity, pointerEvents: cs.pointerEvents, layerVisibility: cs.visibility, coveredAnchors: covered } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Your order · Rye &amp; Crumb Bakery</title>
<style>
  :root { color-scheme: dark; }
  html { background: #17130f; color: #f1ebe4; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 23px; margin: 0 0 12px; }
  .item { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #3a3029; }
  .total { font-weight: 700; }
  .foot-bar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; gap: 12px; justify-content: center; padding: 16px; background: #221c17; border-top: 1px solid #3a3029; }
  .foot-go { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; color: #ffc98e; }
  .hint { position: fixed; left: 0; right: 0; bottom: 0; height: 180px; display: grid; place-items: center;
          background: rgba(23, 19, 15, .94); color: #f1ebe4; transition: opacity .25s; }
  .hint.done { opacity: 0; ⟦¦visibility: hidden;⟧ }
</style>
</head>
<body>
<h1>Your order for Saturday</h1>
<div class="item"><span>Sourdough loaf, large</span><span>£4.20</span></div>
<div class="item"><span>Cardamom buns, four</span><span>£6.00</span></div>
<div class="item"><span>Rye crackers</span><span>£3.10</span></div>
<div class="item total"><span>Total</span><span>£13.30</span></div>
<p>Collect from the shop between 08:00 and 12:00.</p>
<div class="foot-bar">
  <a class="foot-go" href="#change">Change order</a>
  <a class="foot-go" href="#times">Delivery times</a>
</div>
<div class="hint" data-fault><p>Tap an item to see more</p></div>
<script>
  setTimeout(() => document.querySelector('.hint').classList.add('done'), 300);
</script>
</body>
</html>`,
};
