export default {
  title: 'The script\'s first render formats the opening notice and the update time differently from the markup the server sent, so it throws away all the server\'s elements and draws them again; the opening-times list and the footer move down about 150 px',
  viewport: { width: 1280, height: 720 },
  state: 'A town-museum visiting page from load until the script has taken over the markup (about 600 ms). The probe starts right after the load event, before the script runs.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    // Hold on to the element nodes the server sent, then see whether the script kept them.
    const root = document.querySelector('[data-fault]');
    const sent = [...root.querySelectorAll('*')];
    const s = await layoutShift(1500);
    const discarded = sent.filter((n) => !n.isConnected).length;
    return { present: discarded > sent.length / 2, value: { serverElements: sent.length, discarded, layoutShift: s.total } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visit · Corbridge Town Museum</title>
<style>
  :root { color-scheme: light; }
  html { background: #fcfbf8; color: #24221f; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 48px; }
  h1 { font-size: 28px; margin: 0 0 12px; }
  .notice { box-sizing: border-box; height: 132px; padding: 16px 20px; margin-bottom: 16px; background: #eef4ec; border: 1px solid #c4d6bf; border-radius: 10px; }
  .notice h2 { font-size: 18px; margin: 0 0 4px; }
  .hours { border-collapse: collapse; min-width: 480px; }
  .hours th, .hours td { text-align: left; padding: 10px 16px 10px 0; border-bottom: 1px solid #e0dcd2; }
  .updated { color: #57534c; }
  .foot { margin-top: 16px; padding-top: 12px; border-top: 1px solid #e0dcd2; }
  a { display: inline-flex; align-items: center; min-height: 44px; color: #22508a; }
  @media (max-width: 700px) { body { padding: 24px 16px; } .hours { min-width: 0; width: 100%; } }
</style>
</head>
<body>
<div id="app" data-fault>
  <h1>Visit the museum</h1>
  <table class="hours">
    <tbody>
      <tr><th>Tuesday to Friday</th><td>10:00–16:30</td></tr>
      <tr><th>Saturday and Sunday</th><td>10:00–17:00</td></tr>
      <tr><th>Monday</th><td>Closed</td></tr>
      <tr><th>Bank holidays</th><td>11:00–16:00</td></tr>
    </tbody>
  </table>
  <p class="updated">Updated 3 Dec, 09:00</p>
  <a href="#getting-here">Getting here</a>
</div>
<footer id="getting-here" class="foot">Market Square, Corbridge. Buses 12 and 31 stop outside.</footer>
<script>
  // The page script arrives a little after the markup, renders the same view from its data and
  // keeps the server's markup only when the two agree.
  const data = { updated: '2026-12-03T09:00', updatedLabel: 'Updated 3 Dec, 09:00', winter: true };
  const rows = [['Tuesday to Friday', '10:00–16:30'], ['Saturday and Sunday', '10:00–17:00'], ['Monday', 'Closed'], ['Bank holidays', '11:00–16:00']];
  function view(d) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const t = new Date(d.updated);
    ⟦const label = 'Updated ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][t.getDay()] + ' ' + t.getDate() + ' ' + months[t.getMonth()] + ' ' + t.getFullYear() + ' at 09:00';
    const notice = d.winter ? '<div class="notice"><h2>Winter hours</h2><p>The upper gallery closes at 15:30 until the end of February.</p></div>' : '';¦const label = d.updatedLabel;
    const notice = '';⟧
    return '<h1>Visit the museum</h1>' + notice + '<table class="hours"><tbody>' + rows.map((r) => '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>').join('') +
      '</tbody></table><p class="updated">' + label + '</p><a href="#getting-here">Getting here</a>';
  }
  setTimeout(() => {
    const app = document.getElementById('app');
    const html = view(data);
    const norm = (s) => s.replace(/>\s+</g, '><').trim();
    if (norm(app.innerHTML) !== norm(html)) {
      console.warn('First render did not match the server markup; drawing the page again.');
      app.innerHTML = html;
    }
    app.addEventListener('click', () => {});
  }, 600);
</script>
</body>
</html>`,
};
