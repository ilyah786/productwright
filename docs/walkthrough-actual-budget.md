# A walkthrough: one real change on Actual Budget

[Actual Budget](https://github.com/actualbudget/actual) is an open-source budgeting app (MIT). Its change 9497 fixed a search box that covered the add button. These steps capture four screens at the commit before the fix and at the commit after it, then check the result against a statement of what the change was meant to do.

You need macOS (the runs use its `sandbox-exec` to close the network), Node 22.18 or later, git, curl, and yarn (the driver installs Actual Budget with it). Setting up uses the network: cloning, installing, and fetching the browser. Every capture runs with the network closed.

This takes longer than the demo in the [README](../README.md): it clones a whole app and installs it. Run every command from the root of this repository.

1. Get the tool and its browser. In a fresh clone of this repository:

   ```bash
   npm ci --ignore-scripts
   ```

   ```bash
   npx playwright install chromium
   ```

   The second command fetches the Chromium build that Playwright 1.62.1 uses; if that build is already installed, it does nothing.

2. Check the install on one case of the test set. No app is needed:

   ```bash
   scripts/sandboxed.sh node src/cli.ts run --testset evidence/testset --cases ADM-026 --case-conditions --out out/install-check
   ```

   It should print `FAIL` and a list of errors: the case's faulty page has text with almost no contrast, and the tool reports it.

3. Clone Actual Budget into a work folder:

   ```bash
   git clone https://github.com/actualbudget/actual work/repo
   ```

4. Capture the commit before the fix. The driver's arguments are the work folder, the commit, a free port for the app's dev server, and the output folder; anything after them goes to the tool. It checks the commit out under `work/wt/`, installs it with install scripts off (this uses the network), then starts the dev server and the tool, each with the network closed. Run it as it is, not under `scripts/sandboxed.sh`. The first start can take several minutes. Its logs are in `work/logs/`, and the tool's own log is `run.log` in the output folder.

   ```bash
   demo/actual-budget/run-commit.sh work 7aec2de0ff903f921f6de4435085f99fb0df4c1d 5331 out/9497-before --only payees,rules,schedules,tags --widths 520,600,700 --text default --themes light --repeatable
   ```

5. Capture the commit after the fix the same way:

   ```bash
   demo/actual-budget/run-commit.sh work 2ee836c222104854e0dedb904f940f4a4aca4a22 5332 out/9497-after --only payees,rules,schedules,tags --widths 520,600,700 --text default --themes light --repeatable
   ```

6. Verify the change against its expect file. It was written by a separate session from the change's description and diff and from the capture before the change, and locked before the run after the change. The lock proves that order, not that the session saw nothing else: results of earlier runs of the same change were on the same disk ([`docs/round-eight.md`](round-eight.md), section 6).

   ```bash
   node src/cli.ts verify --expect demo/actual-budget/expect-blind-3/9497.json --base out/9497-before/findings.json --head out/9497-after/findings.json --out out/9497-verify
   ```

   The verdict is printed, and written to `out/9497-verify/verify.json`. In the runs of 4 December 2026 this change failed on one new error: at 700 px on the rules screen the filter box wraps to a second row and the list below it gets 18 px shorter, a side effect the change's description does not mention ([`docs/round-eight.md`](round-eight.md), section 4). Counts can differ a little on another machine, because fonts and the Chromium build change sub-pixel sizes.

7. Without an expect file, compare the two runs on measured values alone:

   ```bash
   node src/cli.ts compare --base out/9497-before/findings.json --head out/9497-after/findings.json --out out/9497-compare
   ```

The other changes run on Actual Budget, with their commits, screens and widths, are in [`evidence/runs/round-three.json`](../evidence/runs/round-three.json); the expect files are in [`demo/`](../demo/README.md).
