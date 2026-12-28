# Why this tool exists: a short summary of the failure study

Productwright came out of a study of failures in software built with AI coding agents. The study and its log are private. This page gives its lessons in words only: no figures, no dates, and nothing about the software it looked at. Nothing here can be checked from this repository, so read it as motivation and not as evidence.

- **Screens broke without any check noticing.** The code compiled and the tests passed, and the page was still wrong when someone looked at it.
- **The faults were ordinary ones.** Content wider than a small screen, text cut off by its own box, contrast too low, controls too small to tap, pages that moved after loading or stayed blank. Most could be seen in a desktop browser.
- **They were usually found late,** by someone looking at the running software after the change was merged.
- **Checks helped when they were automatic, narrow and able to block a merge.** Written rules with nothing enforcing them did little.
- **A check that quietly measured nothing was a fault of its own.**

These lessons shaped three choices in the tool: it measures the page instead of comparing pictures, its verdict needs no person or AI model, and a screen it could not check is a failure and not a pass.

The pages in [`testset/`](testset/README.md) were written by hand from one-line descriptions of such faults. What the tool does with them is measured in [`testset-results/`](testset-results/testset-results-2026-12-08.md).
