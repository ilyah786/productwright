export default {
  title: 'Two pinned entries are added above the visitors\'-book list 800 ms after the page is drawn and push the whole list down about 190 px',
  viewport: { width: 1280, height: 800 },
  state: 'A holiday-cottage visitors\' book from load until the pinned entries have been added.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '.entries'],
  probe: async () => {
    const s = await layoutShift(1500);
    return { present: s.total >= 0.05, value: { layoutShift: s.total, shifts: s.count, pinned: document.querySelectorAll('[data-fault] .entry').length } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visitors' book · Curlew Cottage</title>
<style>
  :root { color-scheme: light; }
  html { background: #fbf9f4; color: #2a2723; font: 16px/1.55 Georgia, serif; }
  body { margin: 0; padding: 28px 64px; max-width: 1100px; }
  h1 { font: 700 28px/1.2 system-ui, sans-serif; margin: 0 0 16px; }
  .entry { padding: 14px 18px; margin-bottom: 12px; background: #ffffff; border: 1px solid #e2dbcd; border-radius: 8px; }
  .pinned .entry { background: #f3f0fa; border-color: #d3cbe6; }
  .entry p { margin: 0 0 4px; }
  .who { font: 14px/1.4 system-ui, sans-serif; color: #5d574e; }
</style>
</head>
<body>
<h1>Visitors' book</h1>
<div class="pinned" data-fault>⟦¦
  <div class="entry"><p>The key safe code changes every Saturday. It is in your booking email.</p><span class="who">Pinned by the owners</span></div>
  <div class="entry"><p>Please do not walk on the dunes north of the gate; terns nest there until August.</p><span class="who">Pinned by the owners</span></div>
⟧</div>
<div class="entries">
  <div class="entry"><p>We saw seals from the bedroom window every morning. The wood burner is a joy.</p><span class="who">The Adebayo family, March</span></div>
  <div class="entry"><p>Lovely and quiet. The pub in the village does a very good crab sandwich.</p><span class="who">Inge and Paul, February</span></div>
  <div class="entry"><p>Third visit and still our favourite place. Thank you for the cake.</p><span class="who">Morag, January</span></div>
  <div class="entry"><p>Rain for four days and we did not mind at all. Lots of jigsaws in the cupboard.</p><span class="who">The Novák family, December</span></div>
  <div class="entry"><p>Walked the coast path to the lighthouse and back. Boots by the door were very welcome.</p><span class="who">Sunil and Jo, November</span></div>
</div>
<script>
  // The pinned entries come from a second request.
  ⟦setTimeout(() => {
    document.querySelector('.pinned').innerHTML =
      '<div class="entry"><p>The key safe code changes every Saturday. It is in your booking email.</p><span class="who">Pinned by the owners</span></div>' +
      '<div class="entry"><p>Please do not walk on the dunes north of the gate; terns nest there until August.</p><span class="who">Pinned by the owners</span></div>';
  }, 800);¦// (They are now part of the first markup.)⟧
</script>
</body>
</html>`,
};
