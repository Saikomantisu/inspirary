import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://saikomantisu.github.io',
  base: '/inspirary/',
  trailingSlash: 'always',
  vite: { plugins: [tailwindcss()] },
});
