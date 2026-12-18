import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOgCard, categoryTint, nameFontSize, type OgNode } from '../src/lib/og-card.ts';

const text = (node: OgNode | string): string => typeof node === 'string'
  ? node
  : [node.props.children ?? []].flat().map((child) => text(child as OgNode | string)).join(' ');
const card = (extra = {}) => buildOgCard({
  name: 'dithercn', summary: 'dithered shaders and UI for shadcn/ui', categoryId: 'components-and-patterns',
  categoryName: 'Components', domain: 'dithercn.dev', logo: 'data:image/png;base64,', ...extra,
});

test('shows the brand, category, name, summary and domain', () => {
  const content = text(card({ screenshot: 'data:image/jpeg;base64,' }));
  for (const part of ['Inspirary', 'COMPONENTS', 'dithercn', 'Dithered shaders and UI for shadcn/ui', 'dithercn.dev']) {
    assert.ok(content.includes(part), `missing ${part}`);
  }
  assert.ok(!content.includes('Preview coming soon'));
});

test('falls back to the first letter when a site has no screenshot', () => {
  const content = text(card({ name: 'Dokedu Icons', categoryId: 'assets', categoryName: 'Assets' }));
  assert.ok(content.includes('D') && content.includes('Preview coming soon'));
});

test('shrinks long names and leaves short ones large', () => {
  assert.equal(nameFontSize('dithercn'), 76);
  assert.ok(nameFontSize('Dokedu Icons') < 76);
  assert.equal(nameFontSize('Craftwork Inspiration'), 52);
});

test('gives unknown categories the soft accent colour', () => {
  assert.equal(categoryTint('assets'), '#e2f49b');
  assert.equal(categoryTint('something-new'), '#e3efeb');
});
