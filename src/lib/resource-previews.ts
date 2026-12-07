const previews = import.meta.glob<string>('../assets/previews/*/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});

export function getResourcePreview(category: string, slug: string) {
  return previews[`../assets/previews/${category}/${slug}.webp`];
}
