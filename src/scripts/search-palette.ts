export interface SearchResult {
  name: string;
  category: string;
  href: string;
  preview?: string;
}

export function setupSearchPalette(options: {
  currentQuery: () => string;
  find: (query: string) => SearchResult[];
  apply: (query: string) => void;
  openResult: (href: string, query: string) => void;
}) {
  const trigger = document.querySelector<HTMLButtonElement>('[data-open-search]')!;
  const palette = document.querySelector<HTMLDialogElement>('[data-search-palette]')!;
  const form = palette.querySelector<HTMLFormElement>('[data-palette-form]')!;
  const input = palette.querySelector<HTMLInputElement>('#palette-search')!;
  const content = palette.querySelector<HTMLElement>('[data-palette-content]')!;
  const topics = palette.querySelector<HTMLElement>('[data-palette-topics]')!;
  const topicButtons = [...topics.querySelectorAll<HTMLButtonElement>('[data-palette-topic]')];
  const resultSection = palette.querySelector<HTMLElement>('[data-palette-result-section]')!;
  const results = palette.querySelector<HTMLUListElement>('[data-palette-results]')!;
  const row = palette.querySelector<HTMLTemplateElement>('[data-palette-row]')!;
  const status = palette.querySelector<HTMLElement>('[data-palette-status]')!;
  const empty = palette.querySelector<HTMLElement>('[data-palette-empty]')!;
  const apply = palette.querySelector<HTMLButtonElement>('[data-palette-apply]')!;
  const applyLabel = apply.querySelector<HTMLElement>('[data-palette-apply-label]')!;
  const applyArea = palette.querySelector<HTMLElement>('[data-palette-apply-area]')!;
  const viewport = window.visualViewport;
  let announceTimer: number | undefined;

  function fitVisibleViewport() {
    if (!viewport || !palette.open) return;
    palette.style.setProperty('--palette-viewport-height', `${viewport.height}px`);
    palette.style.setProperty('--palette-viewport-top', `${viewport.offsetTop}px`);
  }

  function renderResults() {
    const query = input.value.trim();
    const showTopics = !query && topicButtons.length > 0;
    const clearQuery = showTopics && Boolean(options.currentQuery().trim());
    const matches = showTopics ? [] : options.find(query);
    results.replaceChildren(...matches.slice(0, 6).map((match) => {
      const item = row.content.cloneNode(true) as DocumentFragment;
      item.querySelector<HTMLAnchorElement>('[data-palette-link]')!.href = match.href;
      item.querySelector('[data-palette-name]')!.textContent = match.name;
      item.querySelector('[data-palette-category]')!.textContent = match.category;
      if (match.preview) {
        const thumbnail = item.querySelector<HTMLImageElement>('[data-palette-image]')!;
        thumbnail.src = match.preview;
        thumbnail.hidden = false;
        item.querySelector('[data-palette-image-fallback]')!.setAttribute('hidden', '');
      }
      return item;
    }));
    content.scrollTop = 0;
    topics.hidden = !showTopics;
    resultSection.hidden = showTopics || !matches.length;
    empty.hidden = showTopics || Boolean(matches.length);
    applyArea.hidden = showTopics && !clearQuery;
    apply.disabled = !clearQuery && !matches.length;
    const countLabel = matches.length ? `Show ${matches.length} ${matches.length === 1 ? 'result' : 'results'}` : 'Show results';
    applyLabel.textContent = clearQuery ? 'Clear search' : countLabel;
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(() => {
      status.textContent = showTopics ? '' : matches.length ? `${matches.length} matches` : 'No matching resources';
    }, 180);
  }

  function open() {
    if (!palette.open) {
      input.value = options.currentQuery();
      renderResults();
      palette.showModal();
      fitVisibleViewport();
    }
    input.focus();
    input.select();
  }

  trigger.querySelector('[data-search-modifier]')!.textContent = /Macintosh|iPad|iPhone/.test(navigator.userAgent) ? '⌘' : 'Ctrl';
  trigger.hidden = false;
  viewport?.addEventListener('resize', fitVisibleViewport);
  viewport?.addEventListener('scroll', fitVisibleViewport);
  trigger.addEventListener('click', open);
  palette.querySelector('[data-close-search]')!.addEventListener('click', () => palette.close());
  palette.addEventListener('click', (event) => {
    if (event.target === palette) palette.close();
  });
  input.addEventListener('input', renderResults);
  for (const topic of topicButtons) {
    topic.addEventListener('click', () => {
      input.value = topic.dataset.paletteTopic ?? '';
      renderResults();
      input.focus();
    });
  }

  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      open();
    }
  });
  palette.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      palette.close();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = topics.hidden ? [...results.querySelectorAll<HTMLAnchorElement>('[data-palette-link]')] : topicButtons;
    const target = event.target;
    const index = links.findIndex((link) => link === target);
    if (!links.length || (target !== input && index === -1)) return;
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? Math.min(index + 1, links.length - 1) : index - 1;
    (links[next] ?? input).focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (apply.disabled) return;
    palette.close();
    options.apply(input.value);
  });
  results.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('[data-palette-link]');
    if (!link) return;
    options.openResult(link.href, input.value);
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && palette.open) palette.close();
  });
}
