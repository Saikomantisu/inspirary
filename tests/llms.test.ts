import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCollection } from '../src/lib/catalog.ts';
import { buildLlmsTxt } from '../src/lib/llms.ts';

const collection = parseCollection('assets.md', '# Assets\n\n## [Reicon](https://reicon.dev)\n\nA free [icon](https://reicon.dev/icons)\nlibrary.\n\n- **Tags:** icons');

test('lists every resource with its Inspirary page and a one-line description', () => {
  const text = buildLlmsTxt([collection], new URL('https://www.inspirary.xyz'), '/', 'https://github.com/example/inspirary');
  assert.match(text, /^# Inspirary\n\n> A free, open source directory of 1 hand-picked/);
  assert.match(text, /## Assets \(1\)\n\n- \[Reicon\]\(https:\/\/www\.inspirary\.xyz\/resources\/assets\/reicon\/\): A free icon library\./);
  assert.match(text, /\(https:\/\/www\.inspirary\.xyz\/sponsor\/\)/);
  assert.match(text, /\[About Inspirary\]\(https:\/\/www\.inspirary\.xyz\/about\/\)/);
});
