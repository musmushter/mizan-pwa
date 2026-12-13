import type {
  DailyRecord,
  GermanState,
  GymActiveDraft,
  GymExerciseTemplate,
  GymSession,
  GymWorkoutTemplate,
  MizanState,
  QuranCycle,
  QueueItem,
} from '../types';
import {
  createDefaultState,
  createEmptyDailyRecord,
  DEFAULT_GYM_TEMPLATES,
  PRAYER_KEYS,
} from './defaults';

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function formatYMD(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(ymd: string, delta: number): string {
  const d = parseLocalDate(ymd);
  d.setDate(d.getDate() + delta);
  return formatYMD(d);
}

export function diffDays(fromYmd: string, toYmd: string): number {
  const a = parseLocalDate(fromYmd);
  const b = parseLocalDate(toYmd);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function getDayOfWeek(ymd: string): number {
  return parseLocalDate(ymd).getDay(); // 0=Sun..6=Sat
}

/**
 * Returns the logical date (YYYY-MM-DD) accounting for the configured day rollover hour.
 * Example: with rolloverHour = 5, 03:30 AM on Dec 14 still belongs to Dec 13.
 * At 05:00 AM on Dec 14, the logical day rolls over to Dec 14.
 */
export function getLogicalDate(now: Date, rolloverHour: number): string {
  const clamped = Math.max(0, Math.min(12, Math.floor(rolloverHour)));
  const shifted = new Date(now.getTime());
  if (shifted.getHours() < clamped) {
    shifted.setDate(shifted.getDate() - 1);
  }
  return formatYMD(shifted);
}

export function isBeforeRollover(now: Date, rolloverHour: number): boolean {
  const clamped = Math.max(0, Math.min(12, Math.floor(rolloverHour)));
  return clamped > 0 && now.getHours() < clamped;
}

export function formatReadableDate(ymd: string): string {
  const d = parseLocalDate(ymd);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Finds the next occurrence of targetDow (0=Sun..6=Sat) from fromYmd.
 * If allowSameDay is false and fromYmd is already targetDow, returns +7 days.
 */
export function getNextWeekdayDate(
  fromYmd: string,
  targetDow: number,
  allowSameDay = false,
): string {
  const curDow = getDayOfWeek(fromYmd);
  let delta = (targetDow - curDow + 7) % 7;
  if (delta === 0 && !allowSameDay) {
    delta = 7;
  }
  return addDays(fromYmd, delta);
}

export function getWeekRange(
  logicalYmd: string,
  weekStartsOn: number,
): { start: string; end: string } {
  const dow = getDayOfWeek(logicalYmd);
  const diffFromStart = (dow - weekStartsOn + 7) % 7;
  const start = addDays(logicalYmd, -diffFromStart);
  const end = addDays(start, 6);
  return { start, end };
}

export function getOrCreateDaily(state: MizanState, date: string): DailyRecord {
  return state.daily[date] ?? createEmptyDailyRecord(date);
}

export interface QuranCycleStatus {
  daysLeft: number;
  daysLabel: string;
  isNewMemorized: boolean;
  reviewsDone: number;
  oldDoneCount: number;
  oldTotal: number;
  completedBlocks: number;
  totalBlocks: number;
  progressPct: number;
  gentleCue: string | null;
}

export function getQuranStatus(
  cycle: QuranCycle,
  todayYmd: string,
): QuranCycleStatus {
  const daysLeft = diffDays(todayYmd, cycle.nextRecitationDate);
  let daysLabel: string;
  if (daysLeft === 0) daysLabel = 'Today';
  else if (daysLeft === 1) daysLabel = 'Tomorrow';
  else if (daysLeft > 1) daysLabel = `D-${daysLeft}`;
  else daysLabel = `${Math.abs(daysLeft)}d past`;

  const isNewMemorized = cycle.splitNewInTwo
    ? cycle.newPart1 && cycle.newPart2
    : cycle.newMemorized;

  const newBlocksTotal = cycle.splitNewInTwo ? 2 : 1;
  const newBlocksDone = cycle.splitNewInTwo
    ? (cycle.newPart1 ? 1 : 0) + (cycle.newPart2 ? 1 : 0)
    : cycle.newMemorized
      ? 1
      : 0;

  const reviewsDone = (cycle.newReview1 ? 1 : 0) + (cycle.newReview2 ? 1 : 0);
  const oldTotal = Math.max(0, cycle.oldCount);
  const oldDoneCount = cycle.oldDone.slice(0, oldTotal).filter(Boolean).length;
  const oldRemaining = oldTotal - oldDoneCount;

  const totalBlocks = newBlocksTotal + 2 + oldTotal;
  const completedBlocks = newBlocksDone + reviewsDone + oldDoneCount;
  const progressPct =
    totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;

  let gentleCue: string | null = null;
  if (completedBlocks === totalBlocks) {
    gentleCue = null;
  } else if (daysLeft < 0) {
    gentleCue = 'Recitation date passed — mark done or shift date';
  } else if (daysLeft === 0) {
    if (!isNewMemorized || oldRemaining > 0) {
      gentleCue = 'Recitation day — light review of whatever is left';
    }
  } else if (daysLeft <= 2 && !isNewMemorized) {
    gentleCue = `${daysLeft === 1 ? '1 day' : `${daysLeft} days`} left — good time to memorize the new rub’`;
  } else if (daysLeft <= 1 && oldRemaining >= 2) {
    gentleCue = `Recitation tomorrow — ${oldRemaining} old rub’ left`;
  } else if (daysLeft <= 2 && oldRemaining >= 3) {
    gentleCue = `${daysLeft} days left — ${oldRemaining} old rub’ remaining`;
  }

  return {
    daysLeft,
    daysLabel,
    isNewMemorized,
    reviewsDone,
    oldDoneCount,
    oldTotal,
    completedBlocks,
    totalBlocks,
    progressPct,
    gentleCue,
  };
}

export type GermanTodayMode = 'course' | 'homework' | 'queue' | 'light';

export interface GermanTodayContext {
  mode: GermanTodayMode;
  badge: string;
  headline: string;
  subtext: string;
  activeQueueItem: QueueItem | null;
  hasOpenHomework: boolean;
  isCourseDay: boolean;
}

export function getGermanContext(
  todayYmd: string,
  courseDays: number[],
  german: GermanState,
): GermanTodayContext {
  const dow = getDayOfWeek(todayYmd);
  const isCourseDay = courseDays.includes(dow);
  const prevDow = (dow + 6) % 7;
  const isPostCourseDay = courseDays.includes(prevDow);
  const hasOpenHomework = german.homework.trim().length > 0 && !german.homeworkDone;
  const activeQueueItem = german.queue.find((q) => !q.done) ?? null;

  if (isCourseDay) {
    return {
      mode: 'course',
      badge: 'Course Day',
      headline: 'Class + capture homework',
      subtext: 'Jot any assigned homework below while it is fresh',
      activeQueueItem,
      hasOpenHomework,
      isCourseDay: true,
    };
  }

  if (isPostCourseDay && hasOpenHomework) {
    return {
      mode: 'homework',
      badge: 'Homework',
      headline: german.homework.trim(),
      subtext: 'From yesterday’s class · tap Floor (10m) if energy is low',
      activeQueueItem,
      hasOpenHomework: true,
      isCourseDay: false,
    };
  }

  if (activeQueueItem) {
    return {
      mode: 'queue',
      badge: hasOpenHomework ? 'HW + Queue #1' : 'Catch-up #1',
      headline: activeQueueItem.title,
      subtext: 'Only #1 from your queue — ignore the rest today',
      activeQueueItem,
      hasOpenHomework,
      isCourseDay: false,
    };
  }

  if (hasOpenHomework) {
    return {
      mode: 'homework',
      badge: 'Homework',
      headline: german.homework.trim(),
      subtext: 'Finish what you can · 10m Floor still counts',
      activeQueueItem: null,
      hasOpenHomework: true,
      isCourseDay: false,
    };
  }

  return {
    mode: 'light',
    badge: 'Self-Study',
    headline: '10–25m review or immersion',
    subtext: 'Add 2–3 concrete catch-up items in Queues to remove guesswork',
    activeQueueItem: null,
    hasOpenHomework: false,
    isCourseDay: false,
  };
}

export function formatWeightDisplay(
  weight: number,
  unit: string,
  isBodyweight?: boolean,
): string {
  if (isBodyweight) {
    if (weight === 0) return 'BW';
    if (weight < 0) return `${weight}${unit}`;
    return `BW+${weight}${unit}`;
  }
  return `${weight}${unit}`;
}

export function formatProgressionBadge(
  template: GymExerciseTemplate,
  lastWeight: number,
  unit: string,
): string {
  if (template.isBodyweight) {
    if (lastWeight < 0) {
      const reduction = Math.min(Math.abs(lastWeight), template.incrementKg);
      return lastWeight + reduction >= 0
        ? 'Try unassisted BW'
        : `-${reduction}${unit} assist`;
    }
    if (lastWeight === 0) {
      return `+${template.incrementKg}${unit} / harder`;
    }
    return `+${template.incrementKg}${unit} ready`;
  }
  return `+${template.incrementKg}${unit} ready`;
}

export interface ExerciseHistorySummary {
  lastDate: string;
  lastSets: { weight: number; reps: number }[];
  lastWeight: number;
  shouldProgress: boolean;
  suggestedWeight: number;
}

export function getLastExercisePerformance(
  template: GymExerciseTemplate,
  sessions: GymSession[],
): ExerciseHistorySummary | null {
  const ordered = [...sessions].sort((a, b) => b.completedAt - a.completedAt);
  for (const session of ordered) {
    const match = session.exercises.find((e) => e.exerciseId === template.id);
    if (!match) continue;
    const completedSets = match.sets.filter((s) => s.done && s.reps > 0);
    if (completedSets.length === 0) continue;

    const lastWeight = completedSets[0].weight;

    // Double progression:
    // - Weighted exercises: all target sets done at >= repMax with positive weight
    // - Bodyweight/assisted exercises: all target sets done at >= repMax at ANY weight (<=0 or >0)
    const loadValid = template.isBodyweight ? true : lastWeight > 0;
    const allHitTop =
      loadValid &&
      completedSets.length >= template.sets &&
      completedSets.every((s) => s.reps >= template.repMax);

    let suggestedWeight = lastWeight;
    if (allHitTop) {
      if (template.isBodyweight && lastWeight < 0) {
        // Reduce assistance toward 0 (BW), snapping to 0 without overshooting straight into +weight
        suggestedWeight = Math.min(0, roundWeight(lastWeight + template.incrementKg));
      } else {
        suggestedWeight = roundWeight(lastWeight + template.incrementKg);
      }
    }

    return {
      lastDate: session.date,
      lastSets: completedSets.map((s) => ({ weight: s.weight, reps: s.reps })),
      lastWeight,
      shouldProgress: allHitTop,
      suggestedWeight,
    };
  }
  return null;
}

export function roundWeight(w: number): number {
  return Math.round(w * 4) / 4;
}

export function getVisibleTemplateExercises(
  template: GymWorkoutTemplate,
  includeOptionalFinishers: boolean,
): GymExerciseTemplate[] {
  return template.exercises.filter((ex) => includeOptionalFinishers || !ex.optional);
}

export function buildWorkoutDraft(
  template: GymWorkoutTemplate,
  sessions: GymSession[],
  todayYmd: string,
  applyProgression = false,
  includeOptionalFinishers = false,
): GymActiveDraft {
  const activeExercises = getVisibleTemplateExercises(template, includeOptionalFinishers);
  return {
    workoutId: template.id,
    date: todayYmd,
    startedAt: Date.now(),
    notes: '',
    exercises: activeExercises.map((ex) => {
      const prev = getLastExercisePerformance(ex, sessions);
      const sets = Array.from({ length: ex.sets }, (_, idx) => {
        const prevSet = prev?.lastSets[idx] ?? prev?.lastSets[0];
        if (!prevSet) {
          return { weight: 0, reps: ex.repMin, done: false };
        }
        if (applyProgression && prev?.shouldProgress) {
          return {
            weight: prev.suggestedWeight,
            reps: ex.repMin,
            done: false,
          };
        }
        return {
          weight: prevSet.weight,
          reps: prevSet.reps,
          done: false,
        };
      });
      return {
        exerciseId: ex.id,
        name: ex.name,
        sets,
      };
    }),
  };
}

export function getWeeklyGymSummary(
  sessions: GymSession[],
  todayYmd: string,
  weekStartsOn: number,
  weeklyGoal: number,
): { count: number; goal: number; doneToday: boolean; weekStart: string; weekEnd: string } {
  const { start, end } = getWeekRange(todayYmd, weekStartsOn);
  const inWeek = sessions.filter((s) => s.date >= start && s.date <= end);
  const doneToday = inWeek.some((s) => s.date === todayYmd);
  return {
    count: inWeek.length,
    goal: weeklyGoal,
    doneToday,
    weekStart: start,
    weekEnd: end,
  };
}

export interface ConsistencyReport {
  windowDays: number;
  activeDaysCounted: number;
  overallPct: number;
  prayersPct: number;
  habitsPct: number;
  germanPct: number;
  gymPct: number;
}

/**
 * Rolling consistency percentage (anti-streak-guilt metric).
 * Denominator starts from `state.createdDate` (capped at windowDays) so Day 1
 * reflects today rather than 6 empty days before the user even started.
 */
export function computeConsistency(
  state: MizanState,
  todayYmd: string,
  windowDays: number,
): ConsistencyReport {
  const daysSinceStart = Math.max(1, diffDays(state.createdDate, todayYmd) + 1);
  const activeDaysCounted = Math.min(windowDays, daysSinceStart);
  const activeHabits = state.habits.filter((h) => h.active);

  let prayersDone = 0;
  const prayersTotal = activeDaysCounted * PRAYER_KEYS.length;

  let habitsDone = 0;
  const habitsTotal = activeDaysCounted * activeHabits.length;

  let germanDoneDays = 0;

  for (let i = 0; i < activeDaysCounted; i++) {
    const d = addDays(todayYmd, -i);
    const rec = state.daily[d];
    if (!rec) continue;
    prayersDone += PRAYER_KEYS.filter((k) => rec.prayers[k]).length;
    habitsDone += activeHabits.filter((h) => rec.habits[h.id]).length;
    if (rec.germanEffort === 'floor' || rec.germanEffort === 'target') {
      germanDoneDays += 1;
    }
  }

  const startWindow = addDays(todayYmd, -(activeDaysCounted - 1));
  const gymSessionsInWindow = state.gymSessions.filter(
    (s) => s.date >= startWindow && s.date <= todayYmd,
  ).length;
  const expectedGymSessions = Math.max(
    1,
    Math.round((state.settings.gymWeeklyGoal * activeDaysCounted) / 7),
  );

  const prayersPct = prayersTotal > 0 ? Math.round((prayersDone / prayersTotal) * 100) : 0;
  const habitsPct = habitsTotal > 0 ? Math.round((habitsDone / habitsTotal) * 100) : 100;
  const germanPct = Math.round((germanDoneDays / activeDaysCounted) * 100);
  const gymPct = Math.min(
    100,
    Math.round((gymSessionsInWindow / expectedGymSessions) * 100),
  );

  // Weighted calm blend: prayers (35%), habits (25%), german (25%), gym (15%)
  const overallPct = Math.round(
    prayersPct * 0.35 + habitsPct * 0.25 + germanPct * 0.25 + gymPct * 0.15,
  );

  return {
    windowDays,
    activeDaysCounted,
    overallPct,
    prayersPct,
    habitsPct,
    germanPct,
    gymPct,
  };
}

function isLegacyV1GymTemplates(
  templates: MizanState['gymTemplates'] | undefined,
): boolean {
  if (!templates?.A?.exercises || !templates?.B?.exercises) return false;
  const aIds = templates.A.exercises.map((e) => e.id);
  const bIds = templates.B.exercises.map((e) => e.id);
  const legacyA = ['ex-bench', 'ex-row', 'ex-squat', 'ex-ohp', 'ex-lat-raise'];
  const legacyB = ['ex-incline', 'ex-pulldown', 'ex-rdl', 'ex-leg-curl', 'ex-triceps'];
  return (
    aIds.length === legacyA.length &&
    bIds.length === legacyB.length &&
    aIds.every((id, i) => id === legacyA[i]) &&
    bIds.every((id, i) => id === legacyB[i])
  );
}

export function normalizeState(raw: unknown, now: Date = new Date()): MizanState {
  const base = createDefaultState(now);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<MizanState>;

  const settings = {
    ...base.settings,
    ...(obj.settings ?? {}),
  };
  const oldCount = Math.max(1, Math.min(12, obj.quran?.oldCount ?? base.quran.oldCount));
  const rawOldDone = Array.isArray(obj.quran?.oldDone) ? obj.quran.oldDone : [];
  const oldDone = Array.from({ length: oldCount }, (_, i) => Boolean(rawOldDone[i]));

  const gymSessions = Array.isArray(obj.gymSessions) ? obj.gymSessions : [];
  const shouldUpgradeGymTemplates =
    isLegacyV1GymTemplates(obj.gymTemplates) && gymSessions.length === 0;

  const gymTemplates =
    !shouldUpgradeGymTemplates && obj.gymTemplates && obj.gymTemplates.A && obj.gymTemplates.B
      ? obj.gymTemplates
      : {
          A: {
            ...DEFAULT_GYM_TEMPLATES.A,
            exercises: DEFAULT_GYM_TEMPLATES.A.exercises.map((e) => ({ ...e })),
          },
          B: {
            ...DEFAULT_GYM_TEMPLATES.B,
            exercises: DEFAULT_GYM_TEMPLATES.B.exercises.map((e) => ({ ...e })),
          },
        };

  return {
    version: 1,
    createdDate: typeof obj.createdDate === 'string' ? obj.createdDate : base.createdDate,
    settings,
    habits: Array.isArray(obj.habits) && obj.habits.length > 0 ? obj.habits : base.habits,
    daily: obj.daily && typeof obj.daily === 'object' ? obj.daily : {},
    quran: {
      ...base.quran,
      ...(obj.quran ?? {}),
      oldCount,
      oldDone,
    },
    quranHistory: Array.isArray(obj.quranHistory) ? obj.quranHistory : [],
    german: {
      homework: obj.german?.homework ?? '',
      homeworkDone: Boolean(obj.german?.homeworkDone),
      homeworkUpdatedDate: obj.german?.homeworkUpdatedDate,
      queue: Array.isArray(obj.german?.queue) ? obj.german.queue : [],
    },
    medicine: {
      queue: Array.isArray(obj.medicine?.queue) ? obj.medicine.queue : [],
    },
    gymTemplates,
    gymNextWorkout: obj.gymNextWorkout === 'B' ? 'B' : 'A',
    gymSessions,
    gymDraft: shouldUpgradeGymTemplates ? null : (obj.gymDraft ?? null),
  };
}
