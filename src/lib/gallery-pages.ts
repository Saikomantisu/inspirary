import { collectionHeading, collectionPath } from './collection-pages';
import { collections } from './collections';

export interface GalleryPage {
  id: string;
  name: string;
  path: string;
  title: string;
  description: string;
  heading: string;
  lead: string;
}

const total = collections.reduce((sum, { resources }) => sum + resources.length, 0);
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function galleryPages(base: string): GalleryPage[] {
  return [
    {
      id: '',
      name: 'All',
      path: base,
      title: 'Inspirary · Hand-picked UI inspiration and component libraries',
      description: 'Hand-picked design galleries for websites and apps, plus component libraries, fonts, icons, and images to build with.',
      heading: 'UI inspiration<br />and components,<br />filed by hand.',
      lead: `A free, open source directory of ${total} hand-picked design galleries, component libraries, fonts, icons, and images.`,
    },
    ...collections.map((collection) => {
      const { heading, title } = collectionHeading(collection.id, collection.name);
      const lead = `${collection.intro} Inspirary lists ${collection.resources.length} of them, each visited and described by hand.`;
      return {
        id: collection.id,
        name: collection.name,
        path: collectionPath(base, collection.slug),
        title: `${title} · Inspirary`,
        description: lead,
        heading: escape(heading),
        lead,
      };
    }),
  ];
}
