import type { Activity, Category, PersistedState } from '../types/activity';
import { clampWeight, CATEGORY_COLOR_SWATCHES } from './roulette';

export const STORAGE_KEY = 'outspin_state_v1';
export const CURRENT_VERSION = 1;

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultCategories(): Category[] {
  return [
    { id: 'cat-move', name: 'Move', color: '#10B981' },
    { id: 'cat-create', name: 'Create', color: '#F59E0B' },
    { id: 'cat-mind', name: 'Mind', color: '#38BDF8' },
    { id: 'cat-reset', name: 'Reset', color: '#A78BFA' },
  ];
}

export function createDefaultActivities(now = Date.now()): Activity[] {
  return [
    {
      id: 'act-walk',
      title: '15-min walk outside without phone',
      categoryId: 'cat-move',
      weight: 9,
      durationMinutes: 15,
      completedCount: 0,
      createdAt: now - 8000,
    },
    {
      id: 'act-read',
      title: 'Read 10 pages of a real book',
      categoryId: 'cat-mind',
      weight: 8,
      durationMinutes: 15,
      completedCount: 0,
      createdAt: now - 7000,
    },
    {
      id: 'act-stretch',
      title: 'Do 20 pushups & shoulder stretch',
      categoryId: 'cat-move',
      weight: 7,
      durationMinutes: 5,
      completedCount: 0,
      createdAt: now - 6000,
    },
    {
      id: 'act-sketch',
      title: 'Sketch or jot ideas on paper',
      categoryId: 'cat-create',
      weight: 6,
      durationMinutes: 15,
      completedCount: 0,
      createdAt: now - 5000,
    },
    {
      id: 'act-tidy',
      title: 'Clear one messy surface for 5 mins',
      categoryId: 'cat-reset',
      weight: 6,
      durationMinutes: 5,
      completedCount: 0,
      createdAt: now - 4000,
    },
    {
      id: 'act-tea',
      title: 'Make tea or coffee slowly',
      categoryId: 'cat-reset',
      weight: 5,
      durationMinutes: 10,
      completedCount: 0,
      createdAt: now - 3000,
    },
    {
      id: 'act-practice',
      title: 'Practice a hobby or instrument',
      categoryId: 'cat-create',
      weight: 5,
      durationMinutes: 20,
      completedCount: 0,
      createdAt: now - 2000,
    },
    {
      id: 'act-breathe',
      title: 'Step outside for fresh air',
      categoryId: 'cat-mind',
      weight: 4,
      durationMinutes: 5,
      completedCount: 0,
      createdAt: now - 1000,
    },
  ];
}

export function createDefaultState(today: string = getLocalDateString()): PersistedState {
  return {
    version: CURRENT_VERSION,
    categories: createDefaultCategories(),
    activities: createDefaultActivities(),
    settings: {
      selectedCategoryId: 'all',
      soundEnabled: true,
      hideCompletedToday: false,
    },
    completedTodayIds: [],
    lastResetDate: today,
    totalSpins: 0,
    totalCompleted: 0,
  };
}

export function parsePersistedState(
  raw: string | null,
  today: string = getLocalDateString(),
): PersistedState {
  if (!raw) return createDefaultState(today);

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultState(today);
    }

    const categories: Category[] = Array.isArray(parsed.categories)
      ? parsed.categories
          .filter(
            (c): c is Category =>
              Boolean(c && typeof c.id === 'string' && typeof c.name === 'string' && c.name.trim()),
          )
          .map((c, idx) => ({
            id: c.id,
            name: c.name.trim().slice(0, 32),
            color:
              typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color)
                ? c.color
                : CATEGORY_COLOR_SWATCHES[idx % CATEGORY_COLOR_SWATCHES.length],
          }))
      : createDefaultCategories();

    const categoryIds = new Set(categories.map((c) => c.id));
    const fallbackCategoryId = categories[0]?.id ?? '';

    const activities: Activity[] = Array.isArray(parsed.activities)
      ? parsed.activities
          .filter(
            (a): a is Activity =>
              Boolean(a && typeof a.id === 'string' && typeof a.title === 'string' && a.title.trim()),
          )
          .map((a) => ({
            id: a.id,
            title: a.title.trim().slice(0, 120),
            categoryId: categoryIds.has(a.categoryId) ? a.categoryId : fallbackCategoryId,
            weight: clampWeight(Number(a.weight)),
            durationMinutes:
              typeof a.durationMinutes === 'number' && a.durationMinutes > 0
                ? Math.min(240, Math.round(a.durationMinutes))
                : undefined,
            notes: typeof a.notes === 'string' && a.notes.trim() ? a.notes.trim().slice(0, 280) : undefined,
            completedCount:
              typeof a.completedCount === 'number' && a.completedCount >= 0
                ? Math.floor(a.completedCount)
                : 0,
            lastCompletedAt:
              typeof a.lastCompletedAt === 'number' ? a.lastCompletedAt : undefined,
            createdAt: typeof a.createdAt === 'number' ? a.createdAt : Date.now(),
          }))
      : createDefaultActivities();

    const rawCatSetting = parsed.settings?.selectedCategoryId;
    const selectedCategoryId =
      rawCatSetting === 'all' || (typeof rawCatSetting === 'string' && categoryIds.has(rawCatSetting))
        ? rawCatSetting
        : 'all';

    const isSameDay = parsed.lastResetDate === today;

    return {
      version: CURRENT_VERSION,
      categories,
      activities,
      settings: {
        selectedCategoryId,
        soundEnabled:
          typeof parsed.settings?.soundEnabled === 'boolean'
            ? parsed.settings.soundEnabled
            : true,
        hideCompletedToday:
          typeof parsed.settings?.hideCompletedToday === 'boolean'
            ? parsed.settings.hideCompletedToday
            : false,
      },
      completedTodayIds:
        isSameDay && Array.isArray(parsed.completedTodayIds)
          ? parsed.completedTodayIds.filter((id): id is string => typeof id === 'string')
          : [],
      lastResetDate: today,
      totalSpins:
        typeof parsed.totalSpins === 'number' && parsed.totalSpins >= 0
          ? Math.floor(parsed.totalSpins)
          : 0,
      totalCompleted:
        typeof parsed.totalCompleted === 'number' && parsed.totalCompleted >= 0
          ? Math.floor(parsed.totalCompleted)
          : 0,
    };
  } catch {
    return createDefaultState(today);
  }
}

export function loadState(): PersistedState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultState();
  }
  try {
    return parsePersistedState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: PersistedState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in constrained environments
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
