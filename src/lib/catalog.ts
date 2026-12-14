import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt({ html: false });

markdown.renderer.rules.link_open = (tokens, index, options, _env, renderer) => {
  const link = tokens[index];
  if (/^(?:https?:)?\/\//i.test(link.attrGet('href') ?? '')) {
    link.attrSet('target', '_blank');
    link.attrSet('rel', 'noopener');
  }
  return renderer.renderToken(tokens, index, options);
};

interface Resource {
  name: string;
  slug: string;
  url: string;
  added: string;
  descriptionHtml: string;
  descriptionText: string;
  tags: string[];
  facts: ResourceFacts;
}

export interface ResourceFacts {
  summary?: string;
  pricing?: string;
  license?: string;
  worksWith?: string[];
}

// Optional fields. Each is filled only after checking the resource's own site.
const factFields = { summary: 'summary', pricing: 'pricing', license: 'license', 'works-with': 'worksWith' } as const;
const requiredFields = ['name', 'url', 'added', 'tags'];
const fieldNames = [...requiredFields.slice(0, 3), ...Object.keys(factFields), 'tags'];
export const pricingValues = ['Free', 'Free and paid', 'Paid'];
export const templateFile = 'collections/TEMPLATE.md';

export function slugify(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Reads the simple `key: value` front matter at the top of a resource file. */
function readFrontMatter(file: string, source: string) {
  const lines = source.replace(/^﻿/, '').split(/\r?\n/);
  const close = lines.indexOf('---', 1);
  if (lines[0] !== '---' || close < 0) throw new Error(`${file}: start the file with front matter between two --- lines`);
  const fields = new Map<string, string>();
  for (let index = 1; index < close; index += 1) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const field = /^([a-z-]+):\s*(.*)$/.exec(line);
    if (!field) throw new Error(`${file}:${index + 1}: write each field as "name: value"`);
    const [, key, raw] = field;
    if (!fieldNames.includes(key)) throw new Error(`${file}:${index + 1}: unknown field "${key}"; use ${fieldNames.join(', ')}`);
    if (fields.has(key)) throw new Error(`${file}:${index + 1}: "${key}" appears twice`);
    let value = raw.trim();
    if (/^".*"$/.test(value)) value = JSON.parse(value) as string;
    if (!value) throw new Error(`${file}:${index + 1}: fill in "${key}" or remove the line`);
    fields.set(key, value);
  }
  const missing = requiredFields.filter((key) => !fields.has(key));
  if (missing.length) throw new Error(`${file}: add ${missing.map((key) => `"${key}"`).join(', ')} to the front matter`);
  return { fields, body: lines.slice(close + 1).join('\n').trim() };
}

export function parseResource(file: string, source: string): Resource {
  const { fields, body: description } = readFrontMatter(file, source);
  const name = fields.get('name')!;
  const url = fields.get('url')!;
  if (!URL.canParse(url) || !['http:', 'https:'].includes(new URL(url).protocol)) {
    throw new Error(`${file}: set "url" to the resource's HTTP(S) address`);
  }
  const added = fields.get('added')!;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(added) || Number.isNaN(Date.parse(`${added}T00:00:00Z`))
    || new Date(`${added}T00:00:00Z`).toISOString().slice(0, 10) !== added) {
    throw new Error(`${file}: set "added" to the date you add the resource, as YYYY-MM-DD`);
  }
  const tags = fields.get('tags')!.split(',').map((tag) => tag.trim());
  if (tags.some((tag) => !/^[a-z\d]+(?:-[a-z\d]+)*$/.test(tag))) {
    throw new Error(`${file}: write "tags" as comma-separated lowercase words, with hyphens between words`);
  }

  const facts: ResourceFacts = {};
  for (const [field, key] of Object.entries(factFields)) {
    const value = fields.get(field);
    if (value === undefined) continue;
    if (key === 'pricing' && !pricingValues.includes(value)) throw new Error(`${file}: set "pricing" to ${pricingValues.join(', ')}`);
    if (key === 'worksWith') facts.worksWith = value.split(',').map((item) => item.trim()).filter(Boolean);
    else facts[key] = value;
  }

  if (!description) throw new Error(`${file}: add a resource description below the front matter`);
  const slug = slugify(name) || new URL(url).hostname;
  const expected = file.replace(/[^/]+$/, `${slug}.md`);
  if (file !== expected) throw new Error(`${file}: name the file ${slug}.md to match "${name}" (${expected})`);
  const descriptionText = markdown.parse(description, {}).flatMap((token) =>
    (token.children ?? []).map((child) => child.content),
  ).join(' ');
  return { name, slug, url, added, descriptionHtml: markdown.render(description), descriptionText, tags: [...new Set(tags)], facts };
}

/** Reads a collection's README.md: its heading names the tab, and the first paragraph introduces it. */
export function parseCollectionReadme(file: string, source: string) {
  const tokens = markdown.parse(source, {});
  const label = tokens.findIndex((token) => token.type === 'heading_open' && token.tag === 'h1');
  const name = tokens[label + 1]?.content.trim();
  if (label < 0 || !name) throw new Error(`${file}: start with a "# Collection name" heading`);
  const introStart = tokens.findIndex((token, index) => index > label && token.type === 'paragraph_open');
  const intro = introStart < 0 ? '' : (tokens[introStart + 1].children ?? [])
    .filter((child) => child.type === 'text' || child.type === 'code_inline').map((child) => child.content).join('').trim();
  return { name, intro };
}

// Newest first. Resources added on the same day are listed by name.
const byNewest = (first: Resource, second: Resource) =>
  second.added.localeCompare(first.added) || first.name.localeCompare(second.name, 'en', { sensitivity: 'base' });

/**
 * Groups files by their collection folder, as in collections/<collection>/<resource>.md.
 * Keys may carry a prefix such as ../../ and are reported from collections/ onwards.
 */
export function parseCollections(files: Record<string, string>) {
  const folders = new Map<string, { readme?: [string, string]; resources: Resource[] }>();
  for (const [key, source] of Object.entries(files)) {
    const file = key.slice(key.lastIndexOf('collections/'));
    if (file === templateFile) continue;
    const parts = file.split('/');
    if (parts.length !== 3 || !file.endsWith('.md')) {
      throw new Error(`${file}: move this file into a collection folder, such as collections/assets/`);
    }
    const folder = folders.get(parts[1]) ?? { resources: [] };
    folders.set(parts[1], folder);
    if (parts[2] === 'README.md') folder.readme = [file, source];
    else folder.resources.push(parseResource(file, source));
  }
  return [...folders].map(([id, { readme, resources }]) => {
    if (!readme) throw new Error(`collections/${id}/: add a README.md with the collection heading`);
    if (!resources.length) throw new Error(`collections/${id}/: add at least one resource`);
    const { name, intro } = parseCollectionReadme(...readme);
    return { id, name, slug: slugify(name), intro, resources: resources.sort(byNewest) };
  });
}

export type Collection = ReturnType<typeof parseCollections>[number];

// Collection pages live at /<collection slug>/, so these names would collide with other routes.
const reservedSlugs = new Set(['resources', 'sponsor', 'about', 'llms-txt', 'robots-txt', '404', '_astro']);

export function parseCatalog(files: Record<string, string>) {
  const urls = new Map<string, string>();
  const pages = new Map<string, string>();
  return parseCollections(files).map((collection) => {
    const folder = `collections/${collection.id}/`;
    if (!collection.slug || reservedSlugs.has(collection.slug)) {
      throw new Error(`${folder}README.md: rename the collection heading; "${collection.slug}" can't be used as a page address`);
    }
    if (pages.has(collection.slug)) throw new Error(`${folder}README.md: collection heading matches ${pages.get(collection.slug)}README.md`);
    pages.set(collection.slug, folder);
    for (const resource of collection.resources) {
      const url = new URL(resource.url);
      const key = `${url.host}${url.pathname.replace(/\/+$/, '')}${url.search}${url.hash}`;
      const file = `${folder}${resource.slug}.md`;
      const first = urls.get(key);
      if (first) throw new Error(`${file}: duplicate URL for ${resource.name} (already in ${first})`);
      urls.set(key, file);
    }
    return collection;
  });
}
