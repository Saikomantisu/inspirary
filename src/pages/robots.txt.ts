import type { APIRoute } from 'astro';

// Allow every crawler, including Bingbot and AI search crawlers, and point them at the sitemap.
export const GET: APIRoute = ({ site }) => new Response(
  `User-agent: *\nAllow: /\n\nSitemap: ${new URL(`${import.meta.env.BASE_URL}sitemap-index.xml`, site)}\n`,
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
);
