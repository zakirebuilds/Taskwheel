import React, { useState } from 'react';
import { Check, Pencil, Plus, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import type { Activity, AppSettings, Category } from '../types/activity';
import { CATEGORY_COLOR_SWATCHES } from '../utils/roulette';
import { PWAInstallButton } from './PWAInstallButton';

interface CategoriesViewProps {
  categories: Category[];
  activities: Activity[];
  settings: AppSettings;
  completedTodayCount: number;
  totalCompleted: number;
  onCreateCategory: (name: string, color: string) => void;
  onUpdateCategory: (id: string, name: string, color: string) => void;
  onDeleteCategory: (id: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetCompletedToday: () => void;
  onRestoreDefaults: () => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  categories,
  activities,
  settings,
  completedTodayCount,
  totalCompleted,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onUpdateSettings,
  onResetCompletedToday,
  onRestoreDefaults,
}) => {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(CATEGORY_COLOR_SWATCHES[0]);
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>(CATEGORY_COLOR_SWATCHES[0]);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setFormError('Enter a category name.');
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setFormError('A category with that name already exists.');
      return;
    }
    onCreateCategory(trimmed, newColor);
    setNewName('');
    setFormError('');
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
  };

  const commitEdit = (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdateCategory(id, trimmed, editColor);
    setEditingId(null);
  };

  return (
    <section aria-label="Categories and preferences" className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F3F5F8]">
          Categories & Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Organize your activities into categories and tune how the roulette behaves.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Categories Management */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl bg-[#141923] border border-[#222B3C] p-5 space-y-4"
            noValidate
          >
            <h2 className="font-display text-lg font-semibold text-[#F3F5F8]">
              Create Category
            </h2>

            {formError && (
              <p role="alert" className="text-xs text-rose-300">
                {formError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label htmlFor="new-category-name" className="sr-only">
                  Category name
                </label>
                <input
                  id="new-category-name"
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g., Outdoors, Social, Reading"
                  maxLength={32}
                  className="w-full min-h-[44px] rounded-xl bg-[#0D1119] border border-[#263042] px-4 text-sm text-[#F3F5F8] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-amber-400 transition whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>Add Category</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <span className="text-xs text-slate-400 mr-1">Color</span>
              {CATEGORY_COLOR_SWATCHES.map((swatch) => {
                const selected = newColor === swatch;
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setNewColor(swatch)}
                    aria-label={`Select color ${swatch}`}
                    aria-pressed={selected}
                    className={`w-8 h-8 rounded-full transition-transform flex items-center justify-center ${
                      selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141923] scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch }}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </form>

          {/* Existing Categories List */}
          <div className="rounded-2xl bg-[#141923] border border-[#222B3C] divide-y divide-[#1E2534] overflow-hidden">
            {categories.map((cat) => {
              const count = activities.filter((a) => a.categoryId === cat.id).length;
              const isEditing = editingId === cat.id;

              return (
                <div key={cat.id} className="p-4 sm:px-5">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          aria-label={`Rename category ${cat.name}`}
                          maxLength={32}
                          className="flex-1 min-h-[44px] rounded-xl bg-[#0D1119] border border-[#263042] px-3.5 text-sm text-[#F3F5F8] focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => commitEdit(cat.id)}
                          className="min-h-[44px] px-4 rounded-xl bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#1E2534] text-slate-300 text-xs font-medium hover:bg-[#262F42] transition"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {CATEGORY_COLOR_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => setEditColor(swatch)}
                            aria-label={`Choose color ${swatch}`}
                            className={`w-7 h-7 rounded-full ${
                              editColor === swatch
                                ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141923]'
                                : ''
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F3F5F8] truncate">
                            {cat.name}
                          </p>
                          <p className="text-xs text-slate-400 font-mono tabular-nums">
                            {count} {count === 1 ? 'activity' : 'activities'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          aria-label={`Edit category '${cat.name}'`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-[#222B3E] transition"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCategory(cat.id)}
                          disabled={categories.length <= 1}
                          aria-label={`Delete category '${cat.name}'`}
                          title={
                            categories.length <= 1
                              ? 'Keep at least one category'
                              : `Delete ${cat.name}`
                          }
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Preferences & Android PWA Install */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#141923] border border-[#222B3C] p-5 space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#F3F5F8]">
              Preferences
            </h2>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F3F5F8]">Wheel Sound Effects</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Subtle click ticks while spinning and chime on result
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                aria-label="Toggle wheel sound effects"
                onClick={() =>
                  onUpdateSettings({ soundEnabled: !settings.soundEnabled })
                }
                className={`min-h-[44px] px-3.5 rounded-xl inline-flex items-center gap-2 text-xs font-medium border transition shrink-0 ${
                  settings.soundEnabled
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                    : 'bg-[#0D1119] border-[#263042] text-slate-400'
                }`}
              >
                {settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Muted</span>
                  </>
                )}
              </button>
            </div>

            <div className="h-px bg-[#1E2534]" />

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F3F5F8]">
                  Hide Completed Today
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Skip activities you already finished today ({completedTodayCount} done today)
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.hideCompletedToday}
                aria-label="Toggle hide completed today"
                onClick={() =>
                  onUpdateSettings({
                    hideCompletedToday: !settings.hideCompletedToday,
                  })
                }
                className={`min-h-[44px] px-4 rounded-xl text-xs font-medium border transition shrink-0 ${
                  settings.hideCompletedToday
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-[#0D1119] border-[#263042] text-slate-400'
                }`}
              >
                {settings.hideCompletedToday ? 'Hiding' : 'Include All'}
              </button>
            </div>

            {completedTodayCount > 0 && (
              <button
                type="button"
                onClick={onResetCompletedToday}
                className="w-full min-h-[44px] rounded-xl bg-[#1B2230] text-xs font-medium text-slate-200 hover:bg-[#242D3F] transition"
              >
                Reset Today&apos;s Completed List ({completedTodayCount})
              </button>
            )}

            <div className="h-px bg-[#1E2534]" />

            <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
              <span>All-time completed</span>
              <span className="text-[#F3F5F8] font-semibold">{totalCompleted}</span>
            </div>
          </div>

          {/* Install on Android / Home Screen */}
          <div className="rounded-2xl bg-[#141923] border border-[#222B3C] p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#F3F5F8]">
              Install on Your Phone
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Add Outspin to your Android home screen so it opens instantly offline—faster than opening social media.
            </p>
            <div className="pt-1">
              <PWAInstallButton variant="panel" />
            </div>
          </div>

          {/* Restore Starter Activities */}
          <div className="rounded-2xl bg-[#141923] border border-[#222B3C] p-5">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[44px] rounded-xl border border-[#263042] text-xs font-medium text-slate-300 hover:text-white hover:border-[#37455E] inline-flex items-center justify-center gap-2 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restore Starter Activities</span>
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-300">
                  Replace your current list with the 8 starter activities and default categories?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreDefaults();
                      setConfirmReset(false);
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400 transition"
                  >
                    Yes, Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#1E2534] text-slate-200 text-xs font-medium hover:bg-[#262F42] transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
