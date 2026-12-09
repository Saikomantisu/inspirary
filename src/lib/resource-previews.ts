import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

const previews = import.meta.glob<ImageMetadata>('../assets/previews/*/*.webp', {
  eager: true,
  import: 'default',
});

export function getResourcePreview(category: string, slug: string) {
  return previews[`../assets/previews/${category}/${slug}.webp`];
}

export function previewImageOptions(src: ImageMetadata) {
  return {
    src,
    width: Math.min(960, src.width),
    widths: [480, 960, 1440, 1920, 2640],
    format: 'webp' as const,
    quality: 95,
  };
}

export async function getGalleryPreview(category: string, slug: string) {
  const original = getResourcePreview(category, slug);
  if (!original) return;
  const thumbnail = await getImage(previewImageOptions(original));
  return { src: thumbnail.srcSet.values[0]?.url ?? thumbnail.src, srcset: thumbnail.srcSet.attribute };
}
