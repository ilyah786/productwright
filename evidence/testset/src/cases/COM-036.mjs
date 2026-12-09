export default {
  title: 'A recipe-search effect lists a match function, made new on every render, as its dependency; it sets the results each time, which renders again, so the page redraws every frame and never goes idle',
  viewport: { width: 1366, height: 768 },
  state: 'A cookery-club recipe search for "soup", measured from about 0.6 s after load for 1.5 s.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    await sleep(600);
    const a = await activity(1500);
    return { present: a.mutations > 10 && a.frames > 10, value: { ...a, windowMs: 1500 } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Recipes · Thursday Cookery Club</title>
<style>
  :root { color-scheme: light; }
  html { background: #fffdf9; color: #2a2522; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; }
  h1 { font-size: 26px; margin: 0 0 12px; }
  label { display: block; margin-bottom: 4px; }
  input { min-height: 44px; width: 320px; padding: 0 10px; font: inherit; border: 1px solid #8c817a; border-radius: 6px; }
  #results h2 { font-size: 19px; margin: 20px 0 8px; }
  #results li { margin: 6px 0; }
  @media (max-width: 700px) { body { padding: 24px 16px; } input { width: 100%; box-sizing: border-box; } }
</style>
</head>
<body>
<h1>Recipes</h1>
<label for="q">Search by ingredient or dish</label>
<input id="q" value="soup">
<div id="results" data-fault></div>
<script>
  const recipes = [
    { name: 'Leek and potato soup', tags: ['soup', 'leek'] }, { name: 'Roast squash soup', tags: ['soup', 'squash'] },
    { name: 'Lentil dhal', tags: ['lentil'] }, { name: 'Pea and mint soup', tags: ['soup', 'pea'] }, { name: 'Apple crumble', tags: ['apple'] },
  ];
  const root = document.getElementById('results');
  const state = { query: 'soup', results: [] };
  let lastDeps = null, queued = false;
  function setState(patch) { Object.assign(state, patch); if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } }
  function useEffect(deps, fn) {
    const changed = !lastDeps || deps.length !== lastDeps.length || deps.some((d, i) => d !== lastDeps[i]);
    lastDeps = deps; if (changed) Promise.resolve().then(fn);
  }
  function render() {
    root.innerHTML = '<h2>' + state.results.length + ' recipes for "' + state.query + '"</h2><ul>' + state.results.map((r) => '<li>' + r.name + '</li>').join('') + '</ul>';
    const matches = (r) => r.tags.includes(state.query);
    useEffect(⟦[matches]¦[state.query]⟧, () => setState({ results: recipes.filter(matches) }));
  }
  render();
</script>
</body>
</html>`,
};
