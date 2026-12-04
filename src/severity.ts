// Severity policy. A checker's own severity is kept on every finding as `checkerSeverity`; `severity` is what a plain run acts on.
// The rule: a rule may fail a run alone only when it is clean on the fixed pages of the test set
// and has caught at least one failure there by an error. Those rules are listed under "failsAlone". Every other rule's errors are warnings
// in a plain run, and fail a run only in compare mode, when the finding is new (src/compare.ts counts those by `checkerSeverity`).
// A plain run is not a product mode; compare is. A scoring script (not in this repository yet) writes the list from the scored runs; nobody types it.
import fs from 'node:fs';
import type { Severity } from './types.ts';

// The list in rule-policy.json is provisional (see its `status` and `note`): it came from a test set that has been withdrawn.
export type RulePolicy = { failsAlone: string[]; basis: string; status?: string; note?: string };
export const RULE_POLICY: RulePolicy = JSON.parse(fs.readFileSync(new URL('./rule-policy.json', import.meta.url), 'utf8'));

export function effectiveSeverity(checker: string, rule: string, native: Severity, policy: RulePolicy = RULE_POLICY): Severity {
  return native === 'error' && !policy.failsAlone.includes(`${checker}/${rule}`) ? 'warning' : native;
}
