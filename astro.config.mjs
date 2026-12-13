import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Resources that moved category keep their old URLs working.
// Each entry is [old category, current category, slugs]; point old URLs at the current one.
const moved = [
  ['components-and-patterns', 'section-galleries', ['css-buttons', 'footer-design', 'supahero', 'navbar-gallery', 'designeer']],
  ['landing-pages', 'full-websites', ['saas-landing-page', 'saaspo', 'landdding']],
  ['images', 'assets', ['winkfold', 'shaape', 'motionvideo', 'stick-it-up', 'posts-design', 'imageory', 'lummi', 'cosmos', 'aura', 'backgrounds-supply', 'gradients-sh']],
  ['icons', 'assets', ['iconify', 'iconoir', 'lordicon', 'pikaicons', 'reicon']],
  ['typography', 'assets', ['fontjoy', 'fontshare']],
];
const redirects = Object.fromEntries(moved.flatMap(([from, to, slugs]) =>
  slugs.map((slug) => [`/resources/${from}/${slug}/`, `/resources/${to}/${slug}/`]),
));

export default defineConfig({
  site: 'https://www.inspirary.xyz',
  trailingSlash: 'always',
  redirects,
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
