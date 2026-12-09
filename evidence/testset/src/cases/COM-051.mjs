export default {
  title: 'A plant-record page has the right title in the browser tab, "Ginkgo biloba", but its content area stays empty because the script looks the record up by a number while the records are keyed by text',
  viewport: { width: 1280, height: 800 },
  state: 'A botanic-garden plant record page after load.',
  axeRules: ['page-has-heading-one'],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]'],
  probe: async () => {
    await sleep(300);
    const area = document.querySelector('[data-fault]');
    const text = area.innerText.trim();
    const r = area.getBoundingClientRect();
    return { present: !!document.title.trim() && text.length < 10 && r.height > 100, value: { documentTitle: document.title, contentTextLength: text.length, contentArea: box(area) } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ginkgo biloba · Plant records · Wexcombe Botanic Garden</title>
<style>
  :root { color-scheme: light; }
  html { background: #f8faf6; color: #1f2a20; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  header { display: flex; align-items: center; gap: 24px; padding: 0 40px; height: 64px; background: #ffffff; border-bottom: 1px solid #d6dfd2; }
  header a { display: inline-flex; align-items: center; min-height: 44px; color: #2a5a2e; }
  main { padding: 28px 40px; min-height: 420px; max-width: 820px; box-sizing: border-box; }
  h1 { font-size: 30px; margin: 0 0 4px; font-style: italic; }
  dl { display: grid; grid-template-columns: 180px 1fr; gap: 6px 16px; }
  dd { margin: 0; }
</style>
</head>
<body>
<header><strong>Wexcombe Botanic Garden</strong><a href="#records">Plant records</a><a href="#map">Garden map</a></header>
<main id="records" data-plant="417" data-fault></main>
<script>
  const plants = new Map([
    ['417', { name: 'Ginkgo biloba', common: 'Maidenhair tree', bed: 'Lawn C, by the lake', planted: '1962', note: 'Grown from seed collected in Zhejiang.' }],
    ['418', { name: 'Davidia involucrata', common: 'Handkerchief tree', bed: 'Woodland walk', planted: '1987', note: 'Flowers in May.' }],
  ]);
  const area = document.getElementById('records');
  const plant = plants.get(⟦Number(area.dataset.plant)¦area.dataset.plant⟧);
  if (plant) {
    area.innerHTML = '<h1>' + plant.name + '</h1><p>' + plant.common + '</p><dl><dt>Where</dt><dd>' + plant.bed + '</dd><dt>Planted</dt><dd>' + plant.planted +
      '</dd><dt>Notes</dt><dd>' + plant.note + '</dd></dl>';
  }
</script>
</body>
</html>`,
};
