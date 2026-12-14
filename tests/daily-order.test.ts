import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

interface Item { name: string; added: string }
type DailyOrder = (items: Item[], date: string) => { fresh: Item[]; rest: Item[] };

const sandbox: { inspiraryDailyOrder?: { order: DailyOrder } } = {};
runInNewContext(readFileSync(new URL('../src/scripts/daily-order.js', import.meta.url), 'utf8'), sandbox);
const dailyOrder = sandbox.inspiraryDailyOrder!.order;
const names = (date: string) => {
  const { fresh, rest } = dailyOrder(items, date);
  return [...fresh, ...rest].map(({ name }) => name);
};

const items: Item[] = [
  { name: 'Reicon', added: '2026-12-11' },
  { name: 'Winkfold', added: '2026-12-09' },
  { name: 'Shaape', added: '2026-11-30' },
  ...Array.from({ length: 40 }, (_, index) => ({ name: `Site ${index}`, added: '2026-10-01' })),
];

test('gives everyone the same order on the same day', () => {
  assert.deepEqual(names('2026-12-14'), names('2026-12-14'));
});

test('changes the order from one day to the next', () => {
  assert.notDeepEqual(names('2026-12-14').slice(2), names('2026-12-15').slice(2));
});

test('keeps every site, once', () => {
  assert.deepEqual([...names('2026-12-14')].sort(), items.map(({ name }) => name).sort());
});

test('pins sites added in the last 14 days on top, newest first', () => {
  const { fresh } = dailyOrder(items, '2026-12-14');
  assert.deepEqual([...fresh].map(({ name }) => name), ['Reicon', 'Winkfold']);
  assert.deepEqual(names('2026-12-13').slice(0, 3), ['Reicon', 'Winkfold', 'Shaape']);
  assert.equal(dailyOrder(items, '2026-12-25').fresh.length, 0);
});

test('does not change the list it is given', () => {
  const copy = structuredClone(items);
  dailyOrder(items, '2026-12-14');
  assert.deepEqual(items, copy);
});
