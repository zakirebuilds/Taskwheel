import React, { useMemo, useState } from 'react';
import { Minus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Activity, Category } from '../types/activity';
import { formatProbability, MAX_WEIGHT, MIN_WEIGHT } from '../utils/roulette';

interface ActivitiesViewProps {
  activities: Activity[];
  categories: Category[];
  completedTodayIds: string[];
  onAddActivity: () => void;
  onEditActivity: (activity: Activity) => void;
  onDeleteActivity: (activityId: string) => void;
  onChangeWeight: (activityId: string, nextWeight: number) => void;
}

type SortMode = 'weight-desc' | 'newest' | 'name' | 'least-completed';

export const ActivitiesView: React.FC<ActivitiesViewProps> = ({
  activities,
  categories,
  completedTodayIds,
  onAddActivity,
  onEditActivity,
  onDeleteActivity,
  onChangeWeight,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortMode>('weight-desc');

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const completedTodaySet = useMemo(
    () => new Set(completedTodayIds),
    [completedTodayIds],
  );

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activities.filter((a) => {
      if (categoryFilter !== 'all' && a.categoryId !== categoryFilter) return false;
      if (!q) return true;
      const catName = categoryMap.get(a.categoryId)?.name.toLowerCase() ?? '';
      return a.title.toLowerCase().includes(q) || catName.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'weight-desc') return b.weight - a.weight || b.createdAt - a.createdAt;
      if (sortBy === 'newest') return b.createdAt - a.createdAt;
      if (sortBy === 'least-completed') return a.completedCount - b.completedCount;
      return a.title.localeCompare(b.title);
    });
  }, [activities, categoryFilter, searchQuery, sortBy, categoryMap]);

  const filteredTotalWeight = useMemo(
    () => filteredActivities.reduce((sum, a) => sum + a.weight, 0),
    [filteredActivities],
  );

  return (
    <section aria-label="Manage activities" className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F3F5F8]">
            Activities
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Adjust weights from 1 to 10 to control how often each activity lands on the wheel.
          </p>
        </div>

        <p className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
          {filteredActivities.length} shown · total weight {filteredTotalWeight}
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search activities..."
              aria-label="Search activities"
              className="w-full min-h-[44px] rounded-xl bg-[#141923] border border-[#242D3F] pl-10 pr-4 text-sm text-[#F3F5F8] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 transition"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            aria-label="Sort activities"
            className="min-h-[44px] rounded-xl bg-[#141923] border border-[#242D3F] px-3.5 text-sm text-slate-200 focus:outline-none focus:border-amber-500 transition shrink-0"
          >
            <option value="weight-desc">Highest weight</option>
            <option value="newest">Newest</option>
            <option value="least-completed">Least done</option>
            <option value="name">A–Z</option>
          </select>
        </div>

        {/* Interactive Category Filter Buttons */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
          role="group"
          aria-label="Filter activities by category"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'bg-[#263042] text-[#F3F5F8]'
                : 'bg-[#141923] text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({activities.length})
          </button>
          {categories.map((cat) => {
            const active = categoryFilter === cat.id;
            const count = activities.filter((a) => a.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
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
                <span>
                  {cat.name} ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Activity List */}
      {filteredActivities.length === 0 ? (
        <div className="rounded-2xl bg-[#141923] border border-[#222B3C] p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#F3F5F8]">
            {activities.length === 0 ? 'No activities yet' : 'No matching activities'}
          </p>
          <p className="mt-1.5 text-sm text-slate-400">
            {activities.length === 0
              ? 'Add a few offline things you actually enjoy doing when boredom hits.'
              : 'Try clearing your search or switching category filters.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {activities.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E2534] text-sm font-medium text-slate-200 hover:bg-[#262F42] transition"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onAddActivity}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 transition"
            >
              Add Activity
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#141923] border border-[#222B3C] divide-y divide-[#1E2534] overflow-hidden">
          {filteredActivities.map((activity) => {
            const category = categoryMap.get(activity.categoryId);
            const probability =
              filteredTotalWeight > 0 ? activity.weight / filteredTotalWeight : 0;
            const doneToday = completedTodaySet.has(activity.id);

            return (
              <div
                key={activity.id}
                className="p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#181F2C]/60 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: category?.color ?? '#94A3B8' }}
                      aria-hidden="true"
                    />
                    <h3 className="text-base font-medium text-[#F3F5F8] truncate">
                      {activity.title}
                    </h3>
                  </div>

                  {/* Unboxed zero-pill metadata line */}
                  <div className="mt-1 pl-5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                    <span>{category?.name ?? 'Uncategorized'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-amber-400/90">
                      {formatProbability(probability)} odds
                    </span>
                    {activity.durationMinutes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {activity.durationMinutes} min
                        </span>
                      </>
                    )}
                    {activity.completedCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-emerald-400">
                          Done {activity.completedCount}×{doneToday ? ' today' : ''}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Weight Controls & Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-2 pl-5 sm:pl-0 shrink-0">
                  <div
                    className="inline-flex items-center rounded-xl bg-[#0D1119] border border-[#242D3F]"
                    aria-label={`Weight for ${activity.title}`}
                  >
                    <button
                      type="button"
                      onClick={() => onChangeWeight(activity.id, activity.weight - 1)}
                      disabled={activity.weight <= MIN_WEIGHT}
                      aria-label={`Decrease weight of ${activity.title}`}
                      className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-35 transition"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-12 text-center font-mono tabular-nums text-xs font-semibold text-[#F3F5F8]">
                      W {activity.weight}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeWeight(activity.id, activity.weight + 1)}
                      disabled={activity.weight >= MAX_WEIGHT}
                      aria-label={`Increase weight of ${activity.title}`}
                      className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-35 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditActivity(activity)}
                    aria-label={`Edit '${activity.title}'`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-[#222B3E] transition"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteActivity(activity.id)}
                    aria-label={`Delete '${activity.title}'`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
