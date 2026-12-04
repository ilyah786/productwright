// Setup step for the runs on Apache Superset (github.com/apache/superset, Apache-2.0). Used as:  --setup demo/superset/setup.mjs
// Every capture starts in a fresh browser context, so every capture signs in: the app sends an unsigned visitor to its login page.
// The account is a local test admin that the driver created in a local database; its name and password come from the environment
// (SUPERSET_TEST_USER, SUPERSET_TEST_PASSWORD), never from this file.
export default async function setup(page, target) {
  const user = process.env.SUPERSET_TEST_USER, pass = process.env.SUPERSET_TEST_PASSWORD;
  if (!user || !pass) throw new Error('SUPERSET_TEST_USER and SUPERSET_TEST_PASSWORD are not set');
  // The app's telemetry pixel is the one outside address it asks for; it is refused here so it does not fill the console (the sandbox blocks it anyway).
  await page.route(/^https?:\/\/static\.scarf\.sh\//, (r) => r.abort());
  const name = page.locator('[data-test="username-input"]');
  if (new URL(page.url()).pathname.startsWith('/login')) {
    await name.waitFor({ timeout: 60000 });
    await name.fill(user);
    await page.locator('[data-test="password-input"]').fill(pass);
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 }), page.locator('[data-test="login-button"]').click()]);
  }
  const want = new URL(target.url);
  if (new URL(page.url()).pathname !== want.pathname) await page.goto(target.url, { waitUntil: 'load', timeout: 60000 });
  // List pages draw their rows after an API call answers; the home page fills its sections one by one.
  await page.locator('[data-test="listview-table"] tbody tr, .ant-empty, [data-test="welcome-page"], .ant-collapse').first().waitFor({ timeout: 60000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1000);
}
