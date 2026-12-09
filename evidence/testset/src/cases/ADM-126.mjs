export default {
  title: 'Overdue amounts in red #d9454b reach 4.3:1 on the #121418 page ground and only 3.1:1 on the #2b2f36 raised panel, under the 4.5:1 limit on both',
  viewport: { width: 1366, height: 768 },
  state: 'A tool-hire accounts page, fully drawn, with one overdue amount in the page text and two in the raised summary panel.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const items = [...document.querySelectorAll('[data-fault]')].map((el) => ({ text: el.textContent.trim(), ...contrastOf(el) }));
    return { present: items.some((i) => i.ratio < 4.5), value: { items } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accounts · Ironbridge Tool Hire</title>
<style>
  :root { color-scheme: dark; --danger: ⟦#d9454b¦#ff9a9a⟧; }
  html { background: #121418; color: #e3e6ec; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 40px; }
  h1 { font-size: 24px; margin: 0 0 8px; }
  .overdue { color: var(--danger); font-weight: 600; }
  .panel { background: #2b2f36; border-radius: 10px; padding: 16px 20px; max-width: 560px; margin-top: 20px; }
  .panel h2 { font-size: 17px; margin: 0 0 8px; }
  .panel dl { display: grid; grid-template-columns: 1fr auto; gap: 6px 16px; margin: 0; }
  .panel dd { margin: 0; text-align: right; }
</style>
</head>
<body>
<h1>Accounts</h1>
<p>Riverside Builders have <span class="overdue" data-fault>£412.50 overdue</span> since 2 March.</p>
<section class="panel" aria-labelledby="sum">
  <h2 id="sum">This month</h2>
  <dl>
    <dt>Invoiced</dt><dd>£6,180.00</dd>
    <dt>Paid</dt><dd>£5,045.00</dd>
    <dt>Overdue, under 30 days</dt><dd class="overdue" data-fault>£722.50</dd>
    <dt>Overdue, over 30 days</dt><dd class="overdue" data-fault>£412.50</dd>
  </dl>
</section>
</body>
</html>`,
};
