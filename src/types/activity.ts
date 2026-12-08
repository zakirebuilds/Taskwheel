export interface Category {
  id: string;
  name: string;
  color: string;
}

export interface Activity {
  id: string;
  title: string;
  categoryId: string;
  /** Integer weight from 1 to 10 determining selection probability */
  weight: number;
  durationMinutes?: number;
  notes?: string;
  completedCount: number;
  lastCompletedAt?: number;
  createdAt: number;
}

export interface AppSettings {
  selectedCategoryId: string; // 'all' or a specific Category.id
  soundEnabled: boolean;
  hideCompletedToday: boolean;
}

export interface PersistedState {
  version: number;
  categories: Category[];
  activities: Activity[];
  settings: AppSettings;
  completedTodayIds: string[];
  lastResetDate: string; // YYYY-MM-DD
  totalSpins: number;
  totalCompleted: number;
}

export interface WheelSlice {
  activity: Activity;
  category: Category | undefined;
  color: string;
  weight: number;
  probability: number; // 0..1
  startAngle: number; // degrees clockwise from 12 o'clock (0..360)
  endAngle: number; // degrees clockwise from 12 o'clock (0..360)
  sweepAngle: number;
  midAngle: number;
}
