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

// Optional lines between the description and the tags. Each is filled only after checking the resource's own site.
const factFields = { Summary: 'summary', Pricing: 'pricing', License: 'license', 'Works with': 'worksWith' } as const;
export const pricingValues = ['Free', 'Free and paid', 'Paid'];

export function slugify(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function parseCollection(file: string, source: string) {
  const lines = source.split(/\r?\n/);
  const tokens = markdown.parse(source, {});
  const label = tokens.findIndex((token) => token.type === 'heading_open' && token.tag === 'h1');
  const name = tokens[label + 1]?.content.trim();
  if (label < 0 || !name) throw new Error(`${file}: missing collection heading`);

  const starts = tokens.flatMap((token, index) =>
    token.type === 'heading_open' && token.tag === 'h2' && token.level === 0 ? [index] : [],
  );
  if (starts.length === 0) throw new Error(`${file}: missing resource entries`);
  // The first paragraph under the collection heading describes the collection.
  const introStart = tokens.findIndex((token, index) => index > label && index < starts[0] && token.type === 'paragraph_open');
  const intro = introStart < 0 ? '' : (tokens[introStart + 1].children ?? [])
    .filter((child) => child.type === 'text' || child.type === 'code_inline').map((child) => child.content).join('').trim();
  const slugs = new Set<string>();

  const resources = starts.map((start, index): Resource => {
    const heading = tokens[start];
    const link = tokens[start + 1].children ?? [];
    const url = link[0]?.type === 'link_open' ? link[0].attrGet('href') : undefined;
    const title = link.slice(1, -1).map((token) => token.content).join('').trim();
    const location = `${file}:${heading.map![0] + 1}`;
    if (!url || link.at(-1)?.type !== 'link_close' || !title || !URL.canParse(url)
      || !['http:', 'https:'].includes(new URL(url).protocol)) {
      throw new Error(`${location}: use a linked resource name with an HTTP(S) URL`);
    }

    const next = tokens[starts[index + 1]];
    const body = lines.slice(heading.map![1], next?.map?.[0]);
    const tagsLine = body.findLastIndex((line) => line.trim());
    const tagList = /^- \*\*Tags:\*\*\s+(.+)$/.exec(body[tagsLine] ?? '');
    const tags = tagList?.[1].split(',').map((tag) => tag.trim());
    if (!tags?.length || tags.some((tag) => !/^[a-z\d]+(?:-[a-z\d]+)*$/.test(tag))) {
      throw new Error(`${location}: finish the entry with comma-separated lowercase tags`);
    }

    const facts: ResourceFacts = {};
    let descriptionEnd = tagsLine;
    for (let line = tagsLine - 1; line >= 0; line -= 1) {
      const fact = /^- \*\*([^*]+):\*\*\s+(.+)$/.exec(body[line]);
      if (!fact) break;
      const key = factFields[fact[1] as keyof typeof factFields];
      if (!key) throw new Error(`${location}: unknown field "${fact[1]}"; use ${Object.keys(factFields).join(', ')} or Tags`);
      if (key in facts) throw new Error(`${location}: "${fact[1]}" appears twice`);
      const value = fact[2].trim();
      if (key === 'pricing' && !pricingValues.includes(value)) {
        throw new Error(`${location}: set Pricing to ${pricingValues.join(', ')}`);
      }
      if (key === 'worksWith') facts.worksWith = value.split(',').map((item) => item.trim()).filter(Boolean);
      else facts[key] = value;
      descriptionEnd = line;
    }

    const description = body.slice(0, descriptionEnd).join('\n').trim();
    if (!description) throw new Error(`${location}: add a resource description`);
    const slug = slugify(title) || new URL(url).hostname;
    if (slugs.has(slug)) throw new Error(`${location}: duplicate resource name for gallery route: ${title}`);
    slugs.add(slug);
    const descriptionText = markdown.parse(description, {}).flatMap((token) =>
      (token.children ?? []).map((child) => child.content),
    ).join(' ');
    return { name: title, slug, url, descriptionHtml: markdown.render(description), descriptionText, tags: [...new Set(tags)], facts };
  });

  return { id: file.split('/').at(-1)!.replace(/\.md$/, ''), name, slug: slugify(name), intro, resources };
}

// Collection pages live at /<collection slug>/, so these names would collide with other routes.
const reservedSlugs = new Set(['resources', 'sponsor', 'llms-txt', 'robots-txt', '404', '_astro']);

export function parseCatalog(files: Record<string, string>) {
  const urls = new Map<string, string>();
  const pages = new Map<string, string>();
  return Object.entries(files).map(([file, content]) => {
    const collection = parseCollection(file, content);
    if (!collection.slug || reservedSlugs.has(collection.slug)) {
      throw new Error(`${file}: rename the collection heading; "${collection.slug}" can't be used as a page address`);
    }
    if (pages.has(collection.slug)) throw new Error(`${file}: collection heading matches ${pages.get(collection.slug)}`);
    pages.set(collection.slug, file);
    for (const resource of collection.resources) {
      const url = new URL(resource.url);
      const key = `${url.host}${url.pathname.replace(/\/+$/, '')}${url.search}${url.hash}`;
      const first = urls.get(key);
      if (first) throw new Error(`${file}: duplicate URL for ${resource.name} (already in ${first})`);
      urls.set(key, file);
    }
    return collection;
  });
}
