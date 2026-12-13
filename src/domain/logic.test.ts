import { describe, expect, it } from 'vitest';
import {
  buildWorkoutDraft,
  computeConsistency,
  getGermanContext,
  getLastExercisePerformance,
  getLogicalDate,
  getQuranStatus,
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

describe('Gym pre-fill, double progression & weekly quota', () => {
  it('triggers +incrementKg suggestion only when all target working sets hit repMax', () => {
    const state = createDefaultState(new Date(2026, 11, 13, 12, 0, 0));
    const benchTemplate = state.gymTemplates.A.exercises[0]; // 2 sets, 6-8 reps, +2.5kg

    const partialSession: GymSession = {
      id: 's1',
      date: '2026-12-10',
      workoutId: 'A',
      startedAt: 1000,
      completedAt: 2000,
      exercises: [
        {
          exerciseId: benchTemplate.id,
          name: benchTemplate.name,
          sets: [
            { weight: 60, reps: 8, done: true },
            { weight: 60, reps: 7, done: true },
          ],
        },
      ],
    };

    const perfPartial = getLastExercisePerformance(benchTemplate, [partialSession]);
    expect(perfPartial?.shouldProgress).toBe(false);
    expect(perfPartial?.suggestedWeight).toBe(60);

    const maxedSession: GymSession = {
      ...partialSession,
      id: 's2',
      date: '2026-12-13',
      completedAt: 3000,
      exercises: [
        {
          exerciseId: benchTemplate.id,
          name: benchTemplate.name,
          sets: [
            { weight: 60, reps: 8, done: true },
            { weight: 60, reps: 8, done: true },
          ],
        },
      ],
    };

    const perfMaxed = getLastExercisePerformance(benchTemplate, [partialSession, maxedSession]);
    expect(perfMaxed?.shouldProgress).toBe(true);
    expect(perfMaxed?.suggestedWeight).toBe(62.5);

    const draft = buildWorkoutDraft(state.gymTemplates.A, [maxedSession], '2026-12-15', true);
    expect(draft.exercises[0].sets[0].weight).toBe(62.5);
    expect(draft.exercises[0].sets[0].reps).toBe(6); // resets to repMin on weight bump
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
