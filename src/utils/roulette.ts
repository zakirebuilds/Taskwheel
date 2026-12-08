import type { Activity, Category, WheelSlice } from '../types/activity';

export const MIN_WEIGHT = 1;
export const MAX_WEIGHT = 10;

export const CATEGORY_COLOR_SWATCHES = [
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#38BDF8', // Sky
  '#FB7185', // Rose
  '#A78BFA', // Violet
  '#F97316', // Tangerine
  '#2DD4BF', // Teal
  '#EAB308', // Gold
] as const;

export function clampWeight(weight: number): number {
  if (!Number.isFinite(weight)) return MIN_WEIGHT;
  return Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, Math.round(weight)));
}

export function normalizeRotation(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Computes proportional angular slices clockwise starting at 0° (12 o'clock).
 * Each activity's sweep angle is strictly proportional to its weight (1-10).
 */
export function computeWeightedSlices(
  activities: Activity[],
  categories: Category[],
): WheelSlice[] {
  if (activities.length === 0) return [];

  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  const normalized = activities.map((a) => ({
    activity: a,
    weight: clampWeight(a.weight),
  }));

  const totalWeight = normalized.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return [];

  let cursor = 0;
  return normalized.map(({ activity, weight }, index) => {
    const probability = weight / totalWeight;
    const sweepAngle = probability * 360;
    const startAngle = cursor;
    const endAngle = index === normalized.length - 1 ? 360 : cursor + sweepAngle;
    cursor = endAngle;

    const category = categoryMap.get(activity.categoryId);
    const fallbackColor = CATEGORY_COLOR_SWATCHES[index % CATEGORY_COLOR_SWATCHES.length];

    return {
      activity,
      category,
      color: category?.color ?? fallbackColor,
      weight,
      probability,
      startAngle,
      endAngle,
      sweepAngle,
      midAngle: startAngle + (endAngle - startAngle) / 2,
    };
  });
}

/**
 * Randomly picks a slice using exact cumulative weight probability.
 * Higher weight directly yields proportionally higher selection odds.
 */
export function pickWeightedSlice(
  slices: WheelSlice[],
  rng: () => number = Math.random,
): { slice: WheelSlice; index: number } | null {
  if (slices.length === 0) return null;

  const totalWeight = slices.reduce((sum, s) => sum + s.weight, 0);
  if (totalWeight <= 0) return null;

  const r = Math.min(0.999999999999, Math.max(0, rng()));
  const target = r * totalWeight;

  let cumulative = 0;
  for (let i = 0; i < slices.length; i++) {
    cumulative += slices[i].weight;
    if (target < cumulative) {
      return { slice: slices[i], index: i };
    }
  }

  const lastIdx = slices.length - 1;
  return { slice: slices[lastIdx], index: lastIdx };
}

/**
 * Given a wheel that renders slice i covering [startAngle, endAngle] clockwise from 12 o'clock,
 * rotating the wheel clockwise by `targetRotationDeg` moves wheel-angle `theta` to `(theta + R) mod 360`.
 * The fixed pointer sits at 12 o'clock (0°), so `theta` lands under the pointer when:
 *   (theta + R) mod 360 === 0  =>  R mod 360 === (360 - theta) mod 360.
 */
export function calculateSpinTargetRotation(
  currentRotationDeg: number,
  slice: WheelSlice,
  extraSpins = 6,
  rng: () => number = Math.random,
): number {
  // Keep landing point away from thin divider borders (15% padding on each side)
  const safeMargin = Math.min(slice.sweepAngle * 0.18, 8);
  const minHit = slice.startAngle + safeMargin;
  const maxHit = slice.endAngle - safeMargin;
  const hitAngle =
    maxHit > minHit
      ? minHit + rng() * (maxHit - minHit)
      : slice.midAngle;

  const desiredMod = normalizeRotation(360 - hitAngle);
  const currentMod = normalizeRotation(currentRotationDeg);
  const deltaMod = normalizeRotation(desiredMod - currentMod);

  const spins = Math.max(1, Math.round(extraSpins));
  return currentRotationDeg + spins * 360 + deltaMod;
}

/**
 * Inverse lookup: given any wheel clockwise rotation in degrees, returns the slice
 * currently resting under the 12 o'clock (0°) top pointer.
 */
export function getSliceAtPointer(
  rotationDeg: number,
  slices: WheelSlice[],
): WheelSlice | null {
  if (slices.length === 0) return null;
  const wheelAngleAtTop = normalizeRotation(360 - normalizeRotation(rotationDeg));

  for (const slice of slices) {
    if (wheelAngleAtTop >= slice.startAngle && wheelAngleAtTop < slice.endAngle) {
      return slice;
    }
  }
  return slices[slices.length - 1];
}

export function formatProbability(probability: number): string {
  const pct = probability * 100;
  if (pct >= 10) return `${Math.round(pct)}%`;
  if (pct >= 1) return `${pct.toFixed(1)}%`;
  return `${pct.toFixed(1)}%`;
}
