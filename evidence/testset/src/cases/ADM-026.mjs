export default {
  title: 'A confirm dialog with a cream background is placed outside the light content area and keeps the page shell\'s white text: about 1.0:1 contrast',
  viewport: { width: 1366, height: 768 },
  state: 'A walking-club admin page with the "Cancel this walk?" dialog built already open over the light content area.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['region'],
  selectors: ['[data-fault]', '[data-fault] h2', '[data-fault] p'],
  probe: async () => {
    const dialog = document.querySelector('[data-fault]');
    const texts = [...dialog.querySelectorAll('h2, p')].map((el) => ({ el: el.tagName.toLowerCase(), ...contrastOf(el) }));
    const worst = Math.min(...texts.map((t) => t.ratio));
    return { present: worst < 4.5, value: { lowestRatio: worst, texts } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Walks · Fellside Walking Club</title>
<style>
  :root { color-scheme: light; }
  html { font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; background: #263640; color: #f7f7f2; }
  header { display: flex; align-items: center; gap: 24px; padding: 0 32px; height: 64px; }
  header a { color: #f7f7f2; display: inline-flex; align-items: center; min-height: 44px; padding: 0 6px; }
  .content { background: #f4efe6; color: #1f2a30; min-height: calc(100vh - 64px); padding: 24px 32px; box-sizing: border-box; }
  h1 { margin: 0 0 16px; font-size: 26px; }
  table { border-collapse: collapse; width: 100%; max-width: 820px; background: #ffffff; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #ddd6c8; }
  .dialog { position: fixed; top: 160px; left: 50%; transform: translateX(-50%); width: min(440px, calc(100% - 32px)); padding: 24px; box-sizing: border-box;
            background: #fefcf6; border: 1px solid #d6cdbb; border-radius: 10px; box-shadow: 0 12px 40px rgba(0, 0, 0, .25); ⟦¦color: #1f2a30;⟧ }
  .dialog h2 { margin: 0 0 8px; font-size: 20px; }
  .dialog p { margin: 0 0 20px; }
  .row { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; }
  button { min-height: 44px; padding: 0 18px; font: inherit; border-radius: 6px; border: 1px solid #5b6a72; background: #ffffff; color: #1f2a30; }
  button.danger { background: #a3241b; border-color: #a3241b; color: #ffffff; }
  @media (max-width: 700px) { header { padding: 0 16px; gap: 16px; } .content { padding: 24px 16px; } th, td { padding: 10px 6px; } }
</style>
</head>
<body>
<header>
  <strong>Fellside Walking Club</strong>
  <a href="#walks">Walks</a>
  <a href="#members">Members</a>
</header>
<div class="content">
  <h1 id="walks">Walks this month</h1>
  <table>
    <thead><tr><th>Date</th><th>Walk</th><th>Leader</th><th>Places</th></tr></thead>
    <tbody>
      <tr><td>Sat 4 April</td><td>Hollin Ridge circuit, 14 km</td><td>Bridget</td><td>18 of 24</td></tr>
      <tr><td>Wed 8 April</td><td>Riverside evening stroll, 6 km</td><td>Tomasz</td><td>9 of 20</td></tr>
      <tr><td>Sun 12 April</td><td>Three Tarns, 19 km</td><td>Anwen</td><td>22 of 22</td></tr>
    </tbody>
  </table>
  <p id="members">Members can book places up to a week ahead.</p>
</div>
<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title" data-fault>
  <h2 id="dlg-title">Cancel this walk?</h2>
  <p>Hollin Ridge circuit on Saturday 4 April has 18 people booked. Each of them will get an email from the club.</p>
  <div class="row">
    <button type="button">Keep the walk</button>
    <button type="button" class="danger">Cancel the walk</button>
  </div>
</div>
</body>
</html>`,
};
