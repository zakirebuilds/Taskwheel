import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  FolderKanban,
  ListChecks,
  Minus,
  Plus,
  RotateCw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Activity, AppSettings, Category, PersistedState, WheelSlice } from './types/activity';
import {
  calculateSpinTargetRotation,
  clampWeight,
  computeWeightedSlices,
  formatProbability,
  getSliceAtPointer,
  MAX_WEIGHT,
  MIN_WEIGHT,
  pickWeightedSlice,
} from './utils/roulette';
import {
  createDefaultState,
  generateId,
  getLocalDateString,
  loadState,
  saveState,
} from './utils/storage';
import { playTickSound, playWinChime, triggerHaptic } from './utils/sound';
import { RouletteWheel } from './components/RouletteWheel';
import { ResultModal } from './components/ResultModal';
import { ActivityModal, type ActivityFormValues } from './components/ActivityModal';
import { ActivitiesView } from './components/ActivitiesView';
import { CategoriesView } from './components/CategoriesView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { LaunchSplash } from './components/LaunchSplash';
import { useOnlineStatus } from './hooks/useOnlineStatus';

type ActiveTab = 'wheel' | 'activities' | 'categories';

interface DeletedSnapshot {
  activity: Activity;
  timeoutId: number;
}

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('wheel');

  // Wheel animation state
  const [rotation, setRotation] = useState<number>(0);
  const rotationRef = useRef<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [pointerBounce, setPointerBounce] = useState<boolean>(false);
  const [selectedSlice, setSelectedSlice] = useState<WheelSlice | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  // Undo delete banner
  const [undoSnapshot, setUndoSnapshot] = useState<DeletedSnapshot | null>(null);

  const rafRef = useRef<number | null>(null);
  const pointerTimeoutRef = useRef<number | null>(null);
  const isOnline = useOnlineStatus();

  // Persist every state change to localStorage immediately
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (pointerTimeoutRef.current !== null) window.clearTimeout(pointerTimeoutRef.current);
    };
  }, []);

  const completedTodaySet = useMemo(
    () => new Set(state.completedTodayIds),
    [state.completedTodayIds],
  );

  // Active pool eligible for the roulette wheel
  const activePool = useMemo(() => {
    return state.activities.filter((a) => {
      if (
        state.settings.selectedCategoryId !== 'all' &&
        a.categoryId !== state.settings.selectedCategoryId
      ) {
        return false;
      }
      if (state.settings.hideCompletedToday && completedTodaySet.has(a.id)) {
        return false;
      }
      return true;
    });
  }, [
    state.activities,
    state.settings.selectedCategoryId,
    state.settings.hideCompletedToday,
    completedTodaySet,
  ]);

  const slices = useMemo(
    () => computeWeightedSlices(activePool, state.categories),
    [activePool, state.categories],
  );

  const totalPoolWeight = useMemo(
    () => slices.reduce((sum, s) => sum + s.weight, 0),
    [slices],
  );

  const handleSpin = useCallback(() => {
    if (isSpinning || slices.length === 0) return;

    const picked = pickWeightedSlice(slices);
    if (!picked) return;

    setSelectedSlice(null);
    setIsSpinning(true);
    triggerHaptic(18);

    const startRotation = rotationRef.current;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targetRotation = calculateSpinTargetRotation(
      startRotation,
      picked.slice,
      prefersReducedMotion ? 1 : 6,
    );

    if (prefersReducedMotion) {
      rotationRef.current = targetRotation;
      setRotation(targetRotation);
      setIsSpinning(false);
      setSelectedSlice(picked.slice);
      playWinChime(state.settings.soundEnabled);
      setState((prev) => ({ ...prev, totalSpins: prev.totalSpins + 1 }));
      return;
    }

    const durationMs = 3600;
    const startTime = performance.now();
    let lastPointerSliceId = getSliceAtPointer(startRotation, slices)?.activity.id ?? null;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quartic deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const currentDeg = startRotation + (targetRotation - startRotation) * eased;

      rotationRef.current = currentDeg;
      setRotation(currentDeg);

      const underPointer = getSliceAtPointer(currentDeg, slices);
      if (underPointer && underPointer.activity.id !== lastPointerSliceId) {
        lastPointerSliceId = underPointer.activity.id;
        playTickSound(state.settings.soundEnabled);
        setPointerBounce(true);
        if (pointerTimeoutRef.current !== null) {
          window.clearTimeout(pointerTimeoutRef.current);
        }
        pointerTimeoutRef.current = window.setTimeout(() => {
          setPointerBounce(false);
        }, 65);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setPointerBounce(false);
        setIsSpinning(false);
        setSelectedSlice(picked.slice);
        playWinChime(state.settings.soundEnabled);
        triggerHaptic([20, 40, 25]);
        setState((prev) => ({ ...prev, totalSpins: prev.totalSpins + 1 }));
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [isSpinning, slices, state.settings.soundEnabled]);

  const handleCompleteActivity = (activityId: string) => {
    const today = getLocalDateString();
    setState((prev) => {
      const isSameDay = prev.lastResetDate === today;
      const baseTodayIds = isSameDay ? prev.completedTodayIds : [];
      const nextTodayIds = baseTodayIds.includes(activityId)
        ? baseTodayIds
        : [...baseTodayIds, activityId];

      return {
        ...prev,
        activities: prev.activities.map((a) =>
          a.id === activityId
            ? {
                ...a,
                completedCount: a.completedCount + 1,
                lastCompletedAt: Date.now(),
              }
            : a,
        ),
        completedTodayIds: nextTodayIds,
        lastResetDate: today,
        totalCompleted: prev.totalCompleted + 1,
      };
    });
    triggerHaptic(30);
    setSelectedSlice(null);
  };

  const handleSpinAgain = () => {
    setSelectedSlice(null);
    window.setTimeout(() => {
      handleSpin();
    }, 60);
  };

  const openCreateModal = () => {
    setEditingActivity(null);
    setModalOpen(true);
  };

  const openEditModal = (activity: Activity) => {
    setEditingActivity(activity);
    setModalOpen(true);
  };

  const handleSaveActivity = (values: ActivityFormValues) => {
    if (editingActivity) {
      setState((prev) => ({
        ...prev,
        activities: prev.activities.map((a) =>
          a.id === editingActivity.id
            ? {
                ...a,
                title: values.title,
                categoryId: values.categoryId,
                weight: values.weight,
                durationMinutes: values.durationMinutes,
                notes: values.notes,
              }
            : a,
        ),
      }));
    } else {
      const newActivity: Activity = {
        id: generateId('act'),
        title: values.title,
        categoryId: values.categoryId,
        weight: values.weight,
        durationMinutes: values.durationMinutes,
        notes: values.notes,
        completedCount: 0,
        createdAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        activities: [newActivity, ...prev.activities],
      }));
    }
    setModalOpen(false);
    setEditingActivity(null);
  };

  const handleDeleteActivity = (activityId: string) => {
    const target = state.activities.find((a) => a.id === activityId);
    if (!target) return;

    if (undoSnapshot) {
      window.clearTimeout(undoSnapshot.timeoutId);
    }

    setState((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== activityId),
      completedTodayIds: prev.completedTodayIds.filter((id) => id !== activityId),
    }));

    const timeoutId = window.setTimeout(() => {
      setUndoSnapshot(null);
    }, 5000);
    setUndoSnapshot({ activity: target, timeoutId });
  };

  const handleUndoDelete = () => {
    if (!undoSnapshot) return;
    window.clearTimeout(undoSnapshot.timeoutId);
    const restored = undoSnapshot.activity;
    setState((prev) => ({
      ...prev,
      activities: [restored, ...prev.activities],
    }));
    setUndoSnapshot(null);
  };

  const handleChangeWeight = (activityId: string, nextWeight: number) => {
    const clamped = clampWeight(nextWeight);
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((a) =>
        a.id === activityId ? { ...a, weight: clamped } : a,
      ),
    }));
  };

  const handleCreateCategory = (name: string, color: string) => {
    const newCat: Category = {
      id: generateId('cat'),
      name,
      color,
    };
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
  };

  const handleUpdateCategory = (id: string, name: string, color: string) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) =>
        c.id === id ? { ...c, name, color } : c,
      ),
    }));
  };

  const handleDeleteCategory = (id: string) => {
    if (state.categories.length <= 1) return;
    const remaining = state.categories.filter((c) => c.id !== id);
    const fallbackId = remaining[0].id;

    setState((prev) => ({
      ...prev,
      categories: remaining,
      activities: prev.activities.map((a) =>
        a.categoryId === id ? { ...a, categoryId: fallbackId } : a,
      ),
      settings: {
        ...prev.settings,
        selectedCategoryId:
          prev.settings.selectedCategoryId === id
            ? 'all'
            : prev.settings.selectedCategoryId,
      },
    }));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleResetCompletedToday = () => {
    setState((prev) => ({
      ...prev,
      completedTodayIds: [],
      lastResetDate: getLocalDateString(),
    }));
  };

  const handleRestoreDefaults = () => {
    setState(createDefaultState());
    setSelectedSlice(null);
  };

  const otherTotalWeightForModal = useMemo(() => {
    const allWeight = state.activities.reduce((sum, a) => sum + a.weight, 0);
    return editingActivity ? Math.max(0, allWeight - editingActivity.weight) : allWeight;
  }, [state.activities, editingActivity]);

  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#F3F5F8] flex flex-col">
      {/* Compact Top Bar (<= 48px mobile, 64px desktop) */}
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-[#0B0E14]/90 backdrop-blur-md border-b border-[#1B2230]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('wheel')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 32 32"
              className="shrink-0"
              aria-hidden="true"
            >
              <circle cx="16" cy="16" r="14" fill="#141923" stroke="#2D374B" strokeWidth="2" />
              <path d="M16 16 L16 4 A12 12 0 0 1 26.4 10 Z" fill="#F59E0B" />
              <path d="M16 16 L26.4 10 A12 12 0 0 1 26.4 22 Z" fill="#10B981" />
              <path d="M16 16 L26.4 22 A12 12 0 0 1 16 28 Z" fill="#38BDF8" />
              <circle cx="16" cy="16" r="4" fill="#0B0E14" stroke="#F3F5F8" strokeWidth="1.5" />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-[#F3F5F8]">
              Outspin
            </span>
          </button>

          {/* Zone 2: Desktop Navigation */}
          <nav
            className="hidden md:flex items-center gap-6"
            aria-label="Primary navigation"
          >
            {(
              [
                { id: 'wheel', label: 'Wheel' },
                { id: 'activities', label: `Activities (${state.activities.length})` },
                { id: 'categories', label: 'Categories' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#F3F5F8]' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-500 rounded-full"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action (+ optional PWA install) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[36px] md:min-h-[40px] px-3.5 md:px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs md:text-sm inline-flex items-center gap-1.5 hover:bg-amber-400 active:scale-[0.98] transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>Add Activity</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:py-8">
        {activeTab === 'wheel' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left / Primary Stage: Wheel & Spin Action */}
            <div className="lg:col-span-7 flex flex-col items-center">
              {/* Headline + Quick Sound/Today Stats */}
              <div className="w-full flex items-center justify-between gap-4 mb-4">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F3F5F8] text-balance">
                    Skip the scroll. Spin something real.
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5 font-mono tabular-nums">
                    {slices.length} active · {state.completedTodayIds.length} done today ·{' '}
                    {state.totalCompleted} total
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleUpdateSettings({ soundEnabled: !state.settings.soundEnabled })
                  }
                  aria-label={
                    state.settings.soundEnabled ? 'Mute wheel sound' : 'Enable wheel sound'
                  }
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#141923] border border-[#222B3C] text-slate-300 hover:text-white transition shrink-0"
                >
                  {state.settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-500" />
                  )}
                </button>
              </div>

              {/* Category Filter Strip */}
              <div
                className="w-full flex items-center gap-1.5 overflow-x-auto pb-2 mb-4"
                role="group"
                aria-label="Filter wheel by category"
              >
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => handleUpdateSettings({ selectedCategoryId: 'all' })}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap shrink-0 ${
                    state.settings.selectedCategoryId === 'all'
                      ? 'bg-[#263042] text-[#F3F5F8]'
                      : 'bg-[#141923] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  All Categories
                </button>
                {state.categories.map((cat) => {
                  const active = state.settings.selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={isSpinning}
                      onClick={() => handleUpdateSettings({ selectedCategoryId: cat.id })}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#263042] text-[#F3F5F8]'
                          : 'bg-[#141923] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Roulette Wheel */}
              <div className="my-2 sm:my-4">
                <RouletteWheel
                  slices={slices}
                  rotation={rotation}
                  isSpinning={isSpinning}
                  pointerBounce={pointerBounce}
                  onSpin={handleSpin}
                  onAddActivity={openCreateModal}
                />
              </div>

              {/* Thumb-Friendly Primary Spin CTA */}
              <div className="w-full max-w-sm mt-5">
                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={isSpinning || slices.length === 0}
                  className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-amber-500 text-slate-950 font-display font-bold text-base tracking-tight flex items-center justify-center gap-2.5 shadow-lg shadow-amber-500/15 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition"
                >
                  <RotateCw
                    className={`w-5 h-5 stroke-[2.25] ${isSpinning ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isSpinning ? 'Spinning…' : 'Spin the Wheel'}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Active Pool & Quick Weight Tuner (visible on desktop, stacked cleanly below on mobile) */}
            <aside className="lg:col-span-5 rounded-2xl bg-[#141923] border border-[#222B3C] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#1E2534] flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#F3F5F8]">
                    Active Wheel Odds
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tap + or − to shift probabilities in real time
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('activities')}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-amber-400 hover:bg-amber-500/10 transition whitespace-nowrap shrink-0"
                >
                  Manage All
                </button>
              </div>

              {slices.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-slate-300">No activities match this filter.</p>
                  {state.settings.hideCompletedToday &&
                    state.completedTodayIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleResetCompletedToday}
                        className="mt-3 min-h-[40px] px-4 py-2 rounded-xl bg-[#1E2534] text-xs font-medium text-slate-200 hover:bg-[#262F42] transition"
                      >
                        Show Completed Today Again
                      </button>
                    )}
                </div>
              ) : (
                <div className="divide-y divide-[#1E2534] max-h-[380px] lg:max-h-[640px] overflow-y-auto">
                  {slices.map((slice) => {
                    const pct = totalPoolWeight > 0 ? slice.weight / totalPoolWeight : 0;
                    return (
                      <div
                        key={slice.activity.id}
                        className="px-5 py-3 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => openEditModal(slice.activity)}
                          className="min-w-0 flex-1 text-left group focus-visible:outline-none"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: slice.color }}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-medium text-[#F3F5F8] group-hover:text-amber-300 transition truncate">
                              {slice.activity.title}
                            </span>
                          </div>
                          <div className="mt-0.5 pl-5 text-xs text-slate-400 font-mono tabular-nums">
                            {slice.category?.name ?? 'Activity'} · {formatProbability(pct)}
                          </div>
                        </button>

                        <div className="inline-flex items-center rounded-lg bg-[#0D1119] border border-[#242D3F] shrink-0">
                          <button
                            type="button"
                            disabled={isSpinning || slice.weight <= MIN_WEIGHT}
                            onClick={() =>
                              handleChangeWeight(slice.activity.id, slice.weight - 1)
                            }
                            aria-label={`Decrease weight for ${slice.activity.title}`}
                            className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-35 transition"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono tabular-nums text-xs font-semibold text-[#F3F5F8]">
                            {slice.weight}
                          </span>
                          <button
                            type="button"
                            disabled={isSpinning || slice.weight >= MAX_WEIGHT}
                            onClick={() =>
                              handleChangeWeight(slice.activity.id, slice.weight + 1)
                            }
                            aria-label={`Increase weight for ${slice.activity.title}`}
                            className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-35 transition"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        )}

        {activeTab === 'activities' && (
          <ActivitiesView
            activities={state.activities}
            categories={state.categories}
            completedTodayIds={state.completedTodayIds}
            onAddActivity={openCreateModal}
            onEditActivity={openEditModal}
            onDeleteActivity={handleDeleteActivity}
            onChangeWeight={handleChangeWeight}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesView
            categories={state.categories}
            activities={state.activities}
            settings={state.settings}
            completedTodayCount={state.completedTodayIds.length}
            totalCompleted={state.totalCompleted}
            onCreateCategory={handleCreateCategory}
            onUpdateCategory={handleUpdateCategory}
            onDeleteCategory={handleDeleteCategory}
            onUpdateSettings={handleUpdateSettings}
            onResetCompletedToday={handleResetCompletedToday}
            onRestoreDefaults={handleRestoreDefaults}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (60px high; 48px + 60px = 108px < 15% of 844px) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe bg-[#0F131C]/95 backdrop-blur-md border-t border-[#1E2534]"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-3 h-full max-w-md mx-auto">
          {(
            [
              { id: 'wheel', label: 'Wheel', Icon: Disc3 },
              { id: 'activities', label: 'Activities', Icon: ListChecks },
              { id: 'categories', label: 'Categories', Icon: FolderKanban },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Selected Activity Result Dialog */}
      <ResultModal
        slice={selectedSlice}
        onComplete={handleCompleteActivity}
        onSpinAgain={handleSpinAgain}
        onClose={() => setSelectedSlice(null)}
      />

      {/* Create / Edit Activity Modal */}
      <ActivityModal
        isOpen={modalOpen}
        editingActivity={editingActivity}
        categories={state.categories}
        defaultCategoryId={state.settings.selectedCategoryId}
        otherTotalWeight={otherTotalWeightForModal}
        onSave={handleSaveActivity}
        onClose={() => {
          setModalOpen(false);
          setEditingActivity(null);
        }}
      />

      {/* Undo Delete Toast */}
      {undoSnapshot && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-40 sm:w-auto max-w-sm rounded-xl bg-[#1A2130] border border-[#2D384F] px-4 py-3 shadow-2xl flex items-center justify-between gap-4"
        >
          <span className="text-xs sm:text-sm text-slate-200 truncate">
            Removed &ldquo;{undoSnapshot.activity.title}&rdquo;
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="min-h-[36px] px-3 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-500/25 transition shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undo</span>
          </button>
        </div>
      )}

      {/* Non-intrusive Offline Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-4 z-40 rounded-lg bg-[#1C2331] border border-amber-500/40 px-3 py-1.5 text-xs font-medium text-amber-200 shadow-lg"
        >
          Offline Mode — Saved locally
        </div>
      )}

      {/* 1-Second Launch Screen */}
      <LaunchSplash />
    </div>
  );
}
