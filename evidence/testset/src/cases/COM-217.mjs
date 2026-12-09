export default {
  title: 'Previous and Next buttons sit above a mural picture that, on a 360 px phone, starts below the bottom of the screen, so pressing Next changes a picture the visitor cannot see',
  viewport: { width: 360, height: 640 },
  state: 'A mural-project gallery at the top; the probe presses Next once and looks at the picture.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '.controls button'],
  probe: async () => {
    const pic = document.querySelector('[data-fault]');
    const next = [...document.querySelectorAll('.controls button')].find((b) => /next/i.test(b.textContent));
    const before = pic.getAttribute('aria-label');
    const nb = next.getBoundingClientRect();
    next.click(); await sleep(100);
    const changed = pic.getAttribute('aria-label') !== before;
    const r = pic.getBoundingClientRect();
    const seen = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
    return { present: changed && nb.bottom <= innerHeight && seen < 0.25, value: { beyondLimitPx: Math.round(Math.min(r.top - (innerHeight - 0.25 * r.height), innerHeight - nb.bottom)), pictureChanged: changed, pictureTop: Math.round(r.top), viewportHeight: innerHeight, shareOfPictureOnScreen: Math.round(seen * 100) / 100 } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gallery · Wharf Street Mural Project</title>
<style>
  :root { color-scheme: light; }
  html { background: #fefcf6; color: #24211d; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; display: flex; flex-direction: column; }
  h1 { font-size: 22px; margin: 0 0 6px; }
  .intro { margin: 0 0 12px; }
  .controls { display: flex; gap: 10px; margin-bottom: 12px; }
  .controls button { flex: 1; min-height: 44px; font: inherit; color: #ffffff; background: #6b3b8c; border: 0; border-radius: 8px; }
  .notes { margin: 0 0 12px; }
  .notes li { margin-bottom: 6px; }
  figure { margin: 0 0 12px; ⟦¦order: -1;⟧ }
  ⟦¦h1, .intro { order: -2; }⟧
  figure svg { display: block; width: 100%; height: auto; border-radius: 10px; }
  figcaption { margin-top: 4px; }
</style>
</head>
<body>
<h1>Wharf Street mural</h1>
<p class="intro">Six panels painted by neighbours over the summer, along the old warehouse wall.</p>
<div class="controls"><button type="button">Previous</button><button type="button">Next</button></div>
<ul class="notes">
  <li>Each panel is 4 metres wide and took about two weekends.</li>
  <li>The paint is a mineral silicate that should last twenty years.</li>
  <li>Panel 4 was designed by pupils from Wharf Street Primary.</li>
  <li>The wall is lit until 22:00 from April to September.</li>
  <li>Guided walks along the wall leave from the ferry steps on the first Sunday of each month.</li>
  <li>Paint donated by two local suppliers; brushes and rollers came from the tool share.</li>
  <li>If you see damage, tell the community centre rather than painting over it.</li>
  <li>A seventh panel is planned for next summer; ideas go in the box at the library.</li>
</ul>
<figure>
  <svg viewBox="0 0 320 200" role="img" aria-label="Panel 1 of 6: boats on the river" data-fault>
    <rect width="320" height="200" fill="#bfe0f2"/><rect y="130" width="320" height="70" fill="#3d7ea6"/>
    <path id="shape" d="M70 130 L130 130 L120 145 L80 145 Z" fill="#8c4a2f"/>
  </svg>
  <figcaption>Panel <span id="n">1</span> of 6</figcaption>
</figure>
<script>
  const panels = [['boats on the river', '#bfe0f2'], ['the old crane', '#f2dfbf'], ['market day', '#d9f2bf'], ['pupils\' fish', '#f2c4bf'], ['night lights', '#4a4f7a'], ['swans', '#e6e6f2']];
  let i = 0;
  const svg = document.querySelector('figure svg');
  function show() { svg.setAttribute('aria-label', 'Panel ' + (i + 1) + ' of 6: ' + panels[i][0]); svg.querySelector('rect').setAttribute('fill', panels[i][1]); document.getElementById('n').textContent = i + 1; }
  const [prev, next] = document.querySelectorAll('.controls button');
  prev.addEventListener('click', () => { i = (i + 5) % 6; show(); });
  next.addEventListener('click', () => { i = (i + 1) % 6; show(); });
</script>
</body>
</html>`,
};
