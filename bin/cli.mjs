#!/usr/bin/env node
// Thin launcher. In a clone it runs the TypeScript of src/, which Node 22.18+ runs directly.
// The npm package holds dist/ (built by scripts/build.ts) and no src/, because Node does not run TypeScript inside node_modules.
import fs from 'node:fs';
await import(fs.existsSync(new URL('../src/cli.ts', import.meta.url)) ? '../src/cli.ts' : '../dist/cli.js');
