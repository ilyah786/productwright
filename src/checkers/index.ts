import type { Checker } from '../types.ts';
import { axe } from './axe.ts';
import { layoutInspector } from './layout-inspector.ts';
import { renderlint } from './renderlint.ts';
import { recordRules } from './record-rules.ts';

// Order matters for checkers that touch the live page: the ones that only read go first, renderlint (which scrolls) last.
export const ALL_CHECKERS: Checker[] = [recordRules, axe, layoutInspector, renderlint];
export function pickCheckers(names?: string[]): Checker[] {
  if (!names || !names.length) return ALL_CHECKERS;
  const out = ALL_CHECKERS.filter((c) => names.includes(c.id));
  const unknown = names.filter((n) => !ALL_CHECKERS.some((c) => c.id === n));
  if (unknown.length) throw new Error(`unknown checker: ${unknown.join(', ')} (known: ${ALL_CHECKERS.map((c) => c.id).join(', ')})`);
  return out;
}
