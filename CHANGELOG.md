# Changelog

What changed for someone who uses the tool. Until version 1.0 a command, a file format or a verdict can change between versions; each such change is listed here.

## 0.1.0 (not released yet)

The npm package [`productwright`](https://www.npmjs.com/package/productwright) holds only 0.0.0, a placeholder with no tool in it.

### What is in it

- `run` captures the screens of a web app at several widths, text sizes and themes, and runs four checkers on them.
- `compare` compares two runs element by element, on what was measured.
- `verify` sorts every difference against a file that says what the change was meant to do. `check` lists what each line of that file names, before the change is made.
- `lock` and `verify --blind` show that the file was written before the run after the change.
- `--repeatable` draws the same screen on every run. `--base-repeat` and `--head-repeat` find content that changes by itself, and a screen map can name such content as volatile.
- `map`, `select` and `diff` find an app's screens and the ones a change touches.
- A demo that takes a minute, in `demo/checkout/`.

### Changed since the first runs, in December 2026

- `verify --strict` and `compare --strict` can no longer pass because a plain text was added next to a text named volatile. **A screen that passed before can now be flagged as too broad**, and fail with `--strict`.
- A small link inside a sentence is no longer reported for its touch-target size.
- An expect file must say which way each change goes: a `direction`, or `from` and `to`. Files in the format `expect/0.1` are refused.
- The list of rules that may fail a plain run was computed again from the test set. It has 18 rules and is provisional.
- `ajv` is at 8.21.0, the release without advisory GHSA-2g4f-4pwh-qvx6. The tool did not use the option it concerns.

What the tool is known to miss: [`docs/known-limits.md`](docs/known-limits.md).
