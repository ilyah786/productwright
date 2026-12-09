export default {
  title: 'A catalogue page for book number 48213, which does not exist, unmounts and remounts itself every 250 ms behind a loading spinner and never settles',
  viewport: { width: 1280, height: 800 },
  state: 'A library catalogue record page opened for a record number that is not in the catalogue, measured from about one second after load.',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]'],
  probe: async () => {
    await sleep(900);
    const a = await activity(1500);
    const spinner = document.querySelector('[data-fault] [role=status]');
    return { present: a.mutations > 2 && a.timers > 2, value: { ...a, windowMs: 1500, spinnerShown: !!spinner } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Catalogue record · Ashgrove Public Library</title>
<style>
  :root { color-scheme: light; }
  html { background: #fbfaf7; color: #22252a; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  header { display: flex; align-items: center; gap: 24px; padding: 0 40px; height: 64px; background: #ffffff; border-bottom: 1px solid #dedad2; }
  header a { display: inline-flex; align-items: center; min-height: 44px; color: #1d4f91; }
  main { padding: 32px 40px; max-width: 760px; }
  #record { min-height: 240px; }
  .spinner { width: 40px; height: 40px; border-radius: 50%; border: 4px solid #d2d8e2; border-top-color: #1d4f91; animation: spin .8s linear infinite; }
  @keyframes spin { to { transform: rotate(1turn); } }
  #record a { display: inline-flex; align-items: center; min-height: 44px; color: #1d4f91; }
  footer { padding: 16px 40px; border-top: 1px solid #dedad2; }
</style>
</head>
<body>
<header><strong>Ashgrove Public Library</strong><a href="#search">Search the catalogue</a></header>
<main>
  <h1>Catalogue record</h1>
  <div id="record" data-fault></div>
</main>
<footer>Open Monday to Saturday, 09:00–18:00.</footer>
<script>
  const records = { '10422': { title: 'The Salt Road', author: 'Ilse Varga' }, '10423': { title: 'A Year of Hedges', author: 'Tom Ashby' } };
  const id = '48213';
  const root = document.getElementById('record');
  function render(rec) { root.innerHTML = '<h2>' + rec.title + '</h2><p>' + rec.author + '</p>'; }
  function mount() {
    root.innerHTML = '<div class="spinner" role="status" aria-label="Loading record"></div>';
    setTimeout(() => {
      const rec = records[id];
      ⟦if (!rec) { mount(); return; }¦if (!rec) { root.innerHTML = '<h2>No book with number ' + id + '</h2><p>It may have been withdrawn, or the number may be mistyped.</p><a href="#search">Back to search</a>'; return; }⟧
      render(rec);
    }, 250);
  }
  mount();
</script>
</body>
</html>`,
};
