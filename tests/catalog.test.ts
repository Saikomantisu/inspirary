import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseCatalog, parseCollections, parseResource } from '../src/lib/catalog.ts';

const readme = (name = 'Components') => `# ${name}\n\nCode libraries, \`blocks\`, and UI kits.\n\n[Back to the collection](../../README.md)\n`;
const resource = ({ name = 'Example', url = 'https://example.com/', added = '2026-12-01', extra = '' } = {}) =>
  `---\nname: ${name}\nurl: ${url}\nadded: ${added}\n${extra}tags: ui, component-library\n---\n\nA [guide](https://example.com/guide) to UI. See the [gallery](/inspirary/).\n`;

test('reads one resource file and preserves inline links', () => {
  const item = parseResource('collections/components/example.md', resource());
  assert.equal(item.slug, 'example');
  assert.equal(item.added, '2026-12-01');
  assert.deepEqual(item.tags, ['ui', 'component-library']);
  assert.match(item.descriptionHtml, /<a href="https:\/\/example.com\/guide" target="_blank" rel="noopener">guide<\/a>/);
  assert.match(item.descriptionHtml, /<a href="\/inspirary\/">gallery<\/a>/);
  assert.match(item.descriptionText, /A\s+guide\s+to UI/);
});

test('lists resources newest first, then by name, and reads the collection intro', () => {
  const [collection] = parseCollections({
    '../../collections/components-and-patterns/README.md': readme(),
    '../../collections/components-and-patterns/older.md': resource({ name: 'Older', url: 'https://older.dev/', added: '2026-10-01' }),
    '../../collections/components-and-patterns/zeta.md': resource({ name: 'Zeta', url: 'https://zeta.dev/' }),
    '../../collections/components-and-patterns/alpha.md': resource({ name: 'Alpha', url: 'https://alpha.dev/' }),
    '../../collections/TEMPLATE.md': resource(),
  });
  assert.equal(collection.id, 'components-and-patterns');
  assert.equal(collection.slug, 'components');
  assert.equal(collection.intro, 'Code libraries, blocks, and UI kits.');
  assert.deepEqual(collection.resources.map(({ name }) => name), ['Alpha', 'Zeta', 'Older']);
});

test('names the file a resource should be saved as', () => {
  assert.throws(() => parseResource('collections/components/my-site.md', resource({ name: 'Second example' })),
    /name the file second-example\.md .*collections\/components\/second-example\.md/);
});

test('asks for missing fields, a real date, and a collection folder', () => {
  assert.throws(() => parseResource('collections/components/example.md', '---\nname: Example\n---\n\nText.'),
    /add "url", "added", "tags"/);
  assert.throws(() => parseResource('collections/components/example.md', resource({ added: '2026-02-30' })), /as YYYY-MM-DD/);
  assert.throws(() => parseResource('collections/components/example.md', '## [Example](https://example.com/)'), /front matter/);
  assert.throws(() => parseCollections({ 'collections/example.md': resource() }), /move this file into a collection folder/);
  assert.throws(() => parseCollections({ 'collections/components/example.md': resource() }), /add a README.md/);
});

test('rejects duplicate destination URLs across categories', () => {
  assert.throws(() => parseCatalog({
    'collections/one/README.md': readme('One'),
    'collections/one/example.md': resource(),
    'collections/two/README.md': readme('Two'),
    'collections/two/example.md': resource({ url: 'https://EXAMPLE.com' }),
  }), /collections\/two\/example\.md: duplicate URL for Example \(already in collections\/one\/example\.md\)/);
});

test('rejects collection names that would clash with other pages', () => {
  assert.throws(() => parseCatalog({ 'collections/resources/README.md': readme('Resources'), 'collections/resources/example.md': resource() }),
    /can't be used as a page address/);
  assert.throws(() => parseCatalog({
    'collections/one/README.md': readme('Icons'),
    'collections/one/example.md': resource(),
    'collections/two/README.md': readme('Icons'),
    'collections/two/other.md': resource({ name: 'Other', url: 'https://example.org' }),
  }), /collections\/two\/README.md: collection heading matches collections\/one\/README.md/);
});

test('reads optional facts from the front matter', () => {
  const extra = 'summary: example UI kit\npricing: Free and paid\nlicense: MIT\nworks-with: React, Vue\n';
  const item = parseResource('collections/components/example.md', resource({ extra }));
  assert.deepEqual(item.facts, { summary: 'example UI kit', pricing: 'Free and paid', license: 'MIT', worksWith: ['React', 'Vue'] });
  assert.doesNotMatch(item.descriptionHtml, /Pricing|Summary/);
  assert.deepEqual(parseResource('collections/components/example.md', resource()).facts, {});
});

test('rejects unknown fields and pricing values', () => {
  assert.throws(() => parseResource('collections/components/example.md', resource({ extra: 'price: Free\n' })), /:5: unknown field "price"/);
  assert.throws(() => parseResource('collections/components/example.md', resource({ extra: 'pricing: $9 a month\n' })), /set "pricing" to/);
  assert.throws(() => parseResource('collections/components/example.md', resource({ extra: 'tags: ui\n' })), /"tags" appears twice/);
});

test('the template is a valid resource', () => {
  const item = parseResource('collections/assets/site-name.md', readFileSync(new URL('../collections/TEMPLATE.md', import.meta.url), 'utf8'));
  assert.equal(item.name, 'Site Name');
});
