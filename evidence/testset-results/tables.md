# Catches per checker

A case counts as caught when a reviewer judged at least one of its candidates to be there for the right reason.

| Checker | Version | width (22) | shift (9) | a11y (17) | blank (6) | All (54) | of which by an error-level finding | Fixed pages with an error-level finding | Pages errored |
|---|---|---|---|---|---|---|---|---|---|
| alfa | 0.120.0, @siteimprove/alfa-act 0.120.0, @siteimprove/alfa-playwright 0.84.4 | 0 | 0 | 14 | 0 | 14 | 14 | 43 | 0 of 108 |
| axe-core | 4.13.0 | 0 | 0 | 11 | 0 | 11 | 11 | 44 | 0 of 108 |
| axe-core+target-size | 4.13.0 | 0 | 0 | 12 | 0 | 12 | 12 | 44 | 0 of 108 |
| html_codesniffer | 2.5.1 | 0 | 0 | 7 | 0 | 7 | 7 | 12 | 2 of 108 |
| ibm-equal-access | 4.0.35 | 1 | 0 | 13 | 2 | 16 | 12 | 43 | 0 of 108 |
| layout-inspector | commit 5c629d6d76769492fe50a67f7ebdd82b17006030 | 14 | 0 | 3 | 1 | 18 | 9 | 0 | 0 of 108 |
| lighthouse | 13.4.0 | 0 | 9 | 11 | 0 | 20 | 19 | 40 | 0 of 108 |
| playwright-layout-inspector | 1.0.0 | 16 | 0 | 10 | 1 | 27 | 21 | 5 | 0 of 108 |
| playwright-layout-inspector+44 | 1.0.0 | 16 | 0 | 11 | 1 | 28 | 21 | 5 | 0 of 108 |
| qualweb | 0.9.5, @qualweb/act-rules 0.8.6, @qualweb/wcag-techniques 0.4.9, @qualweb/best-practices 0.7.13 | 0 | 0 | 13 | 0 | 13 | 13 | 54 | 0 of 108 |
| renderlint | 0.2.0 | 13 | 0 | 10 | 1 | 24 | 24 | 3 | 0 of 108 |
| renderlint+44 | 0.2.0 | 13 | 0 | 10 | 1 | 24 | 24 | 3 | 0 of 108 |
| renderlint-cli | 0.2.0 | 13 | 0 | 10 | 2 | 25 | 23 | 1 | 0 of 108 |
| responsive-audit | commit 37b84d31ecd221f3256e0aaf16d388835d3a4d3a | 9 | 0 | 3 | 0 | 12 | 6 | 2 | 0 of 108 |
| rlint | 0.6.0 | 10 | 0 | 2 | 1 | 13 | 8 | 0 | 0 of 108 |
| tool | 0.0.1 | 19 | 9 | 14 | 3 | 45 | 18 | 0 | 2 of 108 |
| tool+grid | 0.0.1 | 19 | 9 | 14 | 3 | 45 | 19 | 0 | 2 of 108 |
| viewlint | 1.0.0, @viewlint/rules 1.0.0 | 8 | 0 | 5 | 1 | 14 | 9 | 3 | 0 of 108 |
| viewlint+all | 1.0.0, @viewlint/rules 1.0.0 | 11 | 0 | 5 | 1 | 17 | 9 | 3 | 0 of 108 |
| viewport-sentinel | 0.2.0 | 6 | 0 | 0 | 0 | 6 | 6 | 2 | 0 of 108 |
| viewprobe | 0.2.0 | 10 | 0 | 3 | 0 | 13 | 10 | 3 | 0 of 108 |
| axe-or-lighthouse: any of axe-core, lighthouse | | 0 | 9 | 12 | 0 | 21 | | | |
| any-of-14: any of axe-core, axe-core+target-size, lighthouse, viewlint, viewlint+all, rlint, renderlint, renderlint+44, renderlint-cli, html_codesniffer, ibm-equal-access, alfa, qualweb, viewport-sentinel, playwright-layout-inspector, playwright-layout-inspector+44, layout-inspector, viewprobe, responsive-audit | | 20 | 9 | 16 | 2 | 47 | | | |
| twelve-more: any of viewlint, viewlint+all, rlint, renderlint, renderlint+44, renderlint-cli, html_codesniffer, ibm-equal-access, alfa, qualweb, viewport-sentinel, playwright-layout-inspector, playwright-layout-inspector+44, layout-inspector, viewprobe, responsive-audit | | 20 | 0 | 16 | 2 | 38 | | | |
| wrapped-three: any of axe-core, playwright-layout-inspector, renderlint | | 18 | 0 | 14 | 2 | 34 | | | |

Error-level severities per checker, as each checker words them:

- alfa: failed
- axe-core: critical, serious, moderate, minor
- axe-core+target-size: critical, serious, moderate, minor
- html_codesniffer: error
- ibm-equal-access: violation
- layout-inspector: error
- lighthouse: fail
- playwright-layout-inspector: critical, serious
- playwright-layout-inspector+44: critical, serious
- qualweb: failed
- renderlint: error
- renderlint+44: error
- renderlint-cli: error
- responsive-audit: fail
- rlint: error
- tool: error
- tool+grid: error
- viewlint: error
- viewlint+all: error
- viewport-sentinel: blocker, high
- viewprobe: error
