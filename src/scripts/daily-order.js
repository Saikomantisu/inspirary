// Today's gallery order. Gallery.astro inlines this plain script right after the cards,
// so they are reordered before the first paint. tests/daily-order.test.ts runs it too.
(function () {
  const newDays = 14;
  const dayMs = 86_400_000;

  /** Sites added in the last 14 days come first, newest first. The rest are shuffled with the UTC date as the seed. */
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
    return { fresh, rest };
  }

  /** Puts the cards in today's order, labels new sites and moves the pick of the day. */
  function applyDailyOrder(gallery, date = new Date().toISOString().slice(0, 10)) {
    try {
      const cards = [...gallery.querySelectorAll('[data-resource]')].map((element) => ({ element, added: element.dataset.added }));
      const { fresh, rest } = dailyOrder(cards, date);
      const ordered = [...fresh, ...rest];
      ordered.forEach(({ element }, index) => { element.dataset.order = String(index); });
      for (const group of gallery.querySelectorAll('[data-result-list]')) {
        group.append(...ordered.map(({ element }) => element).filter((element) => element.parentElement === group));
      }
      for (const { element } of ordered) element.querySelector('[data-new]').hidden = !fresh.some((card) => card.element === element);

      const previews = rest.map(({ element }) => element).filter((element) => element.querySelector('img'));
      const badge = gallery.querySelector('[data-daily-pick]');
      if (badge && previews[0]) {
        badge.dateTime = badge.title = date;
        previews[0].querySelector('[data-caption]').append(badge);
        badge.hidden = false;
      }

      // Load the first screenshots on screen right away. The build marks them all lazy.
      const shown = ordered.filter(({ element }) => !element.hidden).map(({ element }) => element.querySelector('img')).filter(Boolean);
      shown.forEach((image, index) => image.setAttribute('loading', index < 6 ? 'eager' : 'lazy'));
      gallery.dataset.orderDate = date;
    } finally {
      gallery.removeAttribute('data-daily-order');
    }
  }

  globalThis.inspiraryDailyOrder = { order: dailyOrder, apply: applyDailyOrder };
})();
