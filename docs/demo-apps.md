# Demo apps: where to show the tool catching real UI faults

Researched on 3 December 2026. Web sources only. Nothing was cloned, installed or run.

## Recommendation

Use **Actual Budget** first, **Apache Superset** second and **Cal.diy** third.
Actual is the easiest to show: MIT licence, a React app with about 40 routes, and it starts with one command and a built-in "Try the demo" budget, with no database or outside service. It also has separate mobile screens, so narrow-width faults are common in its history.
Superset is the largest of the three (about 75,000 stars, Apache-2.0) and loads example dashboards by default under Docker Compose, but many of its faults are inside charts drawn on a canvas, which a page-layout checker may not see.
Cal.diy (the MIT community edition of Cal.com, in the repository that used to be `calcom/cal.com`) has the cleanest list of layout-fix pull requests of all the apps checked, and seeds test users with one command. Its weakness is that the commercial product went closed in 2026 and no matching UI-fix pull request has merged since April 2026, so the demo would replay older history.
If a copyleft licence (AGPL) is acceptable, Grafana has the largest raw counts and is a strong alternative.

## Comparison table

A "PR" is a pull request: a proposed code change that the project reviewed and merged.
Queries A to E are given in full under "How the counts were made". All counts are merged PRs.

| App | Repository | Licence (SPDX) | Front end (checked in `package.json`) | Runs locally with demo data | Routed screens (rough) | UI-fault PR counts |
|---|---|---|---|---|---|---|
| Actual Budget | [actualbudget/actual](https://github.com/actualbudget/actual) | `MIT` | React 19, `react-router` (in `packages/desktop-client`) | `yarn start`, open `http://localhost:3001`, press "Try the demo" (or "Create test file" in a development build). No server needed. Or `docker compose up --build`. Source: [development setup docs](https://actualbudget.org/docs/contributing/development-setup). A hosted demo also answers at `demo.actualbudget.org`. | 44 `<Route>` entries in `FinancesApp.tsx`, desktop and mobile together | A 13, B 25, C 31, D 104, E 2. De-duplicated total 172. With "fix" in the title: 125 |
| Apache Superset | [apache/superset](https://github.com/apache/superset) | `Apache-2.0` | React 18, `react-router-dom` (in `superset-frontend`) | `docker compose -f docker-compose-image-tag.yml up` (or `docker compose up --build` for development). `SUPERSET_LOAD_EXAMPLES=yes` is the default in `docker/.env`, so example datasets and dashboards load. Sign in as `admin`. Source: [Docker Compose docs](https://superset.apache.org/admin-docs/installation/docker-compose). | 46 `path:` entries in `superset-frontend/src/views/routes.tsx` | A 106, B 52, C 33, D 3, E 50. De-duplicated total 240. With "fix" in the title: 205 |
| Cal.diy (was Cal.com) | [calcom/cal.diy](https://github.com/calcom/cal.diy) | `MIT` | React 18 on Next.js (in `apps/web`) | `yarn dx` starts Postgres in Docker and seeds test users. `yarn db-seed` seeds by hand. Source: repository README, "Quick start with `yarn dx`". | 79 `page.tsx` files under `apps/web/app` | A 89, B 59, C 71, D 71, E 54. De-duplicated total 331. With "fix" in the title: 300 |

Licence notes, stated plainly:

- **Actual Budget**: MIT across the repository. No enterprise folder found.
- **Superset**: Apache-2.0. An Apache Software Foundation project.
- **Cal.diy**: MIT. The README says it is a fork of Cal.com "with all enterprise/commercial code removed" and is "strictly recommended for personal, non-production use". The old address `calcom/cal.com` redirects to it, and the PR history came with it. Last commit seen: 13 November 2026.

## Example pull requests

Each one is a merged PR whose title describes a layout or visual fault. Titles were read; the code changes were not.

### Actual Budget

- [#9436](https://github.com/actualbudget/actual/pull/9436) — budget file list squished on mobile (merged 4 Nov 2026).
- [#9335](https://github.com/actualbudget/actual/pull/9335) — long payee names cut off in the rule editor on mobile (27 Oct 2026).
- [#6100](https://github.com/actualbudget/actual/pull/6100) — mobile settings page scrolled sideways (17 Nov 2025).
- [#5900](https://github.com/actualbudget/actual/pull/5900) — overlapping text on mobile (22 Oct 2025).
- [#7515](https://github.com/actualbudget/actual/pull/7515) — checkbox label had poor colour contrast in the notes dialog (15 Apr 2026).

### Apache Superset

- [#43845](https://github.com/apache/superset/pull/43845) — dashboard header information bar overlapped the action buttons at narrow widths (8 Sep 2026).
- [#42911](https://github.com/apache/superset/pull/42911) — chart-type switcher overflowed its panel (10 Aug 2026).
- [#36536](https://github.com/apache/superset/pull/36536) — long dialog title overlapped the close button (27 Apr 2026).
- [#42403](https://github.com/apache/superset/pull/42403) — search highlight unreadable in the dark theme of the SQL editor (29 Jul 2026).
- [#39005](https://github.com/apache/superset/pull/39005) — "select all" button cut off in a dropdown (14 Apr 2026).

### Cal.diy

- [#29046](https://github.com/calcom/cal.diy/pull/29046) — "Continue" button overlapped the Bio text box on small screens during onboarding (29 Apr 2026).
- [#27055](https://github.com/calcom/cal.diy/pull/27055) — search bar overlapped the page title at tablet widths (20 Jan 2026).
- [#24663](https://github.com/calcom/cal.diy/pull/24663) — Routing page scrolled sideways on small phones (23 Dec 2025).
- [#24700](https://github.com/calcom/cal.diy/pull/24700) — long URLs overflowed when creating or editing an event on smaller screens (3 Nov 2025).
- [#25469](https://github.com/calcom/cal.diy/pull/25469) — radio button wrong in dark mode on the booking page (1 Dec 2025).

## Apps considered and not chosen

Nineteen repositories were checked. Counts are queries A / B / C / D / E.

| App | Licence | Front end | Counts | Why not in the top three |
|---|---|---|---|---|
| Grafana (`grafana/grafana`) | `AGPL-3.0` | React 19 | 200 / 208 / 54 / 30 / 66 | Best runner-up. Copyleft licence. Runs with `make run` and sample dashboards from `devenv/setup.sh`, but needs a Go build. |
| PostHog (`PostHog/posthog`) | MIT, except the `ee/` folder (own commercial licence) | React 18 | 273 / 107 / 61 / 131 / 136 | Largest counts, but a heavy local stack (many services). Demo-data path not verified. |
| Metabase (`metabase/metabase`) | AGPL, except the `enterprise/` folder (commercial) | React 19 | 161 / 129 / 82 / 17 / 69 | Copyleft plus enterprise folder. Back end is Clojure, slower to build. |
| Supabase Studio (`supabase/supabase`, `apps/studio`) | `Apache-2.0` | React with TanStack Router, 227 route files | 85 / 50 / 29 / 59 / 64 | Counts cover the whole repository, including the docs and marketing sites, so they overstate Studio. Needs the full Docker stack and starts with an empty project. |
| Appsmith (`appsmithorg/appsmith`) | `Apache-2.0` | React 17 | 74 / 95 / 8 / 14 / 44 | Mostly one editor canvas rather than many screens. Old React version. |
| Twenty (`twentyhq/twenty`) | AGPL-3.0, with files marked `@license Enterprise` under a commercial licence | React 19 | 83 / 38 / 38 / 25 / 71 | Copyleft plus enterprise-marked files. |
| Plane (`makeplane/plane`) | `AGPL-3.0` | React with `react-router` | 67 / 77 / 1 / 12 / 101 | Copyleft. Seed data not verified. |
| Mastodon (`mastodon/mastodon`) | `AGPL-3.0` | React 19 inside a Ruby on Rails app | 58 / 39 / 46 / 47 / 48 | Copyleft. Needs Ruby, Postgres and Redis. Several server-rendered pages are not React. |
| Mattermost (`mattermost/mattermost`) | Mixed: `webapp/` folder Apache-2.0, server AGPL-3.0 or commercial | React 19 | 38 / 38 / 10 / 35 / 13 | Mixed licence is hard to explain in a demo. Lower counts. Sample-data step not verified. |
| Rocket.Chat (`RocketChat/Rocket.Chat`) | MIT, except `ee/` and `apps/meteor/ee/` folders (commercial) | React 19 on Meteor | 35 / 48 / 18 / 38 / 28 | Enterprise folders. Meteor build is slow. |
| Bluesky (`bluesky-social/social-app`) | `MIT` | React Native Web (a phone app compiled for the browser) | 44 / 47 / 32 / 17 / 30 | Not a plain React web page structure. Needs a live network account; no seed data. |
| Ghost (`TryGhost/Ghost`) | `MIT` | Not verified: the admin package files were not found at the paths tried | 35 / 55 / 67 / 11 / 6 | Could not confirm how much of the admin is React today. |
| Excalidraw (`excalidraw/excalidraw`) | `MIT` | React 19 | 21 / 15 / 17 / 32 / 7 | One drawing canvas, not a multi-screen routed app. |
| Outline (`outline/outline`) | Business Source License 1.1 (source-available, not open source; becomes Apache-2.0 on 15 Nov 2030) | React 19 | 25 / 19 / 12 / 47 / 10 | Licence is not open source. |
| Formbricks (`formbricks/formbricks`) | AGPL-3.0, with an `ee` folder under its own licence | React on Next.js | 24 / 29 / 22 / 19 / 10 | Copyleft plus enterprise folder. Low counts. |
| Documenso (`documenso/documenso`) | `AGPL-3.0` | React 19 with `react-router` | 15 / 4 / 7 / 6 / 5 | Copyleft. Too few UI-fix PRs. |
| Hoppscotch, n8n | — | Vue | not counted | Not React (excluded from the brief; not re-checked). |
| Penpot | — | ClojureScript | not counted | Not React in the usual sense (excluded from the brief; not re-checked). |

## How the counts were made

- **When:** 3 December 2026.
- **Tool:** GitHub's public search API, `https://api.github.com/search/issues`, with no sign-in. The same query strings work in the GitHub web search box.
- **Count used:** the `total_count` field the API returned.
- **Queries**, each prefixed with `repo:OWNER/NAME`:
  - **A** `is:pr is:merged in:title (overflow OR overflowing OR truncated OR truncation OR overlap OR overlapping)`
  - **B** `is:pr is:merged in:title (responsive OR misaligned OR alignment OR cutoff OR clipped OR wrapping)`
  - **C** `is:pr is:merged in:title ("dark mode" OR "dark theme" OR contrast)`
  - **D** `is:pr is:merged in:title mobile fix`
  - **E** `is:pr is:merged in:title layout fix`
  - A sixth query, `is:pr is:merged overflow` (the word anywhere in the PR, not only the title), was also run. It is too noisy to use, but for the record: Actual 122, Superset 465, Cal.diy 197, Grafana 561, PostHog 1,900.
- **De-duplicated total (top three only):** every result of A to E was downloaded and PRs appearing in more than one query were counted once. "With fix in the title" is the same list kept only where the title contains a word starting with "fix".
- **By year, de-duplicated list:**
  - Actual: 2023: 30, 2024: 39, 2025: 45, 2026: 58.
  - Superset: 2015–2024: 118 in total, 2025: 35, 2026: 87.
  - Cal.diy: 2021: 17, 2022: 68, 2023: 104, 2024: 38, 2025: 84, 2026: 20 (none after April 2026).
- **Hand check of precision:** the 45 most recent titles that contain "fix" and a fault word were read for each of the top three. Roughly how many describe a visible layout or colour fault: Cal.diy about 42 of 45, Superset about 28 of 45, Actual about 15 of 45. This is a reading of titles by one reviewer, not a measurement.
- **Framework check:** the `react`, `react-dom` and router entries were read in each app's front-end `package.json` on its default branch.
- **Licence check:** the licence field from the GitHub repository API, then the `LICENSE` file itself where the API said "other".
- **Route counts:** counted from the public file listing or the route file named in the table. They count route entries, not distinct screens.

## Limits

- The counts are keyword matches on PR titles. They are not a hand-verified list of UI faults. They include false matches. Examples seen: "counter overflow" in sync code (Actual), "int64 overflow" and docs-site dark-mode fixes (Superset).
- Query D ("mobile fix") is loose. For Actual most of its 104 matches are behaviour bugs on mobile screens, not layout faults. A realistic figure for Actual is nearer 50 to 60 true layout or colour fixes than 172.
- The search does not match word stems. "truncate" and "overlaps" were not searched, so some real fixes are missed.
- The label filter (`label:bug`) was not used. Each project names its labels differently, so the numbers would not compare.
- Supabase counts cover the whole repository, not only Studio. GitHub PR search cannot filter by folder.
- No app was run. The "runs locally" column quotes the projects' own docs. Start-up time, memory need and whether the seed data fills every screen are untested.
- Whether an old fault can be replayed was not tested. That needs checking out the commit before the fix and building it, which gets harder the older the PR is.
- Many Superset faults are inside charts drawn on a canvas. A checker that reads page structure may not detect those. The dashboard, dialog and filter-bar faults are the safer ones to demo.
- Cal.diy: the commercial Cal.com product is no longer developed in this repository. Commits continue (latest seen 13 November 2026) but are mostly small fixes and clean-up. "Actively maintained" is a fair question for this pick.
- Many recent Actual PR titles carry an "[AI]" tag. The project also runs its own screenshot-comparison tests, so some faults there are already caught by other means.
- Ghost's front-end framework could not be confirmed. Mattermost's and PostHog's demo-data steps were not confirmed.
