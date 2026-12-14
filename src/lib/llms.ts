import type { parseCollection } from './catalog';

type Collection = ReturnType<typeof parseCollection>;

export function resourcePath(base: string, categoryId: string, slug: string) {
  return `${base}resources/${categoryId}/${slug}/`;
}

/** Builds /llms.txt from the same collection data as the pages, so names and counts never drift. */
export function buildLlmsTxt(collections: Collection[], site: URL, base: string, repository: string) {
  const total = collections.reduce((count, { resources }) => count + resources.length, 0);
  const url = (path: string) => new URL(path, site).toString();
  const lines = [
    '# Inspirary',
    '',
    `> A free, open source directory of ${total} hand-picked design galleries, component libraries, fonts, icons, and images for designers and developers.`,
    '',
    'Each resource was visited and described by hand and has one primary category. Every entry below links to its page on Inspirary, which has a screenshot when available, tags, and a link to the resource itself.',
  ];
  for (const { id, name, resources } of collections) {
    lines.push('', `## ${name} (${resources.length})`, '');
    for (const resource of resources) {
      const description = resource.descriptionText.replace(/\s+/g, ' ').trim();
      lines.push(`- [${resource.name}](${url(resourcePath(base, id, resource.slug))}): ${description}`);
    }
  }
  lines.push(
    '',
    '## Optional',
    '',
    `- [About Inspirary](${url(`${base}about/`)}): What Inspirary is, how resources are picked, and how to suggest one.`,
    `- [Source code and collection files](${repository}): The site and every collection are Markdown files on GitHub under the MIT License.`,
    `- [Suggest a resource](${repository}/blob/master/CONTRIBUTING.md): How to add a resource or report a broken link.`,
    `- [Sponsor Inspirary](${url(`${base}sponsor/`)}): Sponsor slots above the gallery.`,
    '',
  );
  return lines.join('\n');
}
