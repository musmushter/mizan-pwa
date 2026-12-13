import { describe, expect, it } from 'vitest';
import {
  buildWorkoutDraft,
  computeConsistency,
  formatProgressionBadge,
  formatWeightDisplay,
  getGermanContext,
  getLastExercisePerformance,
  getLogicalDate,
  getQuranStatus,
  getVisibleTemplateExercises,
  getWeeklyGymSummary,
  isBeforeRollover,
  normalizeState,
} from './logic';
import { createDefaultState, createEmptyDailyRecord } from './defaults';
import { exportStateJson, parseImportedState } from '../storage/db';
import type { GymSession } from '../types';

describe('5 AM day rollover & logical dates', () => {
  it('treats 04:59 AM as previous logical day and 05:00 AM as current day', () => {
    const before = new Date(2026, 11, 14, 4, 59, 0); // Dec 14, 04:59
    const at = new Date(2026, 11, 14, 5, 0, 0); // Dec 14, 05:00

    expect(getLogicalDate(before, 5)).toBe('2026-12-13');
    expect(isBeforeRollover(before, 5)).toBe(true);

    expect(getLogicalDate(at, 5)).toBe('2026-12-14');
    expect(isBeforeRollover(at, 5)).toBe(false);
  });

  it('handles year boundary rollover cleanly', () => {
    const jan1Early = new Date(2027, 0, 1, 2, 30, 0); // Jan 1, 02:30
    expect(getLogicalDate(jan1Early, 5)).toBe('2026-12-31');
  });

  it('supports midnight rollover (0) without shifting', () => {
    const justAfterMidnight = new Date(2026, 11, 14, 0, 15, 0);
    expect(getLogicalDate(justAfterMidnight, 0)).toBe('2026-12-14');
    expect(isBeforeRollover(justAfterMidnight, 0)).toBe(false);
  });
});

describe('Quran flexible cycle status', () => {
  it('handles single-block memorization + 2 reviews + 4 old rub pills', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    state.quran.nextRecitationDate = '2026-12-17'; // 4 days away

    const status = getQuranStatus(state.quran, '2026-12-13');
    expect(status.daysLeft).toBe(4);
    expect(status.daysLabel).toBe('D-4');
    expect(status.totalBlocks).toBe(7); // 1 new + 2 rev + 4 old
    expect(status.completedBlocks).toBe(0);
    expect(status.gentleCue).toBeNull();
  });

  it('switches to 2-part memorization cleanly when splitNewInTwo is enabled', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    state.quran.nextRecitationDate = '2026-12-15'; // 2 days away
    state.quran.splitNewInTwo = true;
    state.quran.newPart1 = true;
    state.quran.newPart2 = false;

    const status = getQuranStatus(state.quran, '2026-12-13');
    expect(status.totalBlocks).toBe(8); // 2 new parts + 2 rev + 4 old
    expect(status.completedBlocks).toBe(1);
    expect(status.isNewMemorized).toBe(false);
    expect(status.gentleCue).toContain('2 days left');
  });

  it('handles postponed short cycles and clears gentle cue when completed', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    state.quran.nextRecitationDate = '2026-12-14'; // tomorrow
    state.quran.newMemorized = true;
    state.quran.newReview1 = true;
    state.quran.newReview2 = true;
    state.quran.oldDone = [true, true, true, true];

    const status = getQuranStatus(state.quran, '2026-12-13');
    expect(status.daysLabel).toBe('Tomorrow');
    expect(status.progressPct).toBe(100);
    expect(status.gentleCue).toBeNull();
  });
});

describe('German contextual schedule', () => {
  const courseDays = [0, 3]; // Sun, Wed

  it('recognizes Sun/Wed as Course Day', () => {
    const ctx = getGermanContext('2026-12-13', courseDays, {
      homework: '',
      homeworkDone: false,
      queue: [],
    });
    expect(ctx.mode).toBe('course');
    expect(ctx.isCourseDay).toBe(true);
  });

  it('surfaces open homework on Mon/Thu right after class', () => {
    const ctx = getGermanContext('2026-12-14', courseDays, {
      homework: 'Workbook p. 42-43',
      homeworkDone: false,
      queue: [{ id: 'q1', title: 'Akkusativ review', done: false, createdAt: '2026-12-13' }],
    });
    expect(ctx.mode).toBe('homework');
    expect(ctx.headline).toBe('Workbook p. 42-43');
  });

  it('surfaces ONLY queue item #1 on non-course days when HW is done or empty', () => {
    const ctx = getGermanContext('2026-12-15', courseDays, {
      homework: 'Workbook p. 42-43',
      homeworkDone: true,
      queue: [
        { id: 'q0', title: 'Already finished', done: true, createdAt: '2026-12-10' },
        { id: 'q1', title: 'Dativ verbs', done: false, createdAt: '2026-12-11' },
        { id: 'q2', title: 'Modal verbs', done: false, createdAt: '2026-12-12' },
      ],
    });
    expect(ctx.mode).toBe('queue');
    expect(ctx.headline).toBe('Dativ verbs');
    expect(ctx.activeQueueItem?.id).toBe('q1');
  });
});

describe('Gym routine, bodyweight/assisted progression & Month 2 finishers', () => {
  it('hides optional Month 2 finishers by default and includes them when enabled', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    expect(state.settings.gymOptionalFinishers).toBe(false);

    const coreA = getVisibleTemplateExercises(state.gymTemplates.A, false);
    const fullA = getVisibleTemplateExercises(state.gymTemplates.A, true);
    expect(coreA.map((e) => e.orderLabel)).toEqual(['1', '2A', '2B', '3A', '3B']);
    expect(fullA.map((e) => e.orderLabel)).toEqual(['1', '2A', '2B', '3A', '3B', '4']);
    expect(fullA[5].name).toBe('Dumbbell Lateral Raises');

    const coreB = getVisibleTemplateExercises(state.gymTemplates.B, false);
    const fullB = getVisibleTemplateExercises(state.gymTemplates.B, true);
    expect(coreB.map((e) => e.orderLabel)).toEqual(['1', '2A', '2B', '3A', '3B']);
    expect(coreB[4].perSide).toBe(true); // Bulgarian Split Squat / leg
    expect(fullB[5].name).toBe('Face Pulls or Bicep Curls');

    const draftCore = buildWorkoutDraft(state.gymTemplates.A, [], '2026-12-13', false, false);
    const draftFull = buildWorkoutDraft(state.gymTemplates.A, [], '2026-12-13', false, true);
    expect(draftCore.exercises.length).toBe(5);
    expect(draftFull.exercises.length).toBe(6);
  });

  it('triggers weighted double progression only when all target sets hit repMax', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    const gobletSquat = state.gymTemplates.A.exercises[0]; // 3 sets, 8-12 reps, +2.5kg

    const partialSession: GymSession = {
      id: 's1',
      date: '2026-12-10',
      workoutId: 'A',
      startedAt: 1000,
      completedAt: 2000,
      exercises: [
        {
          exerciseId: gobletSquat.id,
          name: gobletSquat.name,
          sets: [
            { weight: 20, reps: 12, done: true },
            { weight: 20, reps: 12, done: true },
            { weight: 20, reps: 10, done: true },
          ],
        },
      ],
    };

    const perfPartial = getLastExercisePerformance(gobletSquat, [partialSession]);
    expect(perfPartial?.shouldProgress).toBe(false);
    expect(perfPartial?.suggestedWeight).toBe(20);

    const maxedSession: GymSession = {
      ...partialSession,
      id: 's2',
      date: '2026-12-13',
      completedAt: 3000,
      exercises: [
        {
          exerciseId: gobletSquat.id,
          name: gobletSquat.name,
          sets: [
            { weight: 20, reps: 12, done: true },
            { weight: 20, reps: 12, done: true },
            { weight: 20, reps: 12, done: true },
          ],
        },
      ],
    };

    const perfMaxed = getLastExercisePerformance(gobletSquat, [partialSession, maxedSession]);
    expect(perfMaxed?.shouldProgress).toBe(true);
    expect(perfMaxed?.suggestedWeight).toBe(22.5);

    const draft = buildWorkoutDraft(state.gymTemplates.A, [maxedSession], '2026-12-15', true, false);
    expect(draft.exercises[0].sets[0].weight).toBe(22.5);
    expect(draft.exercises[0].sets[0].reps).toBe(8); // resets to repMin on weight bump
  });

  it('supports bodyweight (0), assisted (<0), and weighted (>0) double progression', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    const dips = state.gymTemplates.A.exercises[2]; // Parallel Bar Dips, 3x6-12, isBodyweight

    // Assisted dips at -15kg hitting 12, 12, 12 -> reduce assistance to -12.5kg
    const assistedSession: GymSession = {
      id: 's-ass',
      date: '2026-12-13',
      workoutId: 'A',
      startedAt: 1000,
      completedAt: 2000,
      exercises: [
        {
          exerciseId: dips.id,
          name: dips.name,
          sets: [
            { weight: -15, reps: 12, done: true },
            { weight: -15, reps: 12, done: true },
            { weight: -15, reps: 12, done: true },
          ],
        },
      ],
    };
    const perfAss = getLastExercisePerformance(dips, [assistedSession]);
    expect(perfAss?.shouldProgress).toBe(true);
    expect(perfAss?.suggestedWeight).toBe(-12.5);
    expect(formatProgressionBadge(dips, -15, 'kg')).toBe('-2.5kg assist');
    expect(formatWeightDisplay(0, 'kg', true)).toBe('BW');
    expect(formatWeightDisplay(-15, 'kg', true)).toBe('-15kg');
    expect(formatWeightDisplay(5, 'kg', true)).toBe('BW+5kg');

    // Bodyweight (0) pull-ups hitting 8, 8, 8 -> suggest +2.5kg
    const pullups = state.gymTemplates.A.exercises[1]; // 3x3-8, isBodyweight
    const bwSession: GymSession = {
      id: 's-bw',
      date: '2026-12-14',
      workoutId: 'A',
      startedAt: 2000,
      completedAt: 3000,
      exercises: [
        {
          exerciseId: pullups.id,
          name: pullups.name,
          sets: [
            { weight: 0, reps: 8, done: true },
            { weight: 0, reps: 8, done: true },
            { weight: 0, reps: 8, done: true },
          ],
        },
      ],
    };
    const perfBw = getLastExercisePerformance(pullups, [bwSession]);
    expect(perfBw?.shouldProgress).toBe(true);
    expect(perfBw?.suggestedWeight).toBe(2.5);
    expect(formatProgressionBadge(pullups, 0, 'kg')).toBe('+2.5kg / harder');
  });

  it('auto-upgrades unmodified legacy v1 gym templates in normalizeState', () => {
    const legacyState = {
      version: 1,
      settings: { rolloverHour: 5 },
      gymSessions: [],
      gymTemplates: {
        A: {
          id: 'A',
          name: 'Workout A',
          subtitle: 'Old',
          exercises: [
            { id: 'ex-bench', name: 'Bench', sets: 2, repMin: 6, repMax: 8, incrementKg: 2.5 },
            { id: 'ex-row', name: 'Row', sets: 2, repMin: 8, repMax: 10, incrementKg: 2.5 },
            { id: 'ex-squat', name: 'Squat', sets: 2, repMin: 6, repMax: 8, incrementKg: 5 },
            { id: 'ex-ohp', name: 'OHP', sets: 2, repMin: 8, repMax: 10, incrementKg: 2.5 },
            { id: 'ex-lat-raise', name: 'Lat', sets: 2, repMin: 10, repMax: 12, incrementKg: 1 },
          ],
        },
        B: {
          id: 'B',
          name: 'Workout B',
          subtitle: 'Old',
          exercises: [
            { id: 'ex-incline', name: 'Inc', sets: 2, repMin: 8, repMax: 10, incrementKg: 2.5 },
            { id: 'ex-pulldown', name: 'Pull', sets: 2, repMin: 8, repMax: 10, incrementKg: 2.5 },
            { id: 'ex-rdl', name: 'RDL', sets: 2, repMin: 8, repMax: 10, incrementKg: 5 },
            { id: 'ex-leg-curl', name: 'Curl', sets: 2, repMin: 10, repMax: 12, incrementKg: 2.5 },
            { id: 'ex-triceps', name: 'Tri', sets: 2, repMin: 10, repMax: 12, incrementKg: 2.5 },
          ],
        },
      },
    };

    const migrated = normalizeState(legacyState);
    expect(migrated.gymTemplates.A.exercises[0].id).toBe('ex-goblet-squat');
    expect(migrated.gymTemplates.B.exercises[0].id).toBe('ex-rdl');
    expect(migrated.gymTemplates.B.exercises[4].id).toBe('ex-bss');
  });

  it('counts sessions inside the current Sun-Sat week window', () => {
    const sessions: GymSession[] = [
      { id: 'old', date: '2026-12-12', workoutId: 'A', startedAt: 1, completedAt: 2, exercises: [] }, // Sat prev week
      { id: 'w1', date: '2026-12-13', workoutId: 'B', startedAt: 3, completedAt: 4, exercises: [] }, // Sun
      { id: 'w2', date: '2026-12-15', workoutId: 'A', startedAt: 5, completedAt: 6, exercises: [] }, // Tue
    ];
    const summary = getWeeklyGymSummary(sessions, '2026-12-15', 0, 3);
    expect(summary.count).toBe(2);
    expect(summary.doneToday).toBe(true);
  });
});

describe('Rolling consistency & JSON backup round-trip', () => {
  it('uses active days since createdDate so Day 1 has no empty-day penalty and Floor counts as win', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    state.createdDate = '2026-12-13';
    const rec = createEmptyDailyRecord('2026-12-13');
    rec.prayers = { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true };
    rec.germanEffort = 'floor';
    state.daily['2026-12-13'] = rec;

    const report = computeConsistency(state, '2026-12-13', 7);
    expect(report.activeDaysCounted).toBe(1);
    expect(report.prayersPct).toBe(100);
    expect(report.germanPct).toBe(100);
  });

  it('exports and restores state cleanly', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    state.settings.rolloverHour = 5;
    state.quran.label = 'Surah An-Nisa Q3';
    state.german.queue.push({ id: 'q1', title: 'Nebensätze', done: false, createdAt: '2026-12-13' });

    const json = exportStateJson(state);
    const restored = parseImportedState(json);
    expect(restored.quran.label).toBe('Surah An-Nisa Q3');
    expect(restored.german.queue[0].title).toBe('Nebensätze');
    expect(restored.settings.rolloverHour).toBe(5);
  });

  it('normalizes corrupted/partial state safely', () => {
    const restored = normalizeState({ settings: { rolloverHour: 4 }, quran: { oldCount: 6 } });
    expect(restored.settings.rolloverHour).toBe(4);
    expect(restored.quran.oldDone.length).toBe(6);
    expect(restored.habits.length).toBeGreaterThan(0);
  });
});
