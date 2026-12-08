export function normalize(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

const connectingWords = new Set(['a', 'an', 'and', 'for', 'i', 'in', 'need', 'the', 'with', 'section', 'sections']);
const aliases = new Map([['heroes', 'hero'], ['faqs', 'faq'], ['navbars', 'navbar']]);

function words(text: string) {
  return (normalize(text).match(/[\p{L}\p{N}]+/gu) ?? []).map((word) => aliases.get(word) ?? word);
}

export function indexResource(title: string, description: string, tags: string[]) {
  const searchable = [title, description, ...tags].join(' ');
  return {
    title: words(title).join(' '),
    tags: new Set(tags.flatMap(words)),
    text: new Set(words(searchable)),
    normalized: normalize(searchable),
  };
}

export function findResources<Resource extends { category: string; tags: string[]; search: ReturnType<typeof indexResource> }>(
  resources: Resource[], query: string, category = '', tag = '',
) {
  const queryWords = words(query);
  const terms = [...new Set(queryWords.filter((word) => !connectingWords.has(word)))];
  const phrase = queryWords.join(' ');
  const literalTerms = normalize(query).split(/\s+/).filter(Boolean);

  return resources.flatMap((resource) => {
    if ((category && resource.category !== category) || (tag && !resource.tags.includes(tag))) return [];
    const { search } = resource;
    if (!terms.length && !literalTerms.every((term) => search.normalized.includes(term))) return [];

    let rank = 0;
    for (const term of terms) {
      if (search.tags.has(term)) rank += 3;
      else if (search.text.has(term)) rank += 2;
      else if (search.normalized.includes(term)) rank += 1;
      else return [];
    }
    if (phrase && search.title === phrase) rank += 12;
    else if (phrase && search.title.startsWith(phrase)) rank += 6;
    return [{ resource, rank }];
  }).sort((first, second) => second.rank - first.rank).map(({ resource }) => resource);
}
