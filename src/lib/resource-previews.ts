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

export async function getOgPreview(src: ImageMetadata) {
  const image = await getImage({
    src,
    width: 1200,
    height: 630,
    fit: 'cover',
    position: 'top',
    format: 'jpeg',
    quality: 88,
  });
  return {
    src: image.src,
    width: Number(image.attributes.width) || 1200,
    height: Number(image.attributes.height) || 630,
    type: 'image/jpeg',
  };
}
