// Severity policy. A checker's own severity is kept on every finding as `checkerSeverity`; `severity` is what a plain run acts on.
// The rule: a rule may fail a run alone only when it is clean on the fixed pages of the test set
// and has caught at least one failure there by an error. Those rules are listed under "failsAlone". Every other rule's errors are warnings
// in a plain run, and fail a run only in compare mode, when the finding is new and the rule is not listed as warning-only (src/compare.ts counts those by `checkerSeverity`).
// A plain run is not a product mode; compare is. The list is computed from scored runs on the test set (the file's `basis` says how); nobody picks a rule by hand.
import fs from 'node:fs';
import type { Severity } from './types.ts';

// The list in rule-policy.json is provisional (see its `status` and `note`): it is computed from one test set, the same one it is scored on.
export type RulePolicy = { failsAlone: string[]; basis: string; status?: string; note?: string; warningOnly?: string[]; warningOnlyNote?: string };
export const RULE_POLICY: RulePolicy = JSON.parse(fs.readFileSync(new URL('./rule-policy.json', import.meta.url), 'utf8'));

export function effectiveSeverity(checker: string, rule: string, native: Severity, policy: RulePolicy = RULE_POLICY): Severity {
  return native === 'error' && !policy.failsAlone.includes(`${checker}/${rule}`) ? 'warning' : native;
}

// "warningOnly": a rule the author has decided is never an error, not even as a new finding in a comparison. The checker's own word is capped
// before anything else reads it. Applied when a run is made and again when two saved runs are compared, so old runs follow the current list.
export function capSeverity(checker: string, rule: string, native: Severity, policy: RulePolicy = RULE_POLICY): Severity {
  return native === 'error' && (policy.warningOnly || []).includes(`${checker}/${rule}`) ? 'warning' : native;
}

// Merges a computed policy with the one on file: "failsAlone" and "basis" come from the computed one. "warningOnly" and its note are the author's,
// and "status" and "note" are written by hand: all four are kept as they are on file. Changes neither argument.
// A "warningOnly" that is not a list of texts is refused: written back, it would cap other rules than the author listed, or none.
export function mergePolicy(computed: RulePolicy, existing: Partial<RulePolicy> | null | undefined): RulePolicy {
  const w: unknown = existing?.warningOnly;
  if (w !== undefined && !(Array.isArray(w) && w.every((x) => typeof x === 'string'))) throw new Error('the policy file\'s "warningOnly" must be a list of texts, each "checker/rule"; nothing was written');
  return { ...(existing?.status !== undefined ? { status: existing.status } : {}), ...(existing?.note !== undefined ? { note: existing.note } : {}),
    failsAlone: [...computed.failsAlone], basis: computed.basis,
    ...(w !== undefined ? { warningOnly: [...(w as string[])] } : {}), ...(existing?.warningOnlyNote !== undefined ? { warningOnlyNote: existing.warningOnlyNote } : {}) };
}
// Writes a computed policy to the policy file, merged with what is on file (see mergePolicy). The list on file today was not written by it: it was computed by harness/policy-proposal.mjs and entered by hand.
export function writePolicyFile(file: string | URL, computed: RulePolicy): RulePolicy {
  const merged = mergePolicy(computed, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
  fs.writeFileSync(file, JSON.stringify(merged, null, 1) + '\n'); return merged;
}
