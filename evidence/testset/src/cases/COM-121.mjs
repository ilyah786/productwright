export default {
  title: 'The primary "Apply to adopt" button has a white label on a pale mint fill (#8fd3c0), about 1.7:1',
  viewport: { width: 375, height: 667 },
  state: 'An animal-shelter profile page at the top, fully drawn.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const c = contrastOf(document.querySelector('[data-fault]'));
    return { present: c.ratio < 4.5, value: c };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Biscuit · Hollow Oak Animal Shelter</title>
<style>
  :root { color-scheme: light; }
  html { background: #ffffff; color: #1e2826; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  .photo { display: block; width: 100%; height: auto; border-radius: 12px; background: #eef6f3; }
  h1 { font-size: 26px; margin: 12px 0 4px; }
  .facts { color: #45524f; margin: 0 0 12px; }
  .actions { display: flex; gap: 10px; }
  .actions button { flex: 1; min-height: 48px; font: inherit; font-weight: 600; border-radius: 8px; }
  .primary { background: #8fd3c0; color: ⟦#ffffff¦#0b3b2e⟧; border: 0; }
  .secondary { background: #ffffff; color: #1e2826; border: 1px solid #6f7d7a; }
</style>
</head>
<body>
<svg class="photo" viewBox="0 0 320 180" role="img" aria-label="Drawing of a sleepy brown dog">
  <rect width="320" height="180" fill="#eef6f3"/>
  <ellipse cx="160" cy="120" rx="90" ry="40" fill="#a8743f"/>
  <circle cx="230" cy="100" r="28" fill="#a8743f"/>
  <ellipse cx="248" cy="88" rx="10" ry="16" fill="#7a5129"/>
  <circle cx="240" cy="100" r="3" fill="#1e2826"/>
</svg>
<h1>Biscuit</h1>
<p class="facts">Terrier cross · 6 years · good with older children</p>
<p>Biscuit likes long naps, short walks and anyone holding a sandwich. She would suit a quiet home with a garden.</p>
<div class="actions">
  <button class="primary" type="button" data-fault>Apply to adopt</button>
  <button class="secondary" type="button">Ask a question</button>
</div>
</body>
</html>`,
};
