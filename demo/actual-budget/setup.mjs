// Setup steps for the demo on Actual Budget (github.com/actualbudget/actual, MIT). Used as:  --setup demo/actual-budget/setup.mjs
// The app opens on a welcome screen in every fresh browser context. This presses "Try the demo" (older commits: "Don't use a server",
// then "Create test file"), waits for the budget, then opens the address the runner asked for again, because the app lands on /budget.
// The two outside addresses the app asks for (release notes, news) are refused here so they do not fill the console; the sandbox blocks them anyway.
export default async function setup(page, target) {
  await page.route(/^https?:\/\/(api\.github\.com|raw\.githubusercontent\.com)\//, (r) => r.abort());
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const tryDemo = btn('Try the demo'), noServer = btn("Don't use a server"), createTest = btn('Create test file');
  const budget = page.getByTestId('budget-table');
  await tryDemo.or(noServer).or(createTest).or(budget).first().waitFor({ timeout: 120000 });
  if (!(await budget.isVisible())) {
    if (await noServer.isVisible()) { await noServer.click(); await createTest.or(tryDemo).first().waitFor({ timeout: 60000 }); }
    if (await tryDemo.isVisible()) await tryDemo.click(); else await createTest.click();
    await budget.waitFor({ timeout: 180000 });
  }
  const want = new URL(target.url);
  if (new URL(page.url()).pathname !== want.pathname) {
    await page.goto(target.url, { waitUntil: 'load', timeout: 60000 });
    await page.locator('[data-testid="budget-table"], main, [role="main"], h1, table').first().waitFor({ timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);   // the app draws the screen after its data worker answers
  }
  // The app shows a "Take the tour" notice over the bottom of every screen until it is closed. It covers table rows, so it is closed here.
  const tour = btn('Take the tour');
  if (await tour.isVisible().catch(() => false)) {
    const closed = await tour.evaluate((el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const c = [...p.querySelectorAll('button')].find((b) => b !== el && /^(close|dismiss)$/i.test((b.getAttribute('aria-label') || b.textContent || '').trim())); if (c) { c.click(); return true; } } return false; });
    if (!closed) throw new Error('the tour notice is on the screen and has no Close button to press');
    await tour.waitFor({ state: 'hidden', timeout: 10000 });
  }
}
