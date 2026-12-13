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
  gymOptionalFinishers: false, // Month 2+ optional finishers hidden by default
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
    subtitle: 'Full Body · Squats, Pull-Ups, Dips & Core',
    exercises: [
      {
        id: 'ex-goblet-squat',
        orderLabel: '1',
        name: 'Goblet Squat',
        progressionHint: '→ Barbell Squat or Leg Press later',
        sets: 3,
        repMin: 8,
        repMax: 12,
        restSeconds: 120,
        restLabel: '2 min',
        notes:
          'Hold a dumbbell at your chest; full depth, controlled descent (~2s down).',
        incrementKg: 2.5,
      },
      {
        id: 'ex-pullups',
        orderLabel: '2A',
        name: 'Pull-Ups (overhand grip)',
        sets: 3,
        repMin: 3,
        repMax: 8,
        isBodyweight: true,
        supersetGroup: '2',
        restSeconds: 75,
        restLabel: '60–90s → 2B',
        notes:
          'Calisthenics anchor. Log 0 for BW, negative values for assisted machine/band (e.g. -15 kg), or positive for added weight.',
        incrementKg: 2.5,
      },
      {
        id: 'ex-dips',
        orderLabel: '2B',
        name: 'Parallel Bar Dips',
        progressionHint: 'assisted machine if <6 reps',
        sets: 3,
        repMin: 6,
        repMax: 12,
        isBodyweight: true,
        supersetGroup: '2',
        restSeconds: 75,
        restLabel: '60–90s → 2A',
        notes:
          'Lean slightly forward, elbows back (not flared), go to ~90° elbow bend. Use negative weight if using the assisted machine.',
        incrementKg: 2.5,
      },
      {
        id: 'ex-cable-row',
        orderLabel: '3A',
        name: 'Seated Cable Row (or Inverted Rows)',
        sets: 3,
        repMin: 8,
        repMax: 12,
        supersetGroup: '3',
        restSeconds: 60,
        restLabel: '60s → 3B',
        notes:
          'Pull to lower chest/ribs, pause 1 sec squeezing shoulder blades together.',
        incrementKg: 2.5,
      },
      {
        id: 'ex-hanging-knee-raises',
        orderLabel: '3B',
        name: 'Hanging Knee Raises',
        progressionHint: 'on pull-up bar',
        sets: 2,
        repMin: 8,
        repMax: 15,
        isBodyweight: true,
        supersetGroup: '3',
        restSeconds: 60,
        restLabel: '60s → 3A',
        notes:
          "Curl your pelvis up (don't just swing your legs). Progress to straight legs later.",
        incrementKg: 2.5,
      },
      {
        id: 'ex-opt-lat-raises',
        orderLabel: '4',
        name: 'Dumbbell Lateral Raises',
        progressionHint: 'Month 2+ optional finisher',
        sets: 2,
        repMin: 12,
        repMax: 15,
        restSeconds: 60,
        restLabel: '60s',
        optional: true,
        notes:
          'After Month 2 (optional): add only once the core habit feels effortless and you have extra time/recovery for shoulder width.',
        incrementKg: 1,
      },
    ],
  },
  B: {
    id: 'B',
    name: 'Workout B',
    subtitle: 'Full Body · RDL, Push-Ups, Chin-Ups & Split Squat',
    exercises: [
      {
        id: 'ex-rdl',
        orderLabel: '1',
        name: 'Romanian Deadlift (RDL)',
        progressionHint: 'Dumbbells or Barbell',
        sets: 3,
        repMin: 8,
        repMax: 12,
        restSeconds: 120,
        restLabel: '2 min',
        notes:
          'Soft knees, push hips back until hamstrings stretch tightly, keep back flat, stand tall.',
        incrementKg: 5,
      },
      {
        id: 'ex-pushups',
        orderLabel: '2A',
        name: 'Push-Ups',
        progressionHint: 'flat → decline/feet-elevated → weighted',
        sets: 3,
        repMin: 8,
        repMax: 15,
        isBodyweight: true,
        supersetGroup: '2',
        restSeconds: 75,
        restLabel: '60–90s → 2B',
        notes:
          'Chest touches/nearly touches floor, body rigid like a plank. If flat push-ups hit 15 easily, elevate your feet on a bench.',
        incrementKg: 2.5,
      },
      {
        id: 'ex-chinups',
        orderLabel: '2B',
        name: 'Chin-Ups (underhand, shoulder-width)',
        sets: 3,
        repMin: 4,
        repMax: 10,
        isBodyweight: true,
        supersetGroup: '2',
        restSeconds: 75,
        restLabel: '60–90s → 2A',
        notes:
          'Hits lats + biceps hard. If too fatigued after set 1–2, finish remaining sets on Lat Pulldown (8–12 reps).',
        incrementKg: 2.5,
      },
      {
        id: 'ex-db-ohp',
        orderLabel: '3A',
        name: 'Dumbbell Overhead Press',
        progressionHint: 'seated or standing',
        sets: 3,
        repMin: 8,
        repMax: 12,
        supersetGroup: '3',
        restSeconds: 75,
        restLabel: '60–90s → 3B',
        notes: 'Press smoothly overhead without arching your lower back.',
        incrementKg: 2.5,
      },
      {
        id: 'ex-bss',
        orderLabel: '3B',
        name: 'Bulgarian Split Squat',
        progressionHint: 'bodyweight → dumbbells',
        sets: 2,
        repMin: 8,
        repMax: 12,
        perSide: true,
        isBodyweight: true,
        supersetGroup: '3',
        restSeconds: 75,
        restLabel: '60–90s → 3A',
        notes:
          'Back foot on a bench, drop straight down. Brutal for quads, glutes, and balance.',
        incrementKg: 2.5,
      },
      {
        id: 'ex-opt-facepulls-curls',
        orderLabel: '4',
        name: 'Face Pulls or Bicep Curls',
        progressionHint: 'Month 2+ optional finisher',
        sets: 2,
        repMin: 10,
        repMax: 15,
        restSeconds: 60,
        restLabel: '60s',
        optional: true,
        notes:
          'After Month 2 (optional): add only once the core habit feels effortless and you want extra rear delt or arm work.',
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
