export default {
  title: 'A delivery-slots box is put between the first and second rows of produce 700 ms after they are drawn and pushes the second and third rows down about 240 px',
  viewport: { width: 1280, height: 800 },
  state: 'A farm-shop page from load until the delivery box has been put in place.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '.row.second'],
  probe: async () => {
    const s = await layoutShift(1500);
    return { present: s.total >= 0.05, value: { layoutShift: s.total, shifts: s.count, boxArrived: !!document.querySelector('[data-fault] .slots') } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>This week's produce · Brook Farm Shop</title>
<style>
  :root { color-scheme: light; }
  html { background: #fbfaf5; color: #23251f; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; }
  h1 { font-size: 27px; margin: 0 0 16px; }
  .row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 16px; }
  .item { height: 180px; box-sizing: border-box; padding: 14px; background: #ffffff; border: 1px solid #ddd9c9; border-radius: 10px; }
  .item h2 { font-size: 18px; margin: 0 0 4px; }
  .gap { ⟦margin: 16px 0;¦height: 220px; margin: 16px 0;⟧ }
  .slots { box-sizing: border-box; height: 220px; padding: 14px 18px; background: #eef3e6; border: 1px solid #c9d7b5; border-radius: 10px; }
  .slots h2 { font-size: 18px; margin: 0 0 4px; }
  @media (max-width: 700px) { body { padding: 24px 16px; } .row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } }
</style>
</head>
<body>
<h1>This week's produce</h1>
<div class="row">
  <div class="item"><h2>Asparagus</h2><p>£3.20 a bunch</p></div>
  <div class="item"><h2>New potatoes</h2><p>£1.80 a kilo</p></div>
  <div class="item"><h2>Rhubarb</h2><p>£2.00 a bundle</p></div>
  <div class="item"><h2>Free-range eggs</h2><p>£2.60 for six</p></div>
</div>
<div class="gap" data-fault></div>
<div class="row second">
  <div class="item"><h2>Sourdough</h2><p>£4.00 a loaf</p></div>
  <div class="item"><h2>Goat's cheese</h2><p>£3.75 each</p></div>
  <div class="item"><h2>Spring greens</h2><p>£1.20 a head</p></div>
  <div class="item"><h2>Honey</h2><p>£6.50 a jar</p></div>
</div>
<div class="row">
  <div class="item"><h2>Leeks</h2><p>£1.50 for three</p></div>
  <div class="item"><h2>Apple juice</h2><p>£3.40 a bottle</p></div>
  <div class="item"><h2>Lamb mince</h2><p>£5.90 for 500 g</p></div>
  <div class="item"><h2>Cut tulips</h2><p>£5.00 a bunch</p></div>
</div>
<script>
  // Delivery slots come from the courier's system and answer after the page is drawn.
  setTimeout(() => {
    document.querySelector('.gap').innerHTML = '<div class="slots"><h2>Delivery this week</h2><p>Thursday and Saturday mornings within 8 miles. Order by Wednesday noon.</p><p>Free delivery on orders over £25; otherwise £3.</p></div>';
  }, 700);
</script>
</body>
</html>`,
};
