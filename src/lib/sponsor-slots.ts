export interface Sponsor {
  name: string;
  url: string;
  tagline: string;
  logo: string;
}

export interface SponsorData {
  pricePerMonth: number;
  slots: (Sponsor | null)[];
}

export const SLOT_COUNT = 5;
export const TAGLINE_LIMIT = 50;

/** Adds the referral tag that lets sponsors see Inspirary visits in their own analytics. */
export function sponsorHref(url: string) {
  const link = new URL(url);
  link.searchParams.set('ref', 'inspirary');
  return link.href;
}

/**
 * Validates src/data/sponsors.json so a bad edit fails the build instead of shipping a broken slot.
 * `logos` maps file names in src/assets/sponsors/ to their built URLs.
 */
export function parseSponsors(data: SponsorData, logos: Record<string, string>) {
  const source = 'src/data/sponsors.json';
  if (!Number.isFinite(data.pricePerMonth) || data.pricePerMonth <= 0) {
    throw new Error(`${source}: pricePerMonth must be a positive number`);
  }
  if (!Array.isArray(data.slots) || data.slots.length !== SLOT_COUNT) {
    throw new Error(`${source}: slots must list exactly ${SLOT_COUNT} entries, using null for an empty slot`);
  }

  const slots = data.slots.map((sponsor, index) => {
    if (sponsor === null) return null;
    const where = `${source}: slot ${index + 1}`;
    for (const field of ['name', 'url', 'tagline', 'logo'] as const) {
      if (typeof sponsor[field] !== 'string' || !sponsor[field].trim()) throw new Error(`${where} is missing ${field}`);
    }
    if (!/^https:\/\//.test(sponsor.url)) throw new Error(`${where}: url must start with https://`);
    if (sponsor.tagline.length > TAGLINE_LIMIT) throw new Error(`${where}: tagline is longer than ${TAGLINE_LIMIT} characters`);
    const logo = logos[sponsor.logo];
    if (!logo) throw new Error(`${where}: logo ${sponsor.logo} was not found in src/assets/sponsors/`);
    return { ...sponsor, logo, href: sponsorHref(sponsor.url) };
  });

  return {
    pricePerMonth: data.pricePerMonth,
    slots,
    openSlots: slots.filter((slot) => slot === null).length,
  };
}
