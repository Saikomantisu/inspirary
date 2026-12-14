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

test('reads the collection intro and gives each collection a page address', () => {
  const collection = parseCollection('components-and-patterns.md', `# Components\n\nCode libraries, \`blocks\`, and UI kits.\n\n[Back to the collection](../README.md)\n\n${entry()}`);
  assert.equal(collection.slug, 'components');
  assert.equal(collection.intro, 'Code libraries, blocks, and UI kits.');
});

test('rejects collection names that would clash with other pages', () => {
  assert.throws(() => parseCatalog({ 'resources.md': `# Resources\n\n${entry()}` }), /can't be used as a page address/);
  assert.throws(() => parseCatalog({
    'one.md': `# Icons\n\n${entry()}`,
    'two.md': `# Icons\n\n${entry('https://example.org')}`,
  }), /two.md: collection heading matches one.md/);
});

test('reads optional facts between the description and the tags', () => {
  const facts = '- **Summary:** example UI kit\n- **Pricing:** Free and paid\n- **License:** MIT\n- **Works with:** React, Vue\n';
  const collection = parseCollection('components.md', `# Components\n\n${entry().replace('- **Tags:**', `${facts}- **Tags:**`)}`);
  const [resource] = collection.resources;
  assert.deepEqual(resource.facts, { summary: 'example UI kit', pricing: 'Free and paid', license: 'MIT', worksWith: ['React', 'Vue'] });
  assert.doesNotMatch(resource.descriptionHtml, /Pricing|Summary/);
  assert.deepEqual(parseCollection('components.md', `# Components\n\n${entry()}`).resources[0].facts, {});
});

test('rejects unknown fact fields and pricing values', () => {
  const withLine = (line: string) => `# Components\n\n${entry().replace('- **Tags:**', `${line}\n- **Tags:**`)}`;
  assert.throws(() => parseCollection('components.md', withLine('- **Price:** Free')), /unknown field "Price"/);
  assert.throws(() => parseCollection('components.md', withLine('- **Pricing:** $9 a month')), /set Pricing to/);
});
