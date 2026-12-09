import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCatalog, parseCollection } from '../src/lib/catalog.ts';

const entry = (url = 'https://example.com/') => `## [Example](${url})\n\nA [guide](https://example.com/guide) to UI. See the [gallery](/inspirary/).\n\n- **Tags:** ui, component-library`;

test('adds resources from one Markdown edit and preserves inline links', () => {
  const collection = parseCollection('components.md', `# Components\n\n${entry()}\n\n${entry('https://example.org').replace('[Example]', '[Second example]')}`);
  assert.equal(collection.resources.length, 2);
  assert.match(collection.resources[0].descriptionHtml, /<a href="https:\/\/example.com\/guide" target="_blank" rel="noopener">guide<\/a>/);
  assert.match(collection.resources[0].descriptionHtml, /<a href="\/inspirary\/">gallery<\/a>/);
  assert.deepEqual(collection.resources[1].tags, ['ui', 'component-library']);
  assert.equal(collection.resources[1].slug, 'second-example');
  assert.match(collection.resources[0].descriptionText, /A\s+guide\s+to UI/);
});

test('reports the source line for a malformed entry', () => {
  assert.throws(() => parseCollection('components.md', '# Components\n\n## Example'), /components.md:3:/);
});

test('rejects duplicate destination URLs across categories', () => {
  assert.throws(() => parseCatalog({
    'one.md': `# One\n\n${entry()}`,
    'two.md': `# Two\n\n${entry('https://EXAMPLE.com')}`,
  }), /two.md: duplicate URL.*one.md/);
});
