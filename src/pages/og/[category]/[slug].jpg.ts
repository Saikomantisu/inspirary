import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import satori from 'satori';
import sharp from 'sharp';
import { collections } from '../../../lib/collections';
import { buildOgCard, ogCardSize, screenshotSize } from '../../../lib/og-card';

// One branded share image per site page, at /og/<category>/<slug>.jpg.

export const getStaticPaths = (() => collections.flatMap((category) =>
  category.resources.map((resource) => ({
    params: { category: category.id, slug: resource.slug },
    props: { resource, category },
  })),
)) satisfies GetStaticPaths;

const root = process.cwd();
const fontFile = (path: string) => readFile(join(root, 'node_modules', path));
let assets: Promise<{ fonts: Parameters<typeof satori>[1]['fonts']; logo: string }> | undefined;

function loadAssets() {
  assets ??= (async () => {
    const [regular, semibold, bold, mono, logo] = await Promise.all([
      fontFile('@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff'),
      fontFile('@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff'),
      fontFile('@fontsource/instrument-sans/files/instrument-sans-latin-700-normal.woff'),
      fontFile('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff'),
      readFile(join(root, 'public/inspirary-logo.png')),
    ]);
    return {
      fonts: [
        { name: 'Instrument Sans', data: regular, weight: 400, style: 'normal' },
        { name: 'Instrument Sans', data: semibold, weight: 600, style: 'normal' },
        { name: 'Instrument Sans', data: bold, weight: 700, style: 'normal' },
        { name: 'JetBrains Mono', data: mono, weight: 700, style: 'normal' },
      ],
      logo: `data:image/png;base64,${(await sharp(logo).resize(78).png().toBuffer()).toString('base64')}`,
    };
  })();
  return assets;
}

async function loadScreenshot(categoryId: string, slug: string) {
  const file = join(root, 'src/assets/previews', categoryId, `${slug}.webp`);
  if (!(await access(file).then(() => true, () => false))) return undefined;
  // Twice the frame size so it stays sharp, cropped from the top like the old share image.
  const image = await sharp(file)
    .resize(screenshotSize.width * 2, screenshotSize.height * 2, { fit: 'cover', position: 'top' })
    .jpeg({ quality: 85 })
    .toBuffer();
  return `data:image/jpeg;base64,${image.toString('base64')}`;
}

export const GET: APIRoute = async ({ props }) => {
  const { resource, category } = props as ReturnType<typeof getStaticPaths>[number]['props'];
  const { fonts, logo } = await loadAssets();
  const svg = await satori(buildOgCard({
    name: resource.name,
    summary: resource.facts.summary,
    categoryId: category.id,
    categoryName: category.name,
    domain: new URL(resource.url).hostname.replace(/^www\./, ''),
    logo,
    screenshot: await loadScreenshot(category.id, resource.slug),
  }) as Parameters<typeof satori>[0], { ...ogCardSize, fonts });
  const jpeg = await sharp(Buffer.from(svg), { density: 144 })
    .resize(ogCardSize.width, ogCardSize.height)
    .flatten({ background: '#f7f8f5' })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg' } });
};
