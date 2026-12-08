import React from 'react';
import { Check, RotateCw, X } from 'lucide-react';
import type { WheelSlice } from '../types/activity';
import { formatProbability } from '../utils/roulette';

interface ResultModalProps {
  slice: WheelSlice | null;
  onComplete: (activityId: string) => void;
  onSpinAgain: () => void;
  onClose: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  slice,
  onComplete,
  onSpinAgain,
  onClose,
}) => {
  if (!slice) return null;

  const { activity, category, probability } = slice;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="selected-activity-title"
      data-testid="spin-result-dialog"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#141923] border-t sm:border border-[#263042] p-6 pb-8 sm:pb-6 shadow-2xl">
        {/* Mobile sheet drag bar */}
        <div className="w-10 h-1 rounded-full bg-[#2B3548] mx-auto mb-5 sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: slice.color }}
              aria-hidden="true"
            />
            <span>{category?.name ?? 'Activity'}</span>
            {activity.durationMinutes && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activity.durationMinutes} min</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Weight {activity.weight} ({formatProbability(probability)})
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close result"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-[#1E2534] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2
          id="selected-activity-title"
          className="mt-3 font-display text-2xl sm:text-3xl font-bold text-[#F3F5F8] leading-snug text-balance"
        >
          {activity.title}
        </h2>

        {activity.notes && (
          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
            {activity.notes}
          </p>
        )}

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
          <span>Completed {activity.completedCount}× total</span>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => onComplete(activity.id)}
            className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-emerald-400 active:scale-[0.98] transition"
          >
            <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>Mark Completed</span>
          </button>

          <button
            type="button"
            onClick={onSpinAgain}
            className="sm:flex-none min-h-[48px] px-5 py-3 rounded-xl bg-[#1E2534] border border-[#2C364A] text-[#F3F5F8] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#262F42] active:scale-[0.98] transition"
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
            <span>Spin Again</span>
          </button>
        </div>
      </div>
    </div>
  );
};
