# Checkout: a demo that takes a minute

One small page, made for this demo. The change was meant to show a discount in the order summary. It does, but the summary has a fixed height, so the new line pushes the "Pay now" button partly out of its card.

| File | What it is |
|---|---|
| `before.html` | The page before the change |
| `after.html` | The page with the discount line, and the button cut off |
| `fixed.html` | The same change, in a card that grows with its content |
| `expect.json` | What the change was meant to do: a line and an amount appear, and the total goes from $22.00 to $19.00. Nothing about the button |

Run these from the root of the repository, after the install steps in the main [README](../../README.md). No app and no network are needed.

Capture the page before and after the change:

```bash
scripts/sandboxed.sh node src/cli.ts run --id checkout --url "file://$PWD/demo/checkout/before.html" --widths 390 --text default --themes light --out out/demo-before
```

```bash
scripts/sandboxed.sh node src/cli.ts run --id checkout --url "file://$PWD/demo/checkout/after.html" --widths 390 --text default --themes light --out out/demo-after
```

The second command prints `FAIL`: one rule of the tool sees the cut text by itself. Now check the change against what it was meant to do:

```bash
node src/cli.ts verify --expect demo/checkout/expect.json --base out/demo-before/findings.json --head out/demo-after/findings.json --out out/demo-verify
```

It prints `FAIL`. The three things that were asked for are there (`as-asked`), and one that was not is listed as a side effect that made something worse: the "Pay now" button is cut off by its box.

Do the same with the corrected page:

```bash
scripts/sandboxed.sh node src/cli.ts run --id checkout --url "file://$PWD/demo/checkout/fixed.html" --widths 390 --text default --themes light --out out/demo-fixed
```

```bash
node src/cli.ts verify --expect demo/checkout/expect.json --base out/demo-before/findings.json --head out/demo-fixed/findings.json --out out/demo-verify-fixed
```

It prints `PASS`. The card that grew is still listed as a side effect, because the expect file does not mention it, but nothing got worse.

`test/demo.test.ts` runs these steps and checks both results.
