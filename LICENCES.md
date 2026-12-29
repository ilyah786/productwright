# Licences of everything this tool installs

Written by `node scripts/licences.ts` from package-lock.json and each package's own package.json. 13 packages, and 44 more that only work on the tool needs.

No GPL, AGPL or SSPL package is installed.

MPL-2.0 (axe-core) is a file-level copyleft licence: the package is used unchanged as a dependency and none of its files are copied or edited here.

| Package | Version | Licence | Role |
|---|---|---|---|
| @spelech/playwright-layout-inspector | 1.0.0 | MIT | wrapped checker |
| @yitec/renderlint | 0.2.0 | MIT | wrapped checker |
| axe-core | 4.13.0 | MPL-2.0 | wrapped checker |
| fsevents | 2.3.2 | MIT | indirect, optional |
| fast-deep-equal | 3.1.5 | MIT | indirect |
| fast-uri | 3.1.9 | BSD-3-Clause | indirect |
| json-schema-traverse | 1.0.0 | MIT | indirect |
| playwright-core | 1.62.1 | Apache-2.0 | indirect |
| pngjs | 7.0.0 | MIT | indirect |
| require-from-string | 2.0.2 | MIT | indirect |
| @playwright/test | 1.62.1 | Apache-2.0 | direct |
| ajv | 8.21.0 | MIT | direct |
| playwright | 1.62.1 | Apache-2.0 | direct |

## Only for development

These check the source: its types, and likely mistakes. A clone installs them; the npm package does not. npm installs only the optional package that fits the machine.

| Package | Version | Licence | Role |
|---|---|---|---|
| @oxlint/binding-android-arm-eabi | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-android-arm64 | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-darwin-arm64 | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-darwin-x64 | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-freebsd-x64 | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-arm-gnueabihf | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-arm-musleabihf | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-arm64-gnu | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-arm64-musl | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-ppc64-gnu | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-riscv64-gnu | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-riscv64-musl | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-s390x-gnu | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-x64-gnu | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-linux-x64-musl | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-openharmony-arm64 | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-win32-arm64-msvc | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-win32-ia32-msvc | 1.99.0 | MIT | indirect, optional |
| @oxlint/binding-win32-x64-msvc | 1.99.0 | MIT | indirect, optional |
| @typescript/typescript-aix-ppc64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-android-arm64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-darwin-arm64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-darwin-x64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-freebsd-arm64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-freebsd-x64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-arm | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-arm64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-loong64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-mips64el | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-ppc64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-riscv64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-s390x | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-linux-x64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-netbsd-arm64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-netbsd-x64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-openbsd-arm64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-openbsd-x64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-sunos-x64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-win32-arm64 | 7.1.2 | Apache-2.0 | indirect, optional |
| @typescript/typescript-win32-x64 | 7.1.2 | Apache-2.0 | indirect, optional |
| undici-types | 6.21.0 | MIT | indirect |
| @types/node | 22.20.8 | MIT | direct |
| oxlint | 1.99.0 | MIT | direct |
| typescript | 7.1.2 | Apache-2.0 | direct |

## Written independently: how much of an element can be seen

The function `seenOf` in `src/capture.ts` was written for this tool, without reference to any other checker. It uses the browser's standard hit test (`document.elementFromPoint`), as any page script that asks "what is on top here" does.

ViewLint (AGPL-3.0-only) has a rule that uses the same browser call, and the two were compared on 3 December 2026 against ViewLint 1.0.0 as installed from npm, and on 9 December 2026 against ViewLint's source repository, github.com/EvanZhouDev/viewlint, at commit 33b7d56 (where its version was set to 1.0.0; the repository has no tags) and at 2200ff1 (the head of its default branch; its rules are the same at both): no shared code was found. They differ in what they do. This tool samples 5 points of every element that has text or is a control (the centre and the four corners, set in by at most 3 px); it counts, per element, the points cut off by a clipping box, the points scrolled out of view and the points under another element, and records which element is on top. It raises no finding from that: the counts are stored in the capture and compared between two runs. ViewLint samples 9 points of a control and reports a finding from one page. The limits, the names and the surrounding code are different.

## Not installed by this tool

The test set under `evidence/testset/` installs nothing. Its check script loads Playwright (Apache-2.0) from the folder given in `PLAYWRIGHT_FROM`, or else from the test set's own folder.

The checkers that were only test subjects are not installed by this tool, and none of their code is copied here. The scripts under `harness/` install them into a folder named when they are run, and call them; `harness/README.md` lists the version and licence of each. Their licences: ViewLint (AGPL-3.0-only), rlint (MIT), renderlint (MIT), HTML_CodeSniffer (BSD-3-Clause), IBM Equal Access (Apache-2.0), Siteimprove Alfa (MIT), QualWeb (ISC), Viewport Sentinel (Apache-2.0), Playwright Layout Inspector (MIT), layout-inspector-mcp (MIT), ViewProbe (MIT), responsive-audit (MIT); and Lighthouse (Apache-2.0). No code of ViewLint or of any other GPL or AGPL project is in this repository.
