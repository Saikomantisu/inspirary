import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSponsors, sponsorHref } from '../src/lib/sponsor-slots.ts';

const sponsor = { name: 'Acme UI', url: 'https://acme.dev/pricing?plan=pro', tagline: 'Components for React', logo: 'acme.svg' };
const logos = { 'acme.svg': '/_astro/acme.123.svg' };
const slots = (first: typeof sponsor | null) => [first, null, null, null, null];

test('keeps slot positions and counts open slots', () => {
  const result = parseSponsors({ pricePerMonth: 15, slots: slots(sponsor) }, logos);
  assert.equal(result.slots[0]?.logo, '/_astro/acme.123.svg');
  assert.equal(result.slots[1], null);
  assert.equal(result.openSlots, 4);
});

test('tags sponsor links without dropping their own query', () => {
  assert.equal(sponsorHref(sponsor.url), 'https://acme.dev/pricing?plan=pro&ref=inspirary');
});

test('rejects bad sponsor entries with the slot number', () => {
  assert.throws(() => parseSponsors({ pricePerMonth: 15, slots: [null, null] }, logos), /exactly 5/);
  assert.throws(() => parseSponsors({ pricePerMonth: 15, slots: slots({ ...sponsor, logo: 'missing.svg' }) }, logos), /slot 1: logo missing.svg/);
  assert.throws(() => parseSponsors({ pricePerMonth: 15, slots: slots({ ...sponsor, url: 'http://acme.dev' }) }, logos), /https/);
  assert.throws(() => parseSponsors({ pricePerMonth: 15, slots: slots({ ...sponsor, tagline: 'x'.repeat(51) }) }, logos), /50 characters/);
});
