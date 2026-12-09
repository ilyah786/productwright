# What a first-run command must do

Written on 4 December 2026, before the command was built. The command was built later and is not included in this repository; its known limits are in `docs/known-limits.md`. This is the list of steps that had to be taken by hand to get two apps running and captured (Actual Budget, then Apache Superset: `docs/second-app-superset.md`), turned into what one command would have to do, ask or refuse. Each item says where it came from.

A first run has two halves with different rules. **Set-up** may use the network (clone, install, build, load data). **Capture** may not: the app's server and the browser both start with the network closed. The command must keep the two apart and say which half it is in.

## 1. Find out what the app needs, before installing anything

| # | The command must | Came from |
|---|---|---|
| 1 | Read the versions the app asks for (language runtimes, package manager) and compare them with the machine; stop with the exact install line when one is missing | Superset wanted Node 24 and the machine had 22; Python had to be 3.11 or later |
| 2 | Find every lockfile the commits to be checked use, and group the commits by lockfile, so each group is installed once | Three Superset fixes used two lockfiles; six builds needed two installs, not six |
| 3 | Say plainly when the app has more than one part (a server and a built frontend) and which part each commit changes | Superset: a Python server and a webpack bundle. Actual Budget: one dev server |
| 4 | Install with package install scripts off, and say so; when the build then fails, say which script it needed and let the user allow that one | Both apps built with scripts off |

## 2. Get one copy of the app running

| # | The command must | Came from |
|---|---|---|
| 5 | Ask for, or write, the app's local configuration: where its data lives, a test-only secret, and the feature flags the change needs | Superset needed a config file, and two of the three fixes only show with a feature flag on. The flags were found by reading the pull requests |
| 6 | Create the app's database and its first account with a generated test password, kept in a local file that is never printed and never committed | Superset: migrate, create admin, initialise roles |
| 7 | Load data, or say that the screens will be empty | Superset's example data took 157 s and downloads from the network |
| 8 | Hold everything that does not change between the two commits at one version, and say which | Superset's server was held at one commit and only the built frontend was swapped. This is a choice the user must see: a change that needs both halves cannot be checked this way |
| 9 | Start the server with the network closed, wait for a health address, and stop everything it started when the run ends | Both apps. Actual Budget's dev server left build watchers behind; Superset reads its asset list once at start, so it must be restarted for every build |
| 10 | Keep one port, one data folder and one asset folder per run, and refuse to start a second run on them | Two runs that share a port or a symlink overwrite each other. On a shared machine the browser is also a shared resource and runs queue |

## 3. Know the screens

| # | The command must | Came from |
|---|---|---|
| 11 | Build the screen list from the app's routes, and say when it found none | `map` found the routes of Actual Budget and **0 screens** in Superset, whose routes are a table of constants. The list was written by hand |
| 12 | Open every screen once and report where it landed | A hand-written address redirected; the run reported the gap ("asked for one address, landed on another"). The command should offer the landed address as the fix |
| 13 | Let the user name the app's own test attribute | Superset marks elements with `data-test`; the tool reads only `data-testid`, so no element there has a test id |

## 4. Get past the first screen

| # | The command must | Came from |
|---|---|---|
| 14 | Detect that the app sends a fresh visitor somewhere else (a login page, a welcome screen) and ask for the steps, offering a recorded sign-in | Both apps. Every capture starts in a fresh browser context, so the steps run for every capture |
| 15 | When the steps fail, show what is on the page: its address, its inputs and buttons, its console errors | The first Superset sign-in step waited for an element that was in the page and hidden. It timed out after 60 s with no hint; a one-off page dump found it |
| 16 | Wait for the screen to be drawn, by a rule the user can see and change | List pages draw rows after an API call; a fixed wait is either slow or wrong. On Superset the hand-written wait named an element that never came on list pages: each of those captures took about a minute instead of about 8 s, the capture itself was complete, and nothing reported the wasted wait |
| 17 | Close whatever covers the screen (tour notices, cookie bars), or report it as covering | Actual Budget's tour notice covered table rows and gave false errors until it was closed |

## 5. Make two runs of one commit the same

| # | The command must | Came from |
|---|---|---|
| 18 | Run the same commit twice before any comparison, and refuse to compare while the two runs differ | Actual Budget: a quarter of all findings differed until random numbers were seeded in the page and its workers. Superset: 244 elements differed |
| 19 | Say what differs, by measure and with one example, so the cause can be named | Superset's 244 were all one text, "N minutes ago" |
| 20 | Treat the server's clock as part of the run. The browser's frozen clock does not reach text the server writes | Superset writes relative times on the server. The fix was to set every timestamp in its local data to one old date; after that two runs gave 0 differences of 17,484 findings |
| 21 | List every address outside the machine that the app asked for, and let the user refuse each by name | Actual Budget asked for release notes; Superset for a telemetry pixel. Both were blocked by the sandbox; refusing them by name keeps the console clean. Superset also asks for a local service-worker file the build does not hold: six console errors in every capture, which the command should report once |

## 6. Choose what to capture for a change

| # | The command must | Came from |
|---|---|---|
| 22 | Propose screens from the files the change touches, and say when a touched file is shared by every screen | The Superset navbar fix touches one shared component: every screen is "touched" |
| 23 | Ask for widths, and offer the ones the change's own description names | Every layout fix here shows at one range only: 520 to 700 px, under about 820 px, 700 and 1280 px. Whether the default widths would have shown them was not tested |
| 24 | Keep the description and the diff of the change beside the run, for the session that writes the expect file | The blind sessions were given both; the descriptions were fetched from the public repository, which needs the network |
| 25 | Take the capture after the change only once the expect file is written and locked, and keep the commands of every comparison | On Superset the after captures were on disk before the blind session wrote its files; only its brief kept it from them. The twelve comparison commands were typed and not saved |

## 7. What it must not do

- Reach the network in the capture half, or start a browser before the network is closed.
- Use a real account or a real password. Test accounts only, created by the command.
- Change the app's repository: checkouts go to separate work folders.
- Call a run "passed" when a screen could not be opened, signed in or drawn.

## 8. What stays manual

- Choosing which changes to check and reading whether a reported fault is the right one.
- Deciding that a server can be held at one commit.
- Writing the expect file (a session that has seen no run output), and the one accept line that may be added after the first comparison.
