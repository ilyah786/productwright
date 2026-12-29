# Demo

To try the tool in a minute, start with [`checkout/`](checkout/README.md): one small page, a change to it that breaks a button, and the same change done right. It needs no app and no network.

The rest of this folder: setup steps, drivers and expect files for the runs of the tool on two open-source apps: Actual Budget (`actual-budget/`) and Apache Superset (`superset/`). The runs and their results are described in `docs/demo-actual-budget.md`, `docs/second-app-superset.md`, `docs/round-eight.md` and `evidence/runs/README.md`.

| Path | Holds |
|---|---|
| `<app>/setup.mjs` | The steps run on each page before capture (`--setup`) |
| `<app>/run-commit.sh` | The driver that checks one commit of the app with the network closed |
| `superset/screens.json` | The screen map used on Superset |
| `actual-budget/expect/` | Expect files corrected after reading run output. Not blind |
| `<app>/expect-blind*/` | Expect files written blind, one folder per set |

## The blind folders and their `BRIEF.md` files

Each `expect-blind*` folder holds one set of expect files written blind: by a separate session that had seen no run output, from each change's own description and source diff and, in every set but the first on Actual Budget, the output of the `check` command on the capture taken before the change.

`BRIEF.md` in each folder is the brief that session was given, kept as the record of what the blind session was told. `NOTES.md` is the notes that session wrote. A brief names files the session was given beside it (`description.txt`, `change.diff`, `expect.schema.json`, `check.sh`, an `out/` folder). Those working files are not in this repository; the expect files the session wrote are, in the same folder as its brief.

| Folder | Set |
|---|---|
| `actual-budget/expect-blind/` | First set, five changes, from the description and the diff only |
| `actual-budget/expect-blind-2/` | Second set, five changes, with `check` |
| `actual-budget/expect-blind-3/` | Third set, five changes, with `check`, locked before the run after each change (`.lock.json` beside each file, digests in `SHA256`); in `accepted-after-review/`, the 9497 file with one accept line added after the first comparison |
| `superset/expect-blind/` | First set, three changes, with `check` |
| `superset/expect-blind-2/` | Second set, three changes, with `check`, locked before the run after each change |

The files in `actual-budget/expect/`, `actual-budget/expect-blind/`, `actual-budget/expect-blind-2/` and `superset/expect-blind/` are in the old format `expect/0.1`, which the tool no longer accepts (`docs/compare-verify.md`). They are kept as they were run.
