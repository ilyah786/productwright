# Productwright

You change one thing on a screen, and something else on it breaks. Productwright finds the something else.

You write down what a change was meant to do. Productwright opens the screens of your web app before and after the change, measures every visible element, and sorts each difference: **as asked**, **consequence**, **side effect** or **not applied**.

![A checkout page before and after a change. After it, the summary shows a discount, and the "Pay now" button is cut off at the bottom.](docs/images/checkout-before-after.png)

Here the change was meant to add a discount line. The line is there, but the card has a fixed height and now cuts off the button. Productwright says so (shortened):

```text
FAIL  The order summary shows the discount, and the total takes it off.
  as-asked    discount-line
  as-asked    discount-amount
  as-asked    total
  side effect (worse)  [button] "Pay now": got worse and no expectation names it
```

- **It measures, it does not guess.** Boxes, colours, contrast, text, accessible names, and how much of each element can be seen. No AI model decides a verdict.
- **What could not be checked is a failure**, not a pass.
- **It says what it misses.** Every known way it can be wrong is in [`docs/known-limits.md`](docs/known-limits.md).

Version 0.1.0: early, web only, and tried on macOS only.

**On npm:** [`productwright`](https://www.npmjs.com/package/productwright) is this project's package. So far it holds only 0.0.0, a placeholder with no tool in it. Version 0.1.0 is not released there yet, so for now use a clone of this repository, as below.

## Try it in a minute

You need macOS, git, and Node 22.18 or later. In a clone of this repository, install the tool and its browser:

```bash
npm ci --ignore-scripts
```

```bash
npx playwright install chromium
```

Capture the page in the picture before and after the change. `scripts/sandboxed.sh` closes the network while a command runs.

```bash
scripts/sandboxed.sh node src/cli.ts run --id checkout --url "file://$PWD/demo/checkout/before.html" --widths 390 --text default --themes light --out out/demo-before
```

```bash
scripts/sandboxed.sh node src/cli.ts run --id checkout --url "file://$PWD/demo/checkout/after.html" --widths 390 --text default --themes light --out out/demo-after
```

Check the change against what it was meant to do, which is written in [`expect.json`](demo/checkout/expect.json):

```bash
node src/cli.ts verify --expect demo/checkout/expect.json --base out/demo-before/findings.json --head out/demo-after/findings.json --out out/demo-verify
```

It prints `FAIL`, with the lines above. [`demo/checkout/`](demo/checkout/README.md) goes on with the corrected page, which passes. For a real change on a real app, see the [walkthrough on Actual Budget](docs/walkthrough-actual-budget.md).

## Use it on your own app

1. Make a list of your app's screens once. `map` finds them in apps that use Next.js, TanStack Router or React Router; you can also write the file by hand.

   ```bash
   node src/cli.ts map --root /path/to/app --out screens.json
   ```

2. Start your app at the commit before the change, on port 3000 here, and at the commit after it, on port 3001. Capture both:

   ```bash
   scripts/sandboxed.sh node src/cli.ts run --screens screens.json --base-url http://127.0.0.1:3000 --repeatable --out runs/base
   ```

   ```bash
   scripts/sandboxed.sh node src/cli.ts run --screens screens.json --base-url http://127.0.0.1:3001 --repeatable --out runs/head
   ```

3. Say what the change was meant to do, in `expect.json`. Write it from the change's description, before you look at any result:

   ```json
   {
     "schema": "expect/0.2",
     "summary": "On narrow screens the Add button gets its own row.",
     "changes": [
       { "id": "add-button", "element": { "role": "button", "nameContains": "Add new" }, "change": "place", "direction": "down" }
     ]
   }
   ```

4. Check it:

   ```bash
   node src/cli.ts verify --expect expect.json --base runs/base/findings.json --head runs/head/findings.json --out runs/verify
   ```

Without an expect file, `compare` with the same `--base`, `--head` and `--out` fails on whatever got worse. If your app needs a sign-in or shows a clock, see `--setup` in the [reference](docs/reference.md#commands) and [volatile names](docs/compare-verify.md).

## What it does not do yet

- It does not start your app. You do that, or write a small driver like [`demo/actual-budget/run-commit.sh`](demo/actual-budget/run-commit.sh).
- No iOS or Android, and no page that shows saved runs.
- Closing the network needs macOS's `sandbox-exec`.
- Several limits, and the list of rules that may fail a plain run, are provisional: each rests on one test set or a few pages.

## How far it has been tested

On eight merged changes to two open-source apps, Actual Budget and Apache Superset ([`docs/round-eight.md`](docs/round-eight.md)), and on a test set of 54 pairs of pages, next to fourteen published checkers. The test set, the results and a [summary of the failure study](evidence/failure-summary.md) are in [`evidence/`](evidence/README.md).

## Read more

| | |
|---|---|
| [Reference](docs/reference.md) | Verdicts, commands, file formats, checkers, folder layout |
| [How it is built](docs/architecture.md) | One page, with a diagram |
| [How verdicts are decided](docs/compare-verify.md) | In full, with what each rule misses |
| [Known limits](docs/known-limits.md) | Every known way it can be wrong |
| [Changelog](CHANGELOG.md) | What changed for users |
| [Contributing](CONTRIBUTING.md) | Set up, test, send a change |
| [Security](SECURITY.md) | Report a problem privately, and what to know when you use the tool |

## Licence

Code: MIT, see [`LICENSE`](LICENSE). Evidence (`evidence/`): CC BY 4.0, except the programs of the test set, which are MIT; see [`evidence/LICENSE`](evidence/LICENSE). Licences of the packages it uses: [`LICENCES.md`](LICENCES.md). Copyright (c) 2026 Haider Ilyas.
