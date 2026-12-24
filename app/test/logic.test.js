const test = require('node:test');
const assert = require('node:assert');
const L = require('../logic.js');

const bleed = { flow: 'medium' };

test('symptoms never add XP', () => {
  assert.equal(L.totalXp({ '2026-01-05': { symptoms: [] } }),
    L.totalXp({ '2026-01-05': { symptoms: ['Cramps', 'Headache'] } }));
});

test('rest earns the same as movement', () => {
  assert.equal(L.totalXp({ '2026-01-05': { activity: 'rest' } }),
    L.totalXp({ '2026-01-05': { activity: 'strength' } }));
});

test('weekly bonus lands once, and missed days take nothing away', () => {
  const e = {};
  for (const d of ['05', '06', '07', '08', '09']) e['2026-01-' + d] = {};
  assert.equal(L.totalXp(e), 5 * L.XP_CHECKIN + L.XP_WEEK_BONUS);
  e['2026-03-01'] = {};
  assert.equal(L.totalXp(e), 6 * L.XP_CHECKIN + L.XP_WEEK_BONUS);
});

test('levels', () => {
  assert.deepEqual(L.levelFor(0), { level: 1, into: 0, need: 50 });
  assert.deepEqual(L.levelFor(150), { level: 3, into: 0, need: 150 });
});

test('consecutive bleeding days are one period; spotting does not start one', () => {
  assert.deepEqual(L.periodStarts({ '2026-01-01': bleed, '2026-01-02': bleed,
    '2026-01-04': bleed, '2026-01-20': { flow: 'spotting' }, '2026-01-30': bleed }),
  ['2026-01-01', '2026-01-30']);
});

test('irregular cycles give a range, and too little data gives none', () => {
  assert.equal(L.nextPeriodWindow({ '2026-01-01': bleed }).ready, false);
  const w = L.nextPeriodWindow({ '2026-01-01': bleed, '2026-01-27': bleed, '2026-03-08': bleed });
  assert.deepEqual([w.from, w.to], ['2026-04-03', '2026-04-17']);
});
