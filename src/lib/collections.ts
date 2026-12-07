import readme from '../../README.md?raw';
import { parseCatalog } from './catalog';

const files = import.meta.glob<string>('../../collections/*.md', { eager: true, query: '?raw', import: 'default' });
const paths = [...readme.matchAll(/\]\(collections\/([^/)]+\.md)\)/g)].map((match) => match[1]);
const catalog = parseCatalog(files);

function displayOrder(id: string) {
  const position = paths.indexOf(`${id}.md`);
  return position === -1 ? Infinity : position;
}

export const collections = catalog.sort((first, second) =>
  displayOrder(first.id) - displayOrder(second.id) || first.name.localeCompare(second.name),
);
