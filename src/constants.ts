// The one place the tool's name lives: change it here (and "name"/"bin" in package.json) and nowhere else.
export const TOOL_NAME = 'productwright';
export const TOOL_VERSION = '0.1.0';
export const CAPTURE_SCHEMA = 'capture/0.2';
export const FINDINGS_SCHEMA = 'findings/0.3';
export const DIFF_SCHEMA = 'diff/0.1';
// The share of volatile names over which a screen is flagged as too broad (fails with --strict). Provisional. docs/compare-verify.md, section 6b, says how the share is counted.
export const VOLATILE_SHARE = 0.5;
export const EXPECT_SCHEMA = 'expect/0.2';
export const WORKSPACE_SCHEMA = 'workspace/0.1';
export const VERIFY_SCHEMA = 'verify/0.2';
export const SCREEN_MAP_SCHEMA = 'screens/0.1';

// The default grid. Every screen is opened once per combination.
export const DEFAULT_GRID = {
  widths: [320, 390, 768, 1440],
  text: ['default', 'largest'] as const,
  themes: ['light', 'dark'] as const,
};
// Viewport height per width, and the browser default font size that "largest" means (Chrome's "Very large" setting).
export const HEIGHT_FOR_WIDTH: Record<number, number> = { 320: 568, 390: 844, 768: 1024, 1440: 900 };
export const LARGEST_TEXT_PX = 24;
export const DEFAULT_TEXT_PX = 16;

// Thresholds a project can override in its config. "house" shows an example of a stricter house value.
export const DEFAULT_THRESHOLDS = {
  touchTargetPx: 24,        // WCAG 2.2 AA minimum; a house value might be 44
  layoutShift: 0.1,         // cumulative layout shift, Core Web Vitals "good" limit
  clippedLinePx: 2,         // a text line cut by more than this is a finding
  settleMutations: 20,      // DOM changes in the last second of the wait that mean "the page never settles"
};
// A link counts as "inside a sentence" (src/inline-target.ts) when its line box container holds at least this many words that count; that file says which words count. Provisional.
export const INLINE_SENTENCE_MIN_WORDS = 3;
// "Screen replaced": the comparison reports a gap and lists no verdicts for a capture when BOTH hold:
//   text:      under REPLACED_MATCH_RATE of the texts and names of the smaller capture are found in the other one (in any order), and
//   structure: under REPLACED_PAIRED_RATE of the elements of the larger capture were paired with an element of the other one.
// Text alone would call a reloaded list, a re-sorted list or a dashboard with new amounts "replaced"; structure alone would miss nothing
// but has the thinner margin. The saved runs do not fix either number: every pair of a change that kept its page scores 0.99 or more
// on both, and the one replaced page scores 0.21 and 0.46. One half, and the midpoint between 0.46 and 0.99, were taken.
// Provisional: the three limits rest on one replaced page (docs/compare-verify.md, "Screen replaced").
export const REPLACED_MATCH_RATE = 0.5;
export const REPLACED_PAIRED_RATE = 0.7;
export const REPLACED_MIN_ELEMENTS = 10;   // smaller captures are always compared: a rate over a handful of elements means little

export type Thresholds = typeof DEFAULT_THRESHOLDS;

// Lets a page script read the role and accessible name the browser computes for an element (Element.computedRole, computedName).
export const BROWSER_FLAG = '--enable-blink-features=ComputedAccessibilityInfo';
// A line of an expect file that reaches more than this share of a screen's elements is flagged as too broad (screens of TOO_BROAD_MIN_ELEMENTS or more).
// Why 0.3: see docs/compare-verify.md, "Too broad". Provisional, like the replaced limits.
export const TOO_BROAD_SHARE = 0.3;
export const TOO_BROAD_MIN_ELEMENTS = 20;
