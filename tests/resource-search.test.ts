import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseCollection } from '../src/lib/catalog.ts';
import { findResources, indexResource } from '../src/lib/resource-search.ts';

const resources = ['components-and-patterns', 'section-galleries', 'landing-pages', 'app-interfaces'].flatMap((category) => {
  const file = `collections/${category}.md`;
  const collection = parseCollection(file, readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
  return collection.resources.map((resource) => ({
    ...resource,
    category,
    search: indexResource(resource.name, resource.descriptionText, resource.tags),
  }));
});

test('finds React pricing resources from a stack query or a plain-language request', () => {
  const matches = findResources(resources, 'pricing + React');
  assert.ok(matches.some(({ name }) => name === 'Watermelon UI'));
  assert.ok(matches.every(({ tags }) => tags.includes('react') && tags.includes('pricing')));
  assert.deepEqual(findResources(resources, 'I need a pricing section for React'), matches);
});

test('combines an existing topic tag with search terms and category', () => {
  const matches = findResources(resources, 'Tailwind', 'components-and-patterns', 'pricing');
  assert.ok(matches.some(({ name }) => name === 'Ruixen UI'));
  assert.ok(matches.every(({ category, tags }) =>
    category === 'components-and-patterns' && tags.includes('pricing') && tags.includes('tailwind')));
  assert.deepEqual(findResources(resources, 'Tailwind', 'landing-pages', 'pricing'), []);
});

test('prioritizes topic tags over passing mentions and recognizes singular hero', () => {
  const [pricing] = findResources(resources, 'pricing');
  assert.ok(pricing.tags.includes('pricing'));
  assert.ok(findResources(resources, 'hero section').some(({ name }) => name === 'Supahero'));
  assert.equal(findResources(resources, 'Mobbin')[0].name, 'Mobbin');
});
