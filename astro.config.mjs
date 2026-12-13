import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Resources that moved category keep their old URLs working.
const moved = {
  'section-galleries': ['css-buttons', 'footer-design', 'supahero', 'navbar-gallery', 'designeer'],
};
const redirects = Object.fromEntries(Object.entries(moved).flatMap(([category, slugs]) =>
  slugs.map((slug) => [`/resources/components-and-patterns/${slug}/`, `/resources/${category}/${slug}/`]),
));

export default defineConfig({
  site: 'https://inspirary.xyz',
  trailingSlash: 'always',
  redirects,
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
