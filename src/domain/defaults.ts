import type {
  AppSettings,
  DailyRecord,
  GymWorkoutTemplate,
  HabitItem,
  MizanState,
  PrayerKey,
  QuranCycle,
  WorkoutId,
} from '../types';
import { getLogicalDate, getNextWeekdayDate } from './logic';

export const PRAYER_KEYS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const PRAYER_LABELS: Record<PrayerKey, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  rolloverHour: 5,
  theme: 'dark',
  weekStartsOn: 0, // Sunday
  germanCourseDays: [0, 3], // Sunday & Wednesday
  medicineEnabled: false,
  gymWeeklyGoal: 3,
  weightUnit: 'kg',
  defaultRestSeconds: 90,
};

export const DEFAULT_HABITS: HabitItem[] = [
  { id: 'hab-meds', label: 'Meds', group: 'morning', priority: true, active: true },
  { id: 'hab-teeth-am', label: 'Brush Teeth', group: 'morning', active: true },
  { id: 'hab-skin-am', label: 'AM Skincare', group: 'morning', active: true },
  { id: 'hab-teeth-pm', label: 'Brush Teeth', group: 'night', active: true },
  { id: 'hab-skin-pm', label: 'PM Skincare', group: 'night', active: true },
];

export const DEFAULT_GYM_TEMPLATES: Record<WorkoutId, GymWorkoutTemplate> = {
  A: {
    id: 'A',
    name: 'Workout A',
    subtitle: 'Full Body · Antagonist Supersets (~35 min)',
    exercises: [
      {
        id: 'ex-bench',
        name: 'Bench Press (BB or DB)',
        sets: 2,
        repMin: 6,
        repMax: 8,
        supersetGroup: 'S1',
        incrementKg: 2.5,
      },
      {
        id: 'ex-row',
        name: 'Seated / Chest-Supported Row',
        sets: 2,
        repMin: 8,
        repMax: 10,
        supersetGroup: 'S1',
        incrementKg: 2.5,
      },
      {
        id: 'ex-squat',
        name: 'Squat or Leg Press',
        sets: 2,
        repMin: 6,
        repMax: 8,
        supersetGroup: 'S2',
        incrementKg: 5,
      },
      {
        id: 'ex-ohp',
        name: 'Overhead Press (DB or Machine)',
        sets: 2,
        repMin: 8,
        repMax: 10,
        supersetGroup: 'S2',
        incrementKg: 2.5,
      },
      {
        id: 'ex-lat-raise',
        name: 'Lateral Raises',
        sets: 2,
        repMin: 10,
        repMax: 12,
        optional: true,
        incrementKg: 1,
      },
    ],
  },
  B: {
    id: 'B',
    name: 'Workout B',
    subtitle: 'Full Body · Antagonist Supersets (~35 min)',
    exercises: [
      {
        id: 'ex-incline',
        name: 'Incline Dumbbell Press',
        sets: 2,
        repMin: 8,
        repMax: 10,
        supersetGroup: 'S1',
        incrementKg: 2.5,
      },
      {
        id: 'ex-pulldown',
        name: 'Lat Pulldown or Pull-ups',
        sets: 2,
        repMin: 8,
        repMax: 10,
        supersetGroup: 'S1',
        incrementKg: 2.5,
      },
      {
        id: 'ex-rdl',
        name: 'Romanian Deadlift',
        sets: 2,
        repMin: 8,
        repMax: 10,
        supersetGroup: 'S2',
        incrementKg: 5,
      },
      {
        id: 'ex-leg-curl',
        name: 'Leg Curl (Seated or Lying)',
        sets: 2,
        repMin: 10,
        repMax: 12,
        supersetGroup: 'S2',
        incrementKg: 2.5,
      },
      {
        id: 'ex-triceps',
        name: 'Tricep Pushdowns',
        sets: 2,
        repMin: 10,
        repMax: 12,
        optional: true,
        incrementKg: 2.5,
      },
    ],
  },
};

export function createEmptyDailyRecord(date: string): DailyRecord {
  return {
    date,
    prayers: {
      fajr: false,
      dhuhr: false,
      asr: false,
      maghrib: false,
      isha: false,
    },
    habits: {},
    germanEffort: 'none',
    medicineEffort: 'none',
  };
}

export function createInitialQuranCycle(todayYmd: string, oldCount = 4): QuranCycle {
  // Default next recitation date: next Monday (1 = Monday)
  const nextMonday = getNextWeekdayDate(todayYmd, 1, false);
  return {
    id: `qc-${Date.now()}`,
    label: '',
    nextRecitationDate: nextMonday,
    splitNewInTwo: false,
    newMemorized: false,
    newPart1: false,
    newPart2: false,
    newReview1: false,
    newReview2: false,
    oldCount,
    oldDone: Array.from({ length: oldCount }, () => false),
    startedAt: todayYmd,
  };
}

export function createDefaultState(now: Date = new Date()): MizanState {
  const todayYmd = getLogicalDate(now, DEFAULT_SETTINGS.rolloverHour);
  return {
    version: 1,
    createdDate: todayYmd,
    settings: { ...DEFAULT_SETTINGS },
    habits: DEFAULT_HABITS.map((h) => ({ ...h })),
    daily: {},
    quran: createInitialQuranCycle(todayYmd, 4),
    quranHistory: [],
    german: {
      homework: '',
      homeworkDone: false,
      queue: [],
    },
    medicine: {
      queue: [],
    },
    gymTemplates: {
      A: {
        ...DEFAULT_GYM_TEMPLATES.A,
        exercises: DEFAULT_GYM_TEMPLATES.A.exercises.map((e) => ({ ...e })),
      },
      B: {
        ...DEFAULT_GYM_TEMPLATES.B,
        exercises: DEFAULT_GYM_TEMPLATES.B.exercises.map((e) => ({ ...e })),
      },
    },
    gymNextWorkout: 'A',
    gymSessions: [],
    gymDraft: null,
  };
}
