// @yitec/renderlint ships no types. Only what src/checkers/renderlint.ts calls is described here.
declare module '@yitec/renderlint/playwright' {
  import type { Page } from 'playwright';
  export function renderlint(page: Page, name?: string, options?: Record<string, unknown>): Promise<any[]>;
}
