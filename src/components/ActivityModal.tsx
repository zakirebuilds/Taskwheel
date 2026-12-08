import React, { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { Activity, Category } from '../types/activity';
import { clampWeight, formatProbability, MAX_WEIGHT, MIN_WEIGHT } from '../utils/roulette';

export interface ActivityFormValues {
  title: string;
  categoryId: string;
  weight: number;
  durationMinutes?: number;
  notes?: string;
}

interface ActivityModalProps {
  isOpen: boolean;
  editingActivity: Activity | null;
  categories: Category[];
  defaultCategoryId: string;
  otherTotalWeight: number;
  onSave: (values: ActivityFormValues) => void;
  onClose: () => void;
}

const DURATION_PRESETS = [5, 10, 15, 20, 30, 45];

export const ActivityModal: React.FC<ActivityModalProps> = ({
  isOpen,
  editingActivity,
  categories,
  defaultCategoryId,
  otherTotalWeight,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [weight, setWeight] = useState(5);
  const [durationInput, setDurationInput] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingActivity) {
      setTitle(editingActivity.title);
      setCategoryId(editingActivity.categoryId);
      setWeight(clampWeight(editingActivity.weight));
      setDurationInput(
        editingActivity.durationMinutes ? String(editingActivity.durationMinutes) : '',
      );
      setNotes(editingActivity.notes ?? '');
    } else {
      setTitle('');
      const fallbackCat =
        defaultCategoryId !== 'all' && categories.some((c) => c.id === defaultCategoryId)
          ? defaultCategoryId
          : categories[0]?.id ?? '';
      setCategoryId(fallbackCat);
      setWeight(5);
      setDurationInput('');
      setNotes('');
    }
    setError('');
  }, [isOpen, editingActivity, categories, defaultCategoryId]);

  if (!isOpen) return null;

  const estimatedProbability = weight / (otherTotalWeight + weight);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter an activity title.');
      return;
    }
    if (!categoryId) {
      setError('Please choose a category.');
      return;
    }

    const parsedDuration = durationInput.trim() ? Number(durationInput) : undefined;
    if (
      parsedDuration !== undefined &&
      (!Number.isFinite(parsedDuration) || parsedDuration <= 0 || parsedDuration > 240)
    ) {
      setError('Duration must be between 1 and 240 minutes.');
      return;
    }

    onSave({
      title: trimmedTitle,
      categoryId,
      weight: clampWeight(weight),
      durationMinutes: parsedDuration ? Math.round(parsedDuration) : undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#141923] border-t sm:border border-[#263042] p-6 pb-8 sm:pb-6 shadow-2xl">
        <div className="w-10 h-1 rounded-full bg-[#2B3548] mx-auto mb-4 sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-4">
          <h2
            id="activity-modal-title"
            className="font-display text-xl font-bold text-[#F3F5F8]"
          >
            {editingActivity ? 'Edit Activity' : 'New Activity'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity form"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-[#1E2534] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="activity-title-input"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              Activity
            </label>
            <input
              id="activity-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., 15-min walk without phone"
              maxLength={120}
              autoFocus
              className="w-full min-h-[46px] rounded-xl bg-[#0D1119] border border-[#263042] px-4 py-2.5 text-sm text-[#F3F5F8] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 transition"
            />
          </div>

          <div>
            <label
              htmlFor="activity-category-select"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              Category
            </label>
            <select
              id="activity-category-select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[46px] rounded-xl bg-[#0D1119] border border-[#263042] px-4 py-2.5 text-sm text-[#F3F5F8] focus:outline-none focus:border-amber-500 transition"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="activity-weight-slider"
                className="text-sm font-medium text-slate-200"
              >
                Selection Weight (1–10)
              </label>
              <span className="font-mono tabular-nums text-xs text-amber-400 font-semibold">
                Weight {weight} · {formatProbability(estimatedProbability)} odds
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setWeight((w) => clampWeight(w - 1))}
                disabled={weight <= MIN_WEIGHT}
                aria-label="Decrease weight"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0D1119] border border-[#263042] text-slate-200 hover:bg-[#1A2130] disabled:opacity-40 transition"
              >
                <Minus className="w-4 h-4" />
              </button>

              <input
                id="activity-weight-slider"
                type="range"
                min={MIN_WEIGHT}
                max={MAX_WEIGHT}
                step={1}
                value={weight}
                onChange={(e) => setWeight(clampWeight(Number(e.target.value)))}
                className="weight-slider flex-1 h-8"
              />

              <button
                type="button"
                onClick={() => setWeight((w) => clampWeight(w + 1))}
                disabled={weight >= MAX_WEIGHT}
                aria-label="Increase weight"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0D1119] border border-[#263042] text-slate-200 hover:bg-[#1A2130] disabled:opacity-40 transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Higher weight gives a larger wheel slice and higher spin probability.
            </p>
          </div>

          <div>
            <label
              htmlFor="activity-duration-input"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              Duration in minutes (optional)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {DURATION_PRESETS.map((mins) => {
                const active = durationInput === String(mins);
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationInput(active ? '' : String(mins))}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-mono tabular-nums font-medium border transition ${
                      active
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-[#0D1119] border-[#263042] text-slate-300 hover:border-[#3A4863]'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
              <input
                id="activity-duration-input"
                type="number"
                min={1}
                max={240}
                value={durationInput}
                onChange={(e) => setDurationInput(e.target.value)}
                placeholder="Custom"
                className="w-24 min-h-[40px] rounded-lg bg-[#0D1119] border border-[#263042] px-3 text-xs font-mono tabular-nums text-[#F3F5F8] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="activity-notes-input"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              Notes (optional)
            </label>
            <textarea
              id="activity-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={280}
              placeholder="Quick cue to make starting effortless"
              className="w-full rounded-xl bg-[#0D1119] border border-[#263042] px-4 py-2.5 text-sm text-[#F3F5F8] placeholder:text-slate-500 focus:outline-none focus:border-amber-500 transition resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1E2534] text-slate-200 text-sm font-medium hover:bg-[#262F42] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 active:scale-[0.98] transition"
            >
              {editingActivity ? 'Save Changes' : 'Save Activity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
