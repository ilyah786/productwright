export default {
  title: 'The volunteer-rota view renders its own <main> inside the app shell\'s <main>, so the page has two main landmarks, one inside the other',
  viewport: { width: 1440, height: 900 },
  state: 'A museum volunteer admin page with the rota view open inside the shell.',
  axeRules: ['landmark-main-is-top-level', 'landmark-no-duplicate-main'],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]'],
  probe: async () => {
    const mains = [...document.querySelectorAll('main, [role=main]')];
    const nested = mains.filter((m) => m.parentElement && m.parentElement.closest('main, [role=main]')).length;
    return { present: mains.length > 1, value: { mainLandmarks: mains.length, nested } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Volunteer rota · Quarry Lane Museum</title>
<style>
  :root { color-scheme: dark; }
  html { background: #17151a; color: #ebe7ef; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; display: grid; grid-template-columns: 220px 1fr; min-height: 100vh; }
  nav { background: #201d25; padding: 20px 12px; }
  nav a { display: flex; align-items: center; min-height: 44px; padding: 0 12px; color: #ebe7ef; text-decoration: none; border-radius: 6px; }
  nav a[aria-current] { background: #34303b; }
  .shell { padding: 24px 36px; }
  h1 { font-size: 24px; margin: 0 0 16px; }
  table { border-collapse: collapse; min-width: 560px; }
  th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #36313d; }
  @media (max-width: 900px) { table { min-width: 0; } }
  @media (max-width: 700px) { body { grid-template-columns: minmax(0, 1fr); } .shell { padding: 20px 16px; } th, td { padding: 8px 6px; } }
</style>
</head>
<body>
<nav aria-label="Admin">
  <a href="#rota" aria-current="page">Volunteer rota</a>
  <a href="#rooms">Gallery rooms</a>
  <a href="#visits">School visits</a>
</nav>
<main class="shell">
  <⟦main¦section⟧ id="rota" aria-labelledby="rota-title" data-fault>
    <h1 id="rota-title">Volunteer rota</h1>
    <table>
      <thead><tr><th>Day</th><th>Front desk</th><th>Mining gallery</th><th>Shop</th></tr></thead>
      <tbody>
        <tr><td>Saturday</td><td>Hilde</td><td>Amos</td><td>Priya</td></tr>
        <tr><td>Sunday</td><td>Colm</td><td>Hilde</td><td>Not yet covered</td></tr>
      </tbody>
    </table>
  </⟦main¦section⟧>
</main>
</body>
</html>`,
};
