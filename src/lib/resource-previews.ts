import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

const previews = import.meta.glob<ImageMetadata>('../assets/previews/*/*.webp', {
  eager: true,
  import: 'default',
});

export function getResourcePreview(category: string, slug: string) {
  return previews[`../assets/previews/${category}/${slug}.webp`];
}

// Astro ships an image's original file whenever page code reads one of its
// fields. Read the width from Astro's clone so only the resized copies ship.
const widthOf = (src: ImageMetadata) => ((src as ImageMetadata & { clone?: ImageMetadata }).clone ?? src).width;

export function previewImageOptions(src: ImageMetadata) {
  const width = widthOf(src);
  return {
    src,
    width: Math.min(960, width),
    widths: [480, 960, 1440].filter((size) => size <= width),
    format: 'webp' as const,
    quality: 80,
  };
}

export async function getZoomPreview(src: ImageMetadata) {
  const image = await getImage({ src, width: Math.min(1920, widthOf(src)), format: 'webp', quality: 85 });
  return image.src;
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
