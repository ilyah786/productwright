import type { Thresholds } from './constants.ts';

export type Client = 'web' | 'admin' | 'ios' | 'android' | 'desktop';   // only 'web' captures are built today
export type Box = [x: number, y: number, w: number, h: number];
export type Conditions = { width: number; height: number; text: 'default' | 'largest'; theme: 'light' | 'dark' };

export type CaptureElement = {
  sel: string;                 // stable-as-possible CSS selector
  tag: string;
  depth?: number;              // how deep the element is in the document; with the document order of `elements` this gives every element's ancestors
  role?: string;               // the role the browser computes; the role attribute when it does not say
  name?: string;               // accessible name as the browser computes it (left out when it equals the text)
  bg?: string;                 // the first opaque background colour behind the text, when it is a plain colour
  contrast?: number;           // contrast ratio of the text colour over bg
  seen?: { cut: number; out: number; covered: number; by?: string };   // of five sample points: how many are outside a box that hides overflow (cut), outside a box that scrolls (out), or under an unrelated element (covered; by: its selector). Absent when all can be seen.
  text?: string;               // own text, first 80 characters
  box: Box;                    // in page coordinates (scroll included)
  scroll?: [scrollWidth: number, scrollHeight: number, clientWidth: number, clientHeight: number];
  style: Record<string, string>; // only the computed styles that matter, only when not the default
  clip?: Box;                  // the box that clips this element (nearest overflow-clipping ancestors, intersected)
  lines?: Box[];               // boxes of the element's own text lines (first 8)
  interactive?: boolean;
  inSentence?: boolean;        // a link inside a sentence (src/inline-target.ts): not held to the touch-target size
  marks?: string[];            // names of "regions of interest" this element carries (see runner option markAttribute)
};

export type Capture = {
  schema: string;
  tool: { name: string; version: string };
  client: Client;              // which client of the product this is a capture of
  screen: { id: string; url: string; landedUrl: string; state: string };   // landedUrl: the address the page was on when it was captured
  conditions: Conditions;
  got: { innerWidth: number; innerHeight: number; clientWidth: number; scrollWidth: number; scrollHeight: number; devicePixelRatio: number; rootFontSizePx: number; defaultFontSizePx: number; colorScheme: 'light' | 'dark' };
  takenAt: string;
  timing: { loadMs: number; captureMs: number };
  stability: { networkIdle: boolean; mutationsInLastSecond: number; loading: string[] };   // loading: indicators still on a near-empty screen when the wait ended
  console: { type: string; text: string }[];
  pageErrors: string[];
  failedRequests: { url: string; reason: string }[];
  layoutShift: { cls: number; entries: { value: number; time: number; sources: string[] }[] };
  elements: CaptureElement[];
  elementsTruncated: boolean;
  a11y: string;                // accessibility tree as an ARIA snapshot (YAML text)
};

export type RuleKind = 'fit' | 'contrast' | 'target' | 'name' | 'shift' | 'blank' | 'other';
export type Severity = 'error' | 'warning' | 'info';

export type Finding = {
  id: string;                  // hash of screen, state, conditions, checker, rule, element anchor and an ordinal. No selector path in it, so it survives a wrapper being added or removed.
  client: Client;
  // against the base run: new in this run, or already there. 'not-compared' when the run had no base.
  // 'revealed': new as a finding, on an element that was hidden or covered before and is visible now with nothing else changed on it (diff.ts `revealed`).
  status: 'new' | 'present' | 'not-compared' | 'revealed';
  matched?: 'element' | 'group' | 'moved' | 'anchor';   // why it is 'present': the same element has it in the base; it changed hands inside a group of elements that moved together; or (no captures to compare) a finding with the same anchor is in the base
  screen: string;
  state: string;
  conditions: Conditions;
  element: { selector: string; anchor: string; box?: Box; text?: string } | null;   // null for page-level findings
  rule: { id: string; checker: string; checkerVersion: string; licence: string; kind: RuleKind };
  severity: Severity;          // what the run acts on, after the severity policy (src/rule-policy.json)
  checkerSeverity: Severity;   // what the checker itself said
  message: string;
  measured?: { value: number | string; unit: string };
  threshold?: { value: number | string; unit: string; source: 'checker-default' | 'config' };
  screenshot: string | null;   // path of a cropped screenshot, relative to the findings file
};

export type FindingsFile = {
  schema: string;
  tool: { name: string; version: string };
  run: { startedAt: string; finishedAt: string; checkers: { id: string; version: string; licence: string }[]; thresholds: Thresholds; repeat: { time?: number; seed?: number; offline?: boolean }; unseededWorkers: { screen: string; at: string; url: string }[]; largestTextPx: number; comparedWith: { startedAt: string; screens: number; findings: number } | null };
  coverage: { selected: string[]; checked: string[]; gaps: { screen: string; reason: string }[]; ratio: number };
  verdict: { pass: boolean; findings: number; errors: number; warnings: number; newErrors: number | null; newWarnings?: number; revealedFaults?: number; worsened: number | null; goneControls?: number; replacedErrors?: number; gaps: number; byClient: Record<string, { pass: boolean; errors: number; newErrors: number | null; worsened: number | null }> };   // pass: no gap and no error (with a base: no new error and no element that got worse)
  findings: Finding[];
};

export type CheckerContext = { conditions: Conditions; thresholds: Thresholds; thresholdSource: Record<string, 'checker-default' | 'config'>; tmpDir: string };
// What a plug-in returns: a finding without the fields the runner fills in.
export type RawFinding = Omit<Finding, 'id' | 'client' | 'status' | 'checkerSeverity' | 'screen' | 'state' | 'conditions' | 'screenshot' | 'rule' | 'element'> & { rule: string; kind: RuleKind; element: { selector: string; box?: Box; text?: string } | null };
// A plug-in. `judge` reads the capture only; `inspect` gets the live page. A checker has one or both.
export type Checker = {
  id: string;
  version: string;
  licence: string;
  judge?: (capture: Capture, ctx: CheckerContext) => RawFinding[];
  inspect?: (page: import('playwright').Page, capture: Capture, ctx: CheckerContext) => Promise<RawFinding[]>;
};

// files: the screen's entry files, whose imports are followed. declaredIn: files that name the route (a change there touches the screen) but whose imports are not followed.
export type Screen = { id: string; route: string; url?: string; files: string[]; declaredIn?: string[]; states?: { id: string; url?: string }[] };
export type ScreenMap = { schema: string; root: string; framework: string; screens: Screen[]; shared: string[] };
