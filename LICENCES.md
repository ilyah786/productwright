# Licences of everything this tool installs

Written by `node scripts/licences.ts` from package-lock.json and each package's own package.json. 13 packages.

No GPL, AGPL or SSPL package is installed.

MPL-2.0 (axe-core) is a file-level copyleft licence: the package is used unchanged as a dependency and none of its files are copied or edited here.

| Package | Version | Licence | Role |
|---|---|---|---|
| @spelech/playwright-layout-inspector | 1.0.0 | MIT | wrapped checker |
| @yitec/renderlint | 0.2.0 | MIT | wrapped checker |
| axe-core | 4.13.0 | MPL-2.0 | wrapped checker |
| fsevents | 2.3.2 | MIT | indirect, optional |
| fast-deep-equal | 3.1.3 | MIT | indirect |
| fast-uri | 3.1.9 | BSD-3-Clause | indirect |
| json-schema-traverse | 1.0.0 | MIT | indirect |
| playwright-core | 1.62.1 | Apache-2.0 | indirect |
| pngjs | 7.0.0 | MIT | indirect |
| require-from-string | 2.0.2 | MIT | indirect |
| @playwright/test | 1.62.1 | Apache-2.0 | direct |
| ajv | 8.17.1 | MIT | direct |
| playwright | 1.62.1 | Apache-2.0 | direct |

## Not installed by this tool

The checkers that were only test subjects are not installed, wrapped or copied here. Their licences: ViewLint (AGPL-3.0-only), rlint (MIT), renderlint (MIT), HTML_CodeSniffer (BSD-3-Clause), IBM Equal Access (Apache-2.0), Siteimprove Alfa (MIT), QualWeb (ISC), Viewport Sentinel (Apache-2.0), Playwright Layout Inspector (MIT), layout-inspector-mcp (MIT), ViewProbe (MIT), responsive-audit (MIT); and Lighthouse (Apache-2.0). No code of ViewLint or of any other GPL or AGPL project is in this repository.
