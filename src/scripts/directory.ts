import { animate } from 'motion/mini';
import { setupSearchPalette } from './search-palette';

const form = document.querySelector<HTMLFormElement>('[data-filters]')!;
const queryField = form.querySelector<HTMLInputElement>('#resource-search')!;
const active = form.querySelector<HTMLElement>('[data-active-filters]')!;
const toggleFilters = form.querySelector<HTMLButtonElement>('[data-toggle-filters]')!;
const quickTopics = form.querySelectorAll<HTMLButtonElement>('[data-quick-topic]');
const filterOptions = form.querySelector<HTMLElement>('[data-filter-options]')!;
const tagPicker = form.querySelector<HTMLDetailsElement>('[data-tag-picker]')!;
const tagSummary = tagPicker.querySelector<HTMLElement>('summary')!;
const tagSummaryText = tagSummary.querySelector<HTMLElement>('[data-tag-summary]')!;
const tagSearch = tagPicker.querySelector<HTMLInputElement>('[data-tag-search]')!;
const noTags = tagPicker.querySelector<HTMLElement>('[data-no-tags]')!;
const resultList = document.querySelector<HTMLElement>('[data-results]')!;
const resultGroups = resultList.querySelectorAll<HTMLElement>('[data-result-list]');
const galleryHeading = document.querySelector<HTMLElement>('#gallery-heading')!;
const backToTop = document.querySelector<HTMLButtonElement>('[data-back-to-top]')!;
const count = document.querySelector<HTMLElement>('[data-result-count]')!;
const status = document.querySelector<HTMLElement>('[data-result-status]')!;
const empty = document.querySelector<HTMLElement>('[data-no-results]')!;
const emptyDescription = empty.querySelector<HTMLElement>('[data-empty-description]')!;
const clearFilters = empty.querySelector<HTMLButtonElement>('[data-clear="filters"]')!;
const clearSearch = empty.querySelector<HTMLButtonElement>('[data-clear="query"]')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

type Facet = 'category' | 'tag';
type Controls = Record<Facet, Map<string, HTMLInputElement>>;

const controls: Controls = { category: new Map(), tag: new Map() };
for (const input of form.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
  controls[input.name as Facet].set(input.value, input);
}

const clearFacet = {
  category: active.querySelector<HTMLButtonElement>('[data-clear="category"]')!,
  tag: active.querySelector<HTMLButtonElement>('[data-clear="tag"]')!,
};

function normalize(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

const cards = [...resultList.querySelectorAll<HTMLElement>('[data-resource]')].map((element) => {
  const title = element.querySelector('[data-name]')?.textContent ?? '';
  const description = element.dataset.description ?? '';
  const tags = element.dataset.tags?.split(' ') ?? [];
  const link = element.querySelector<HTMLAnchorElement>('a')!;
  const preview = element.querySelector<HTMLImageElement>('.resource-preview img')?.getAttribute('src') ?? undefined;
  return { element, link, title, preview, category: element.dataset.category ?? '', tags, text: normalize([title, description, ...tags].join(' ')) };
});

const tagOptions = [...tagPicker.querySelectorAll<HTMLElement>('[data-tag-option]')];
let announceTimer: number | undefined;
let animation: ReturnType<typeof animate> | undefined;
let filterReveal: ReturnType<typeof animate> | undefined;
const pressAnimations = new Map<HTMLElement, ReturnType<typeof animate>>();
const feedbackEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

function selectFacet(facet: Facet, value: string) {
  (controls[facet].get(value) ?? controls[facet].get('')!).checked = true;
}

function restoreLocation() {
  const params = new URL(location.href).searchParams;
  queryField.value = params.get('q') ?? '';
  selectFacet('category', params.get('category') ?? '');
  selectFacet('tag', params.get('tag') ?? '');
  updateDirectory();
}

function findCards(query: string, category: string, tag: string) {
  const parts = normalize(query).split(/\s+/).filter(Boolean);
  return cards.filter((card) => (!category || card.category === category)
    && (!tag || card.tags.includes(tag))
    && parts.every((part) => card.text.includes(part)));
}

function categoryName(category: string) {
  return controls.category.get(category)?.labels?.[0]?.textContent?.trim() ?? category;
}

function updateDirectory(historyMode?: 'replace' | 'push') {
  const data = new FormData(form);
  const query = queryField.value.trim();
  const category = String(data.get('category') ?? '');
  const tag = String(data.get('tag') ?? '');
  const categoryLabel = categoryName(category);
  const matchingCards = new Set(findCards(query, category, tag));
  const matches = matchingCards.size;

  for (const card of cards) card.element.hidden = !matchingCards.has(card);
  for (const group of resultGroups) group.hidden = !group.querySelector('[data-resource]:not([hidden])');

  for (const [facet, value, label] of [['category', category, categoryLabel], ['tag', tag, tag]] as const) {
    const button = clearFacet[facet];
    button.hidden = !value;
    button.querySelector<HTMLElement>('[data-filter-label]')!.textContent = label;
    button.setAttribute('aria-label', `Remove ${facet}: ${label}`);
  }
  const hasFilters = Boolean(category || tag);
  active.hidden = !hasFilters;
  tagSummaryText.textContent = tag ? `Tag: ${tag}` : 'Tags';
  for (const topic of quickTopics) topic.setAttribute('aria-pressed', String(topic.dataset.quickTopic === tag));
  empty.hidden = matches > 0;
  resultList.hidden = matches === 0;
  clearFilters.hidden = !hasFilters;
  clearSearch.hidden = !query;

  const applied = [query && `“${query}”`, category && categoryLabel, tag && `tag: ${tag}`].filter(Boolean);
  emptyDescription.textContent = `No matches for ${applied.join(' · ')}.`;
  const resultText = `${matches} ${matches === 1 ? 'resource' : 'resources'}`;
  count.textContent = resultText;
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => { status.textContent = `${resultText} found`; }, 200);

  if (historyMode) {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({ q: query, category, tag })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) {
      if (historyMode === 'push') history.pushState(null, '', url);
      else history.replaceState(null, '', url);
    }
  }

  animation?.cancel();
  if (historyMode === 'push' && matches > 0 && !reducedMotion.matches) {
    animation = animate(resultList, { opacity: [0.82, 1] }, { duration: 0.16, ease: 'easeOut' });
  }
}

function filterTags() {
  const query = normalize(tagSearch.value);
  for (const option of tagOptions) option.hidden = !normalize(option.textContent ?? '').includes(query);
  noTags.hidden = tagOptions.some((option) => !option.hidden);
}

form.addEventListener('submit', (event) => event.preventDefault());
queryField.addEventListener('input', () => updateDirectory('replace'));
tagSearch.addEventListener('input', filterTags);
form.addEventListener('change', (event) => {
  const control = event.target;
  if (!(control instanceof HTMLInputElement) || control.type !== 'radio') return;
  if (control.name === 'tag') {
    tagPicker.open = false;
    tagSummary.focus();
  }
  updateDirectory('push');
});

tagPicker.addEventListener('toggle', () => {
  if (tagPicker.open) tagSearch.focus();
  else {
    tagSearch.value = '';
    filterTags();
  }
});
tagPicker.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && tagPicker.open) {
    tagPicker.open = false;
    tagSummary.focus();
  }
});
document.addEventListener('click', (event) => {
  if (tagPicker.open && event.target instanceof Node && !tagPicker.contains(event.target)) tagPicker.open = false;
});

toggleFilters.addEventListener('click', () => {
  const open = filterOptions.toggleAttribute('data-open');
  toggleFilters.setAttribute('aria-expanded', String(open));
  filterReveal?.cancel();
  if (!open) tagPicker.open = false;
  else if (!reducedMotion.matches) {
    filterReveal = animate(filterOptions, {
      opacity: [0.86, 1],
      transform: ['translateY(-4px)', 'translateY(0)'],
    }, { duration: 0.16, ease: feedbackEase });
  }
});

function animatePress(control: HTMLElement, pressed: boolean) {
  if (reducedMotion.matches) return;
  const currentTransform = getComputedStyle(control).transform;
  pressAnimations.get(control)?.cancel();
  const feedback = animate(control, {
    transform: [currentTransform, pressed ? 'scale(0.96)' : 'scale(1)'],
  }, { duration: pressed ? 0.1 : 0.14, ease: feedbackEase });
  pressAnimations.set(control, feedback);
  if (!pressed) void feedback.then(() => {
    if (pressAnimations.get(control) === feedback) {
      feedback.cancel();
      pressAnimations.delete(control);
    }
  });
}

for (const control of [toggleFilters, ...quickTopics]) {
  control.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.button === 0) animatePress(control, true);
  });
  for (const event of ['pointerup', 'pointerleave', 'pointercancel']) {
    control.addEventListener(event, () => {
      if (pressAnimations.has(control)) animatePress(control, false);
    });
  }
}

for (const topic of quickTopics) {
  topic.addEventListener('click', () => {
    const tag = topic.getAttribute('aria-pressed') === 'true' ? '' : topic.dataset.quickTopic!;
    selectFacet('tag', tag);
    updateDirectory('push');
  });
}

for (const button of [clearFacet.category, clearFacet.tag, clearFilters, clearSearch]) {
  button.addEventListener('click', () => {
    const action = button.dataset.clear;
    if (action === 'query') queryField.value = '';
    if (action === 'filters' || action === 'category') selectFacet('category', '');
    if (action === 'filters' || action === 'tag') selectFacet('tag', '');
    queryField.focus({ preventScroll: true });
    updateDirectory(action === 'query' ? 'replace' : 'push');
  });
}

function rememberGalleryCard(card: HTMLElement, top = scrollY) {
  history.replaceState({ ...history.state, galleryReturn: { id: card.id, top } }, '');
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

const scrollObserver = new IntersectionObserver(([entry]) => {
  backToTop.hidden = entry.isIntersecting || entry.boundingClientRect.top >= 0;
});
scrollObserver.observe(form);
backToTop.addEventListener('click', () => {
  galleryHeading.focus({ preventScroll: true });
  scrollToTop();
});

resultList.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!(event.target instanceof Element)) return;
  const card = event.target.closest('[data-resource] > a')?.parentElement;
  if (!card) return;
  rememberGalleryCard(card);
});

setupSearchPalette({
  currentQuery: () => queryField.value,
  find(query) {
    const data = new FormData(form);
    const matches = findCards(query, String(data.get('category') ?? ''), String(data.get('tag') ?? ''));
    const term = normalize(query);
    const rank = (title: string) => {
      const name = normalize(title);
      return name === term ? 0 : name.startsWith(term) ? 1 : name.includes(term) ? 2 : 3;
    };
    return matches.sort((first, second) => rank(first.title) - rank(second.title)).map((card) => ({
      name: card.title,
      category: categoryName(card.category),
      href: card.link.href,
      preview: card.preview,
    }));
  },
  apply(query) {
    queryField.value = query.trim();
    updateDirectory('push');
    count.focus({ preventScroll: true });
    scrollToTop();
  },
  openResult(href, query) {
    const card = cards.find(({ link }) => link.href === href);
    if (!card) return;
    queryField.value = query.trim();
    updateDirectory('push');
    const top = card.element.getBoundingClientRect().top + scrollY - 80;
    rememberGalleryCard(card.element, Math.max(0, top));
  },
});

window.addEventListener('pageshow', () => {
  const saved = history.state?.galleryReturn;
  if (!saved) return;
  const card = document.getElementById(saved.id);
  const link = card?.querySelector<HTMLAnchorElement>('a');
  history.replaceState({ ...history.state, galleryReturn: null }, '');
  if (!link || card?.hidden) return;
  requestAnimationFrame(() => {
    window.scrollTo({ top: saved.top, behavior: 'instant' });
    link.focus({ preventScroll: true });
  });
});

window.addEventListener('popstate', restoreLocation);
reducedMotion.addEventListener('change', () => {
  animation?.cancel();
  filterReveal?.cancel();
  for (const press of pressAnimations.values()) press.cancel();
  pressAnimations.clear();
});
restoreLocation();
form.hidden = false;
