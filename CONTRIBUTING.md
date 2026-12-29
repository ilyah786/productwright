# Contributing

Thank you for looking at Productwright. This page says how to set it up, how to test a change, and what a pull request needs.

## Set up

You need macOS, Node 22.18 or later, and git. The tests run with the network closed, which uses macOS's `sandbox-exec`; the tool has not been run on other systems.

```bash
npm ci --ignore-scripts
```

```bash
npx playwright install chromium
```

There is no compile step while you work: Node runs the TypeScript files in `src/` as they are, without checking their types; `npm run typecheck` does that. `npm run build` writes `dist/`, which only the npm package uses.

## Run the tests

These are the commands that run on every pull request ([`checks.yml`](.github/workflows/checks.yml)):

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm run build
```

```bash
scripts/sandboxed.sh npm test
```

```bash
node --test harness/test/*.test.mjs
```

While you work on one thing, run one file, or one test by its name:

```bash
scripts/sandboxed.sh node --test test/diff.test.ts
```

```bash
scripts/sandboxed.sh node --test --test-name-pattern="share" test/unstable.test.ts
```

## Report a wrong verdict

The most useful report is a case where the tool passed a real fault, or failed a good change. Look in [`docs/known-limits.md`](docs/known-limits.md) first: it lists every one known. If yours is not there, open an issue with the smallest page, or pair of pages, that shows it.

Captures and `findings.json` hold the texts and addresses of the screens they were made from. Remove anything private before you attach them.

## Make a change

- **One subject for each pull request.** For anything large, open an issue first.
- **A fix starts with a test that fails.** Add it to the file in `test/` that covers that part, see it fail, then fix the code.
- **A new or changed rule needs evidence.** Show a page where it finds the fault, and the same page without the fault where it stays silent (`test/fixtures/pages/`). A rule may fail a plain run alone only when it is on the list in `src/rule-policy.json`, which is computed from the test set by `harness/policy-proposal.mjs` and not written by hand.
- **The docs say what the code does.** Change them in the same pull request. A limit you find and do not correct gets a row in `docs/known-limits.md`. A change a user would notice gets a line in [`CHANGELOG.md`](CHANGELOG.md).
- **No model takes part in a verdict.** The same two captures must always give the same result.
- **Ask before adding a package.** Every package is pinned to one version and its licence is listed. After a change to the packages, run `node scripts/licences.ts`, which writes [`LICENCES.md`](LICENCES.md) again.

Where things are: [`docs/architecture.md`](docs/architecture.md) and the "Layout" section of the [reference](docs/reference.md#layout).

## Licence of what you send

By opening a pull request you agree that your change is published under the licence of the part it touches: MIT for the code ([`LICENSE`](LICENSE)), and the terms in [`evidence/LICENSE`](evidence/LICENSE) for `evidence/`. Do not send code or pages that you may not publish under them.
