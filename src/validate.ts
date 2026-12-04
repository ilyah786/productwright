import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Ajv2020 = require('ajv/dist/2020').default;
const here = path.dirname(fileURLToPath(import.meta.url));
const load = (name: string) => JSON.parse(fs.readFileSync(path.join(here, '..', 'schemas', name), 'utf8'));
const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true });
const validators: Record<string, any> = {
  'capture/0.2': ajv.compile(load('capture.schema.json')),
  'findings/0.3': ajv.compile(load('findings.schema.json')),
  'diff/0.1': ajv.compile(load('diff.schema.json')),
  'expect/0.2': ajv.compile(load('expect.schema.json')),
  'workspace/0.1': ajv.compile(load('workspace.schema.json')),
  'verify/0.2': ajv.compile(load('verify.schema.json')),
};

// Returns a list of problems; empty means the document is valid.
export function validate(doc: any): string[] {
  const v = validators[doc?.schema];
  if (!v) return [`unknown schema "${doc?.schema}" (known: ${Object.keys(validators).join(', ')})`];
  return v(doc) ? [] : v.errors.map((e: any) => `${e.instancePath || '/'} ${e.message}`);
}
export function validateFile(file: string): string[] {
  return validate(JSON.parse(fs.readFileSync(file, 'utf8')));
}
