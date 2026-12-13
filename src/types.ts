export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type EffortLevel = 'none' | 'floor' | 'target';

export type HabitGroup = 'morning' | 'night';

export type WorkoutId = 'A' | 'B';

export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  rolloverHour: number; // 0..12, default 5 (5:00 AM)
  theme: ThemeMode;
  weekStartsOn: number; // 0 = Sun, 1 = Mon, 6 = Sat
  germanCourseDays: number[]; // 0=Sun..6=Sat, default [0, 3]
  medicineEnabled: boolean;
  gymWeeklyGoal: number; // default 3
  weightUnit: 'kg' | 'lb';
  defaultRestSeconds: number;
}

export interface HabitItem {
  id: string;
  label: string;
  group: HabitGroup;
  priority?: boolean;
  active: boolean;
}

export interface DailyRecord {
  date: string; // logical YYYY-MM-DD
  prayers: Record<PrayerKey, boolean>;
  habits: Record<string, boolean>;
  germanEffort: EffortLevel;
  medicineEffort: EffortLevel;
}

export interface QuranCycle {
  id: string;
  label: string;
  nextRecitationDate: string; // YYYY-MM-DD
  splitNewInTwo: boolean;
  newMemorized: boolean;
  newPart1: boolean;
  newPart2: boolean;
  newReview1: boolean;
  newReview2: boolean;
  oldCount: number;
  oldDone: boolean[];
  startedAt: string; // YYYY-MM-DD
}

export interface QuranCycleArchive {
  id: string;
  label: string;
  completedDate: string;
  newDone: boolean;
  reviewsDone: number;
  oldDoneCount: number;
  oldTotal: number;
}

export interface QueueItem {
  id: string;
  title: string;
  done: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface GermanState {
  homework: string;
  homeworkDone: boolean;
  homeworkUpdatedDate?: string;
  queue: QueueItem[];
}

export interface MedicineState {
  queue: QueueItem[];
}

export interface GymExerciseTemplate {
  id: string;
  name: string;
  sets: number;
  repMin: number;
  repMax: number;
  supersetGroup?: string; // e.g. 'S1', 'S2'
  optional?: boolean;
  incrementKg: number;
}

export interface GymWorkoutTemplate {
  id: WorkoutId;
  name: string;
  subtitle: string;
  exercises: GymExerciseTemplate[];
}

export interface GymSetLog {
  weight: number;
  reps: number;
  done: boolean;
}

export interface GymSessionExerciseLog {
  exerciseId: string;
  name: string;
  sets: GymSetLog[];
}

export interface GymSession {
  id: string;
  date: string; // logical YYYY-MM-DD
  workoutId: WorkoutId;
  startedAt: number;
  completedAt: number;
  exercises: GymSessionExerciseLog[];
  notes?: string;
}

export interface GymActiveDraft {
  workoutId: WorkoutId;
  date: string;
  startedAt: number;
  exercises: GymSessionExerciseLog[];
  notes: string;
}

export interface MizanState {
  version: 1;
  createdDate: string; // first logical date app was initialized
  settings: AppSettings;
  habits: HabitItem[];
  daily: Record<string, DailyRecord>;
  quran: QuranCycle;
  quranHistory: QuranCycleArchive[];
  german: GermanState;
  medicine: MedicineState;
  gymTemplates: Record<WorkoutId, GymWorkoutTemplate>;
  gymNextWorkout: WorkoutId;
  gymSessions: GymSession[];
  gymDraft: GymActiveDraft | null;
}
