// Today's gallery order. Gallery.astro inlines this plain script right after the cards,
// so they are reordered before the first paint. tests/daily-order.test.ts runs it too.
(function () {
  const newDays = 14;
  const dayMs = 86_400_000;
  /** A tab gets its own pick once it has this many sites with screenshots. */
  const tabPickMinimum = 10;

  /**
   * The pick of the day comes first: the first shuffled site with a screenshot that isn't new.
   * Then sites added in the last 14 days, newest first, then the rest, shuffled with the UTC date as the seed.
   * Each big tab also gets a pick: its own first shuffled site with a screenshot that isn't new.
   */
  function dailyOrder(items, date) {
    const today = Date.parse(`${date}T00:00:00Z`);
    const isNew = (item) => today - Date.parse(`${item.added}T00:00:00Z`) < newDays * dayMs;
    const fresh = items.filter(isNew).sort((first, second) => second.added.localeCompare(first.added));
    const rest = items.filter((item) => !isNew(item));

    // FNV-1a turns the date into a seed, then mulberry32 drives a Fisher-Yates shuffle.
    let seed = 2_166_136_261;
    for (const char of date) seed = Math.imul(seed ^ char.charCodeAt(0), 16_777_619);
    const random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
    };
    for (let index = rest.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [rest[index], rest[other]] = [rest[other], rest[index]];
    }
    const pickIndex = rest.findIndex((item) => item.preview);
    const pick = pickIndex < 0 ? undefined : rest.splice(pickIndex, 1)[0];

    const tabPicks = {};
    const screenshots = {};
    for (const item of items) if (item.preview) screenshots[item.category] = (screenshots[item.category] ?? 0) + 1;
    for (const item of pick ? [pick, ...rest] : rest) {
      if (item.preview && !tabPicks[item.category] && screenshots[item.category] >= tabPickMinimum) tabPicks[item.category] = item;
    }
    return { pick, tabPicks, fresh, rest };
  }

  /** Puts the cards in today's order, labels new sites and moves the pick of the day for the tab on screen. */
  function applyDailyOrder(gallery, date = new Date().toISOString().slice(0, 10)) {
    try {
      const cards = [...gallery.querySelectorAll('[data-resource]')]
        .map((element) => ({ element, added: element.dataset.added, category: element.dataset.category, preview: Boolean(element.querySelector('img')) }));
      const { pick, tabPicks, fresh, rest } = dailyOrder(cards, date);
      const ordered = [...(pick ? [pick] : []), ...fresh, ...rest];
      ordered.forEach(({ element }, index) => {
        element.dataset.order = String(index);
        delete element.dataset.pick;
      });
      // data-pick lists the views a card is the pick for: "all" and its tab.
      for (const [view, card] of [['all', pick], ...Object.entries(tabPicks)]) {
        if (card) card.element.dataset.pick = [card.element.dataset.pick, view].filter(Boolean).join(' ');
      }

      // The page on screen shows its own pick first. directory.ts does the same when the tab changes.
      const active = gallery.dataset.active;
      const viewPick = active ? tabPicks[active] : pick;
      const shownOrder = viewPick ? [viewPick, ...ordered.filter((card) => card !== viewPick)] : ordered;
      for (const group of gallery.querySelectorAll('[data-result-list]')) {
        group.append(...shownOrder.map(({ element }) => element).filter((element) => element.parentElement === group));
      }
      for (const { element } of ordered) element.querySelector('[data-new]').hidden = !fresh.some((card) => card.element === element);

      const badge = gallery.querySelector('[data-daily-pick]');
      if (badge) {
        badge.dateTime = badge.title = date;
        if (viewPick) viewPick.element.querySelector('[data-caption]').append(badge);
        badge.hidden = !viewPick;
      }

      // Load the first screenshots on screen right away. The build marks them all lazy.
      const shown = shownOrder.filter(({ element }) => !element.hidden).map(({ element }) => element.querySelector('img')).filter(Boolean);
      shown.forEach((image, index) => image.setAttribute('loading', index < 6 ? 'eager' : 'lazy'));
      gallery.dataset.orderDate = date;
    } finally {
      gallery.removeAttribute('data-daily-order');
    }
  }

  globalThis.inspiraryDailyOrder = { order: dailyOrder, apply: applyDailyOrder };
})();
