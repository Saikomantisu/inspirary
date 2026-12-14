import readme from '../../README.md?raw';
import { parseCatalog } from './catalog';

// Root-level files are included so a resource saved outside a collection folder fails the build.
const files = import.meta.glob<string>(['../../collections/*.md', '../../collections/*/*.md'], { eager: true, query: '?raw', import: 'default' });
const paths = [...readme.matchAll(/\]\(collections\/([^/)]+)\/?\)/g)].map((match) => match[1]);
const catalog = parseCatalog(files);

function displayOrder(id: string) {
  const position = paths.indexOf(id);
  return position === -1 ? Infinity : position;
}

export const collections = catalog.sort((first, second) =>
  displayOrder(first.id) - displayOrder(second.id) || first.name.localeCompare(second.name),
);
