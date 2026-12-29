# Open items

Known faults, each with a number that the docs refer to. A corrected one stays in the list, marked closed. None is open today; limits that are not planned work are in [`known-limits.md`](known-limits.md).

| # | Opened | What | Where it is described | State |
|---|---|---|---|---|
| 1 | 8 December 2026 | `--strict` can be dodged: plain text added to the larger side of a comparison can take a named element's pair, so the share of a screen named volatile falls under the limit or is not printed. Found by an independent review of the sentences about the share. | `docs/compare-verify.md`, section 6b, "The share" | Closed 29 December 2026. Named elements are counted on each side of the comparison, not over the pairs. A test in `test/unstable.test.ts` pins it. |
