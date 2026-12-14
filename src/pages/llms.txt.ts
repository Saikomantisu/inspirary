import type { APIRoute } from 'astro';
import { collections } from '../lib/collections';
import { buildLlmsTxt } from '../lib/llms';
import { repository } from '../lib/sponsors';

export const GET: APIRoute = ({ site }) => new Response(
  buildLlmsTxt(collections, site!, import.meta.env.BASE_URL, repository),
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
);
