// Search-friendly headings for each collection page. The collection files keep their short tab names.
const headings: Record<string, { heading: string; title: string }> = {
  'full-websites': { heading: 'Website design inspiration', title: 'Website Design Inspiration Galleries' },
  'app-interfaces': { heading: 'App design inspiration', title: 'App UI Design Inspiration Libraries' },
  'section-galleries': { heading: 'Website section inspiration', title: 'Hero, Navbar and Footer Inspiration' },
  'components-and-patterns': { heading: 'UI component libraries', title: 'UI Component Libraries and Blocks' },
  assets: { heading: 'Icons, fonts, and images', title: 'Icon, Font and Image Resources for UI' },
};

export function collectionHeading(id: string, name: string) {
  return headings[id] ?? { heading: name, title: name };
}

export function collectionPath(base: string, slug: string) {
  return `${base}${slug}/`;
}
