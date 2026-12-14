import { animate } from 'motion/mini';
import type { GalleryPage } from '../lib/gallery-pages';
import { findResources, indexResource, normalize } from '../lib/resource-search';
import { setupSearchPalette } from './search-palette';

declare global {
  interface Window {
    /** Set by src/scripts/daily-order.js, which Gallery.astro inlines. */
    inspiraryDailyOrder?: { apply(gallery: HTMLElement, date?: string): void };
  }
}

const form = document.querySelector<HTMLFormElement>('[data-filters]')!;
const queryField = document.querySelector<HTMLInputElement>('#resource-search')!;
const active = form.querySelector<HTMLElement>('[data-active-filters]')!;
const toggleFilters = form.querySelector<HTMLButtonElement>('[data-toggle-filters]')!;
const filterOptions = form.querySelector<HTMLElement>('[data-filter-options]')!;
const tagPicker = form.querySelector<HTMLDetailsElement>('[data-tag-picker]')!;
const tagSummary = tagPicker.querySelector<HTMLElement>('summary')!;
const tagSearch = tagPicker.querySelector<HTMLInputElement>('[data-tag-search]')!;
const noTags = tagPicker.querySelector<HTMLElement>('[data-no-tags]')!;
const resultList = document.querySelector<HTMLElement>('[data-results]')!;
const pickBadge = document.querySelector<HTMLTimeElement>('[data-daily-pick]');
const views = form.querySelector<HTMLElement>('[data-views]')!;
const resultGroups = resultList.querySelectorAll<HTMLElement>('[data-result-list]');
const main = document.querySelector<HTMLElement>('#main')!;
const backToTop = document.querySelector<HTMLButtonElement>('[data-back-to-top]')!;
const count = document.querySelector<HTMLElement>('[data-result-count]')!;
const status = document.querySelector<HTMLElement>('[data-result-status]')!;
const empty = document.querySelector<HTMLElement>('[data-no-results]')!;
const emptyDescription = empty.querySelector<HTMLElement>('[data-empty-description]')!;
const clearFilters = empty.querySelector<HTMLButtonElement>('[data-clear="filters"]')!;
const clearSearch = empty.querySelector<HTMLButtonElement>('[data-clear="query"]')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const pages: GalleryPage[] = JSON.parse(document.getElementById('gallery-pages')!.textContent!);
const pageById = new Map(pages.map((page) => [page.id, page]));
const pageByPath = new Map(pages.map((page) => [page.path, page]));
const tabs = new Map([...form.querySelectorAll<HTMLAnchorElement>('[data-category-tab]')]
  .map((tab) => [tab.dataset.categoryTab!, tab]));
const builtCategory = [...tabs].find(([, tab]) => tab.getAttribute('aria-current') === 'page')?.[0] ?? '';
const tagControls = new Map([...form.querySelectorAll<HTMLInputElement>('input[name="tag"]')]
  .map((input) => [input.value, input]));
const pageHeading = document.querySelector<HTMLElement>('[data-page-heading]')!;
const pageLead = document.querySelector<HTMLElement>('[data-page-lead]')!;
const crumbs = document.querySelector<HTMLElement>('[data-crumbs]')!;
const crumbCurrent = crumbs.querySelector<HTMLElement>('[data-crumb-current]')!;
let category = builtCategory;

const clearFacet = {
  category: active.querySelector<HTMLButtonElement>('[data-clear="category"]')!,
  tag: active.querySelector<HTMLButtonElement>('[data-clear="tag"]')!,
};

const cards = [...resultList.querySelectorAll<HTMLElement>('[data-resource]')].map((element) => {
  const title = element.querySelector('[data-name]')?.textContent ?? '';
  const description = element.querySelector('[data-description]')?.textContent ?? '';
  const tags = element.dataset.tags?.split(' ') ?? [];
  const link = element.querySelector<HTMLAnchorElement>('a')!;
  const preview = element.querySelector<HTMLImageElement>('.resource-preview img')?.getAttribute('src') ?? undefined;
  return { element, link, title, preview, category: element.dataset.category ?? '', tags, search: indexResource(title, description, tags) };
});

// The inline script in Gallery.astro already put the cards in today's order. Keep that order for browsing.
const byDailyOrder = (first: { element: HTMLElement }, second: { element: HTMLElement }) =>
  Number(first.element.dataset.order) - Number(second.element.dataset.order);
cards.sort(byDailyOrder);
const tagOptions = [...tagPicker.querySelectorAll<HTMLElement>('[data-tag-option]')];
let announceTimer: number | undefined;
let animation: ReturnType<typeof animate> | undefined;
let filterReveal: ReturnType<typeof animate> | undefined;
let filterPress: ReturnType<typeof animate> | undefined;
const feedbackEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

function selectTag(value: string) {
  (tagControls.get(value) ?? tagControls.get('')!).checked = true;
}

function selectCategory(value: string) {
  category = pageById.has(value) ? value : '';
  for (const [id, tab] of tabs) {
    if (id === category) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function setMeta(selector: string, value: string) {
  document.querySelector(selector)?.setAttribute(selector.startsWith('link') ? 'href' : 'content', value);
}

// Each tab has its own page. Swap the heading and page details along with the grid.
function showPage(page: GalleryPage) {
  if (pageHeading.dataset.page === page.id) return;
  pageHeading.dataset.page = page.id;
  pageHeading.innerHTML = page.heading;
  pageLead.textContent = page.lead;
  crumbs.hidden = !page.id;
  crumbCurrent.textContent = page.name;
  document.title = page.title;
  const url = new URL(page.path, location.origin).href;
  setMeta('link[rel="canonical"]', url);
  setMeta('meta[property="og:url"]', url);
  for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) setMeta(selector, page.title);
  for (const selector of ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) setMeta(selector, page.description);
}

function restoreLocation() {
  const url = new URL(location.href);
  const params = url.searchParams;
  const query = params.get('q') ?? '';
  // The URL holds the trimmed query. Keep a trailing space typed before pageshow.
  if (queryField.value.trim() !== query) queryField.value = query;
  setView(Boolean(history.state?.list));
  let page = pageByPath.get(url.pathname) ?? pageById.get(builtCategory)!;
  // Old links used ?category=. Move them to the collection's own path.
  const legacy = params.get('category');
  if (legacy !== null) {
    page = pageById.get(legacy) ?? page;
    params.delete('category');
    url.pathname = page.path;
    history.replaceState(history.state, '', url);
  }
  selectCategory(page.id);
  selectTag(params.get('tag') ?? '');
  updateDirectory();
}

function categoryName(id: string) {
  return pageById.get(id)?.name ?? id;
}

function updateDirectory(historyMode?: 'replace' | 'push') {
  const data = new FormData(form);
  const query = queryField.value.trim();
  const tag = String(data.get('tag') ?? '');
  const categoryLabel = categoryName(category);
  const matchingCards = findResources(cards, query, category, tag);
  const matches = matchingCards.length;
  const hasFilters = Boolean(category || tag);
  const filtered = Boolean(query || hasFilters);

  form.toggleAttribute('data-filtered', filtered);
  // All shows the site-wide pick first. A big tab shows its own pick first. Search and tags show none.
  const pick = pickBadge?.dateTime && !query && !tag
    ? matchingCards.find(({ element }) => element.dataset.pick?.split(' ').includes(category || 'all'))
    : undefined;
  if (pickBadge) pickBadge.hidden = !pick;
  if (pick) {
    pick.element.querySelector('[data-caption]')!.append(pickBadge!);
    matchingCards.splice(matchingCards.indexOf(pick), 1);
    matchingCards.unshift(pick);
  }

  const visibleCards = new Set(matchingCards);
  for (const card of cards) card.element.hidden = !visibleCards.has(card);
  for (const group of resultGroups) {
    const ordered = matchingCards.map(({ element }) => element).filter((element) => element.parentElement === group);
    group.hidden = ordered.length === 0;
    const visible = [...group.children].filter((element) => !element.hasAttribute('hidden'));
    if (ordered.some((element, index) => element !== visible[index])) group.append(...ordered);
  }
  for (const [facet, value, label] of [['category', category, categoryLabel], ['tag', tag, tag]] as const) {
    const button = clearFacet[facet];
    button.hidden = !value;
    button.querySelector<HTMLElement>('[data-filter-label]')!.textContent = label;
    button.setAttribute('aria-label', `Remove ${facet}: ${label}`);
  }
  active.hidden = !hasFilters;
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

  const page = pageById.get(category)!;
  showPage(page);
  if (historyMode) {
    const url = new URL(location.href);
    url.pathname = page.path;
    url.searchParams.delete('category');
    for (const [key, value] of Object.entries({ q: query, tag })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) {
      if (historyMode === 'push') history.pushState({ list: history.state?.list }, '', url);
      else history.replaceState({ list: history.state?.list }, '', url);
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

const viewButtons = views.querySelectorAll<HTMLButtonElement>('[data-view]');
function setView(list: boolean) {
  resultList.toggleAttribute('data-list', list);
  for (const button of viewButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.view === (list ? 'list' : 'grid')));
  }
}

document.querySelector<HTMLElement>('[data-folder]')!.inert = false;
views.inert = false;
for (const button of viewButtons) {
  button.addEventListener('click', () => {
    const list = button.dataset.view === 'list';
    history.replaceState({ ...history.state, list }, '');
    setView(list);
  });
}

form.addEventListener('submit', (event) => event.preventDefault());
for (const [id, tab] of tabs) {
  tab.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (id === category) return;
    selectCategory(id);
    updateDirectory('push');
  });
}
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

function animateFilterPress(pressed: boolean) {
  if (reducedMotion.matches) return;
  const currentTransform = getComputedStyle(toggleFilters).transform;
  filterPress?.cancel();
  const feedback = animate(toggleFilters, {
    transform: [currentTransform, pressed ? 'scale(0.96)' : 'scale(1)'],
  }, { duration: pressed ? 0.1 : 0.14, ease: feedbackEase });
  filterPress = feedback;
  if (!pressed) void feedback.then(() => {
    if (filterPress === feedback) {
      feedback.cancel();
      filterPress = undefined;
    }
  });
}

toggleFilters.addEventListener('pointerdown', (event) => {
  if (event.isPrimary && event.button === 0) animateFilterPress(true);
});
for (const event of ['pointerup', 'pointerleave', 'pointercancel']) {
  toggleFilters.addEventListener(event, () => {
    if (filterPress) animateFilterPress(false);
  });
}

for (const button of [clearFacet.category, clearFacet.tag, clearFilters, clearSearch]) {
  button.addEventListener('click', () => {
    const action = button.dataset.clear;
    if (action === 'query') queryField.value = '';
    if (action === 'filters' || action === 'category') selectCategory('');
    if (action === 'filters' || action === 'tag') selectTag('');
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
  main.focus({ preventScroll: true });
  scrollToTop();
});

resultList.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!(event.target instanceof Element)) return;
  const card = event.target.closest<HTMLElement>('.resource-link')?.closest<HTMLElement>('[data-resource]');
  if (!card) return;
  rememberGalleryCard(card);
});

setupSearchPalette({
  currentQuery: () => queryField.value,
  find(query) {
    const data = new FormData(form);
    return findResources(cards, query, category, String(data.get('tag') ?? '')).map((card) => ({
      name: card.title,
      category: categoryName(card.category),
      href: card.link.href,
      preview: card.preview,
    }));
  },
  apply(query) {
    queryField.value = query.trim();
    updateDirectory('push');
    (count.offsetWidth ? count : queryField).focus({ preventScroll: true });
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
  restoreLocation();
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
// A tab left open past midnight UTC gets the new day's order when it comes back.
document.addEventListener('visibilitychange', () => {
  const today = new Date().toISOString().slice(0, 10);
  if (document.hidden || !window.inspiraryDailyOrder || resultList.dataset.orderDate === today) return;
  window.inspiraryDailyOrder.apply(resultList, today);
  cards.sort(byDailyOrder);
  updateDirectory();
});
reducedMotion.addEventListener('change', () => {
  animation?.cancel();
  filterReveal?.cancel();
  filterPress?.cancel();
  filterPress = undefined;
});
restoreLocation();
