import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

interface Item { name: string; added: string; preview: boolean }
type DailyOrder = (items: Item[], date: string) => { pick?: Item; fresh: Item[]; rest: Item[] };

const sandbox: { inspiraryDailyOrder?: { order: DailyOrder } } = {};
runInNewContext(readFileSync(new URL('../src/scripts/daily-order.js', import.meta.url), 'utf8'), sandbox);
const dailyOrder = sandbox.inspiraryDailyOrder!.order;
const names = (date: string) => {
  const { pick, fresh, rest } = dailyOrder(items, date);
  return [...(pick ? [pick] : []), ...fresh, ...rest].map(({ name }) => name);
};

const items: Item[] = [
  { name: 'Reicon', added: '2026-12-11', preview: true },
  { name: 'Winkfold', added: '2026-12-09', preview: true },
  { name: 'Shaape', added: '2026-11-30', preview: true },
  ...Array.from({ length: 40 }, (_, index) => ({ name: `Site ${index}`, added: '2026-10-01', preview: index % 3 > 0 })),
];

test('gives everyone the same order on the same day', () => {
  assert.deepEqual(names('2026-12-14'), names('2026-12-14'));
});

test('changes the order from one day to the next', () => {
  assert.notDeepEqual(names('2026-12-14').slice(3), names('2026-12-15').slice(3));
});

test('keeps every site, once', () => {
  assert.deepEqual([...names('2026-12-14')].sort(), items.map(({ name }) => name).sort());
});

test('puts the pick first, then sites added in the last 14 days, newest first', () => {
  const { pick, fresh } = dailyOrder(items, '2026-12-14');
  assert.deepEqual([...fresh].map(({ name }) => name), ['Reicon', 'Winkfold']);
  assert.deepEqual(names('2026-12-14').slice(1, 3), ['Reicon', 'Winkfold']);
  assert.deepEqual(names('2026-12-13').slice(1, 4), ['Reicon', 'Winkfold', 'Shaape']);
  assert.equal(names('2026-12-14')[0], pick!.name);
  assert.ok(pick!.preview && !fresh.includes(pick!));
  assert.equal(dailyOrder(items, '2026-12-25').fresh.length, 0);
});

test('picks a site with a screenshot, a different one most days', () => {
  const picks = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'].map((date) => dailyOrder(items, date).pick!);
  assert.ok(picks.every(({ preview }) => preview));
  assert.ok(new Set(picks.map(({ name }) => name)).size > 1);
});

test('does not change the list it is given', () => {
  const copy = structuredClone(items);
  dailyOrder(items, '2026-12-14');
  assert.deepEqual(items, copy);
});
