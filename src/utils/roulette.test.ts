import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSpinTargetRotation,
  clampWeight,
  computeWeightedSlices,
  getSliceAtPointer,
  pickWeightedSlice,
} from './roulette';
import { createDefaultCategories, parsePersistedState } from './storage';
import type { Activity } from '../types/activity';

function makePRNG(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeActivity(id: string, weight: number, categoryId = 'cat-move'): Activity {
  return {
    id,
    title: `Activity ${id}`,
    categoryId,
    weight,
    completedCount: 0,
    createdAt: 1000,
  };
}

test('clampWeight constrains values strictly to 1..10 integers', () => {
  assert.equal(clampWeight(-5), 1);
  assert.equal(clampWeight(0), 1);
  assert.equal(clampWeight(1), 1);
  assert.equal(clampWeight(5.6), 6);
  assert.equal(clampWeight(10), 10);
  assert.equal(clampWeight(42), 10);
  assert.equal(clampWeight(Number.NaN), 1);
});

test('computeWeightedSlices assigns sweep angles strictly proportional to weights', () => {
  const categories = createDefaultCategories();
  const activities = [makeActivity('a', 1), makeActivity('b', 3), makeActivity('c', 6)];
  const slices = computeWeightedSlices(activities, categories);

  assert.equal(slices.length, 3);
  assert.equal(slices[0].probability, 0.1);
  assert.equal(slices[1].probability, 0.3);
  assert.equal(slices[2].probability, 0.6);

  assert.equal(slices[0].startAngle, 0);
  assert.equal(slices[0].endAngle, 36);
  assert.equal(slices[1].startAngle, 36);
  assert.equal(slices[1].endAngle, 144);
  assert.equal(slices[2].startAngle, 144);
  assert.equal(slices[2].endAngle, 360);
});

test('pickWeightedSlice respects weight probabilities statistically', () => {
  const categories = createDefaultCategories();
  const activities = [
    makeActivity('low', 1),
    makeActivity('mid', 3),
    makeActivity('high', 6),
  ];
  const slices = computeWeightedSlices(activities, categories);
  const rng = makePRNG(1337);

  const counts = { low: 0, mid: 0, high: 0 };
  const trials = 20000;
  for (let i = 0; i < trials; i++) {
    const picked = pickWeightedSlice(slices, rng);
    assert.ok(picked);
    counts[picked.slice.activity.id as keyof typeof counts] += 1;
  }

  // Expected: low ~ 10% (2000), mid ~ 30% (6000), high ~ 60% (12000)
  const lowPct = counts.low / trials;
  const midPct = counts.mid / trials;
  const highPct = counts.high / trials;

  assert.ok(Math.abs(lowPct - 0.1) < 0.015, `lowPct was ${lowPct}`);
  assert.ok(Math.abs(midPct - 0.3) < 0.015, `midPct was ${midPct}`);
  assert.ok(Math.abs(highPct - 0.6) < 0.015, `highPct was ${highPct}`);
  assert.ok(counts.high > counts.mid * 1.8 && counts.mid > counts.low * 2.5);
});

test('calculateSpinTargetRotation always lands top pointer inside target slice', () => {
  const categories = createDefaultCategories();
  const activities = [
    makeActivity('tiny', 1),
    makeActivity('medium', 4),
    makeActivity('large', 10),
    makeActivity('small', 2),
  ];
  const slices = computeWeightedSlices(activities, categories);
  const rng = makePRNG(9999);

  let currentRotation = 0;
  for (let i = 0; i < 200; i++) {
    const picked = pickWeightedSlice(slices, rng);
    assert.ok(picked);
    const nextRotation = calculateSpinTargetRotation(currentRotation, picked.slice, 5, rng);

    assert.ok(
      nextRotation >= currentRotation + 5 * 360,
      `Rotation should advance monotonically by >= 5 turns`,
    );

    const landed = getSliceAtPointer(nextRotation, slices);
    assert.ok(landed);
    assert.equal(
      landed.activity.id,
      picked.slice.activity.id,
      `Expected ${picked.slice.activity.id} at rotation ${nextRotation}, got ${landed.activity.id}`,
    );
    currentRotation = nextRotation;
  }
});

test('parsePersistedState handles valid storage, corrupted JSON, and daily reset', () => {
  // Corrupted JSON falls back cleanly to defaults
  const fallback = parsePersistedState('{broken json', '2026-12-08');
  assert.ok(fallback.activities.length >= 6);
  assert.ok(fallback.categories.length >= 4);

  // Valid JSON preserves activities, weights, and resets completedTodayIds on a new day
  const sample = JSON.stringify({
    version: 1,
    categories: [{ id: 'c1', name: 'Outdoors', color: '#10B981' }],
    activities: [
      {
        id: 'a1',
        title: 'Watch sunset',
        categoryId: 'c1',
        weight: 12, // out of range -> should clamp to 10
        completedCount: 3,
        createdAt: 100,
      },
    ],
    settings: {
      selectedCategoryId: 'c1',
      soundEnabled: false,
      hideCompletedToday: true,
    },
    completedTodayIds: ['a1'],
    lastResetDate: '2026-12-07',
    totalSpins: 14,
    totalCompleted: 7,
  });

  const sameDay = parsePersistedState(sample, '2026-12-07');
  assert.equal(sameDay.activities[0].weight, 10);
  assert.deepEqual(sameDay.completedTodayIds, ['a1']);
  assert.equal(sameDay.totalSpins, 14);

  const nextDay = parsePersistedState(sample, '2026-12-08');
  assert.deepEqual(nextDay.completedTodayIds, []);
  assert.equal(nextDay.lastResetDate, '2026-12-08');
  assert.equal(nextDay.activities[0].title, 'Watch sunset');
});
