import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  GraduationCap,
  Moon,
  Sparkles,
  Stethoscope,
  Sun,
} from 'lucide-react';
import type { EffortLevel, MizanState, PrayerKey } from '../types';
import { PRAYER_KEYS, PRAYER_LABELS } from '../domain/defaults';
import {
  addDays,
  computeConsistency,
  formatReadableDate,
  getGermanContext,
  getNextWeekdayDate,
  getOrCreateDaily,
  getQuranStatus,
  getWeeklyGymSummary,
  isBeforeRollover,
} from '../domain/logic';

interface TodayViewProps {
  state: MizanState;
  todayYmd: string;
  now: Date;
  onTogglePrayer: (key: PrayerKey) => void;
  onToggleHabit: (habitId: string) => void;
  onUpdateQuran: (updater: (q: MizanState['quran']) => MizanState['quran']) => void;
  onFinishQuranCycle: (nextDate: string) => void;
  onSetGermanEffort: (effort: EffortLevel) => void;
  onUpdateGermanHomework: (text: string) => void;
  onToggleGermanHomeworkDone: () => void;
  onCompleteGermanQueueItem: (itemId: string) => void;
  onSetMedicineEffort: (effort: EffortLevel) => void;
  onCompleteMedicineQueueItem: (itemId: string) => void;
  onGoToGym: () => void;
  onGoToQueues: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  state,
  todayYmd,
  now,
  onTogglePrayer,
  onToggleHabit,
  onUpdateQuran,
  onFinishQuranCycle,
  onSetGermanEffort,
  onUpdateGermanHomework,
  onToggleGermanHomeworkDone,
  onCompleteGermanQueueItem,
  onSetMedicineEffort,
  onCompleteMedicineQueueItem,
  onGoToGym,
  onGoToQueues,
}) => {
  const [showConsistencyDetail, setShowConsistencyDetail] = useState(false);
  const [editingQuranDate, setEditingQuranDate] = useState(false);
  const [editingQuranLabel, setEditingQuranLabel] = useState(false);
  const [finishingQuran, setFinishingQuran] = useState(false);
  const [nextRecitationDraft, setNextRecitationDraft] = useState(() =>
    getNextWeekdayDate(todayYmd, 1, false),
  );

  const daily = getOrCreateDaily(state, todayYmd);
  const beforeRollover = isBeforeRollover(now, state.settings.rolloverHour);
  const consistency7 = computeConsistency(state, todayYmd, 7);
  const quranStatus = getQuranStatus(state.quran, todayYmd);
  const germanCtx = getGermanContext(todayYmd, state.settings.germanCourseDays, state.german);
  const gymSummary = getWeeklyGymSummary(
    state.gymSessions,
    todayYmd,
    state.settings.weekStartsOn,
    state.settings.gymWeeklyGoal,
  );

  const prayersDoneCount = PRAYER_KEYS.filter((k) => daily.prayers[k]).length;
  const activeHabits = state.habits.filter((h) => h.active);
  const morningHabits = activeHabits.filter((h) => h.group === 'morning');
  const nightHabits = activeHabits.filter((h) => h.group === 'night');
  const activeMedicineItem = state.medicine.queue.find((q) => !q.done) ?? null;

  const openFinishQuran = () => {
    // Suggest +7 days from current recitation date (or next Monday if past)
    const baseNext =
      quranStatus.daysLeft >= 0
        ? addDays(state.quran.nextRecitationDate, 7)
        : getNextWeekdayDate(todayYmd, 1, false);
    setNextRecitationDraft(baseNext);
    setFinishingQuran(true);
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header */}
      <header className="flex items-start justify-between pt-1">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Mizan
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {formatReadableDate(todayYmd)}
          </h1>
          {beforeRollover && (
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-400">
              <Clock className="h-3 w-3" />
              <span>Before {state.settings.rolloverHour}:00 AM rollover</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowConsistencyDetail((v) => !v)}
          className="pill-surface flex flex-col items-end rounded-2xl px-3.5 py-2 text-right transition active:scale-95"
          aria-label="7-day consistency"
        >
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {consistency7.activeDaysCounted}d rhythm
          </span>
          <span className="tabular-nums text-lg font-semibold text-emerald-400">
            {consistency7.overallPct}%
          </span>
        </button>
      </header>

      {/* Expandable 7d Rhythm Breakdown (No Streak Guilt) */}
      {showConsistencyDetail && (
        <div className="card-surface rounded-2xl p-3.5 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-medium text-[var(--text-secondary)]">
              Rolling {consistency7.activeDaysCounted}-day consistency (no streaks)
            </span>
            <button
              type="button"
              onClick={() => setShowConsistencyDetail(false)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
            <div className="pill-surface rounded-xl py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Prayers</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {consistency7.prayersPct}%
              </div>
            </div>
            <div className="pill-surface rounded-xl py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Habits</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {consistency7.habitsPct}%
              </div>
            </div>
            <div className="pill-surface rounded-xl py-2">
              <div className="text-[10px] text-[var(--text-muted)]">German</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {consistency7.germanPct}%
              </div>
            </div>
            <div className="pill-surface rounded-xl py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Gym</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {consistency7.gymPct}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. Prayers Bar (Compact 5-pill row) */}
      <section className="card-surface rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Prayers
          </span>
          <span className="tabular-nums text-xs font-medium text-[var(--text-muted)]">
            {prayersDoneCount} / 5
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {PRAYER_KEYS.map((key) => {
            const done = daily.prayers[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onTogglePrayer(key)}
                className={`flex flex-col items-center justify-center rounded-xl py-2.5 text-xs font-medium transition active:scale-95 ${
                  done
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                    : 'pill-surface text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="mb-1 flex h-4 w-4 items-center justify-center rounded-full">
                  {done ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-[var(--border-subtle)]" />
                  )}
                </span>
                <span>{PRAYER_LABELS[key]}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Quran Flexible Cycle Card */}
      <section className="card-surface rounded-2xl p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Quran Cycle
              </span>
              <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                {quranStatus.completedBlocks}/{quranStatus.totalBlocks}
              </span>
            </div>

            {editingQuranLabel ? (
              <input
                type="text"
                autoFocus
                value={state.quran.label}
                placeholder="Optional note (e.g. An-Nisa Q3)"
                onChange={(e) =>
                  onUpdateQuran((q) => ({ ...q, label: e.target.value }))
                }
                onBlur={() => setEditingQuranLabel(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setEditingQuranLabel(false);
                }}
                className="mt-1.5 w-full rounded-lg bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-primary)] outline-none ring-1 ring-emerald-500/50"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingQuranLabel(true)}
                className="mt-0.5 block truncate text-left text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
              >
                {state.quran.label.trim() ? state.quran.label : '+ Add rub’ label (optional)'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setEditingQuranDate((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums transition active:scale-95 ${
              quranStatus.daysLeft <= 1
                ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/35'
                : 'pill-surface text-[var(--text-secondary)]'
            }`}
            title="Tap to change recitation date"
          >
            <Calendar className="h-3 w-3" />
            <span>{quranStatus.daysLabel}</span>
          </button>
        </div>

        {/* Inline mutable recitation date picker */}
        {editingQuranDate && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs">
            <label className="text-[var(--text-secondary)]" htmlFor="recitation-date-input">
              Next recitation:
            </label>
            <div className="flex items-center gap-2">
              <input
                id="recitation-date-input"
                type="date"
                value={state.quran.nextRecitationDate}
                onChange={(e) => {
                  if (e.target.value) {
                    onUpdateQuran((q) => ({
                      ...q,
                      nextRecitationDate: e.target.value,
                    }));
                  }
                }}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => setEditingQuranDate(false)}
                className="font-medium text-emerald-400"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* Calm anti-backload cue (never red alarm) */}
        {quranStatus.gentleCue && (
          <div className="mt-2.5 rounded-xl bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300/95">
            {quranStatus.gentleCue}
          </div>
        )}

        {/* New Rub' Row */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              New Rub’
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateQuran((q) => ({ ...q, splitNewInTwo: !q.splitNewInTwo }))
              }
              className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            >
              {state.quran.splitNewInTwo ? 'Mode: 2 parts' : 'Split ×2'}
            </button>
          </div>
          <div
            className={`grid gap-1.5 ${
              state.quran.splitNewInTwo ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {state.quran.splitNewInTwo ? (
              <>
                <ToggleChip
                  label="Part 1"
                  done={state.quran.newPart1}
                  fullWidth
                  onClick={() =>
                    onUpdateQuran((q) => ({ ...q, newPart1: !q.newPart1 }))
                  }
                />
                <ToggleChip
                  label="Part 2"
                  done={state.quran.newPart2}
                  fullWidth
                  onClick={() =>
                    onUpdateQuran((q) => ({ ...q, newPart2: !q.newPart2 }))
                  }
                />
              </>
            ) : (
              <ToggleChip
                label="Memorize"
                done={state.quran.newMemorized}
                fullWidth
                onClick={() =>
                  onUpdateQuran((q) => ({
                    ...q,
                    newMemorized: !q.newMemorized,
                  }))
                }
              />
            )}
            <ToggleChip
              label="Review 1"
              done={state.quran.newReview1}
              fullWidth
              onClick={() =>
                onUpdateQuran((q) => ({ ...q, newReview1: !q.newReview1 }))
              }
            />
            <ToggleChip
              label="Review 2"
              done={state.quran.newReview2}
              fullWidth
              onClick={() =>
                onUpdateQuran((q) => ({ ...q, newReview2: !q.newReview2 }))
              }
            />
          </div>
        </div>

        {/* Old Rub's Row */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Old Review ({quranStatus.oldDoneCount}/{quranStatus.oldTotal})
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {formatReadableDate(state.quran.nextRecitationDate)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {state.quran.oldDone.slice(0, state.quran.oldCount).map((done, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    onUpdateQuran((q) => {
                      const next = [...q.oldDone];
                      next[idx] = !next[idx];
                      return { ...q, oldDone: next };
                    })
                  }
                  className={`flex h-9 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-semibold tabular-nums transition active:scale-95 ${
                    done
                      ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                      : 'pill-surface text-[var(--text-secondary)]'
                  }`}
                >
                  {done ? <Check className="h-4 w-4 stroke-[2.5]" /> : `#${idx + 1}`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={openFinishQuran}
              className="shrink-0 rounded-xl px-2.5 py-2 text-xs font-medium text-emerald-400 hover:bg-emerald-500/10"
            >
              Finish →
            </button>
          </div>
        </div>

        {/* Finish Recitation Drawer */}
        {finishingQuran && (
          <div className="mt-3 rounded-xl border border-emerald-500/30 bg-[var(--bg-canvas)] p-3 text-xs">
            <p className="font-medium text-[var(--text-primary)]">
              Complete this recitation cycle?
            </p>
            <p className="mt-0.5 text-[var(--text-muted)]">
              Logs {quranStatus.completedBlocks}/{quranStatus.totalBlocks} done and resets for the next date.
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <label className="text-[var(--text-secondary)]" htmlFor="next-rec-date">
                Next date:
              </label>
              <input
                id="next-rec-date"
                type="date"
                value={nextRecitationDraft}
                onChange={(e) => setNextRecitationDraft(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFinishingQuran(false)}
                className="rounded-lg px-3 py-1.5 text-[var(--text-muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onFinishQuranCycle(nextRecitationDraft);
                  setFinishingQuran(false);
                }}
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 font-semibold text-slate-950"
              >
                Start Next Cycle
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3. German Contextual Card */}
      <section className="card-surface rounded-2xl p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-sky-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              German
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
              {germanCtx.badge}
            </span>
            <button
              type="button"
              onClick={onGoToQueues}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>Queue</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="mt-2.5">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {germanCtx.headline}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {germanCtx.subtext}
          </p>

          {/* Course Day: inline 1-line homework capture */}
          {germanCtx.isCourseDay && (
            <div className="mt-2.5">
              <input
                type="text"
                value={state.german.homework}
                onChange={(e) => onUpdateGermanHomework(e.target.value)}
                placeholder="Jot class homework here (shows tomorrow)..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-sky-500/50 focus:outline-none"
              />
            </div>
          )}

          {/* Homework Day: quick 1-tap complete HW */}
          {germanCtx.mode === 'homework' && germanCtx.hasOpenHomework && (
            <button
              type="button"
              onClick={onToggleGermanHomeworkDone}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300 transition active:scale-95"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Mark homework done</span>
            </button>
          )}

          {/* Queue Day: 1-tap Done -> advances to next item */}
          {germanCtx.mode === 'queue' && germanCtx.activeQueueItem && (
            <button
              type="button"
              onClick={() => onCompleteGermanQueueItem(germanCtx.activeQueueItem!.id)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300 transition active:scale-95"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Finish item → next</span>
            </button>
          )}
        </div>

        {/* Effort Toggle: Floor (10m) vs Target (Full) */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onSetGermanEffort(daily.germanEffort === 'floor' ? 'none' : 'floor')
            }
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition active:scale-95 ${
              daily.germanEffort === 'floor'
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                : 'pill-surface text-[var(--text-secondary)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Floor (10m)</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onSetGermanEffort(daily.germanEffort === 'target' ? 'none' : 'target')
            }
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition active:scale-95 ${
              daily.germanEffort === 'target'
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                : 'pill-surface text-[var(--text-secondary)]'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Target (Full)</span>
          </button>
        </div>
      </section>

      {/* 4. Gym Compact Card */}
      <section className="card-surface rounded-2xl p-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-violet-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Gym
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {Array.from({ length: gymSummary.goal }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full ${
                    i < gymSummary.count ? 'bg-emerald-400' : 'bg-[var(--border-subtle)]'
                  }`}
                />
              ))}
            </div>
            <span className="tabular-nums text-xs font-medium text-[var(--text-muted)]">
              {gymSummary.count}/{gymSummary.goal} wk
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToGym}
          className="mt-2.5 flex w-full items-center justify-between rounded-xl bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left transition active:scale-[0.99]"
        >
          <div>
            {state.gymDraft ? (
              <>
                <div className="text-sm font-semibold text-amber-300">
                  Resume Workout {state.gymDraft.workoutId}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  In progress · tap to continue logging
                </div>
              </>
            ) : gymSummary.doneToday ? (
              <>
                <div className="text-sm font-semibold text-emerald-400">
                  Lifted today ✓
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  Next up: Workout {state.gymNextWorkout}
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Next: Workout {state.gymNextWorkout}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  {state.gymTemplates[state.gymNextWorkout].subtitle}
                </div>
              </>
            )}
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        </button>
      </section>

      {/* 5. Daily Habits (Compact Morning & Night chip strips) */}
      <section className="card-surface rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Daily Habits
          </span>
          <span className="tabular-nums text-xs text-[var(--text-muted)]">
            {activeHabits.filter((h) => daily.habits[h.id]).length}/{activeHabits.length}
          </span>
        </div>

        {morningHabits.length > 0 && (
          <div className="mb-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <Sun className="h-3 w-3 text-amber-400/80" />
              <span>Morning</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {morningHabits.map((h) => (
                <ToggleChip
                  key={h.id}
                  label={h.label}
                  done={Boolean(daily.habits[h.id])}
                  priority={h.priority}
                  onClick={() => onToggleHabit(h.id)}
                />
              ))}
            </div>
          </div>
        )}

        {nightHabits.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <Moon className="h-3 w-3 text-indigo-300/80" />
              <span>Night</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {nightHabits.map((h) => (
                <ToggleChip
                  key={h.id}
                  label={h.label}
                  done={Boolean(daily.habits[h.id])}
                  priority={h.priority}
                  onClick={() => onToggleHabit(h.id)}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 6. Medicine Module (Only visible if explicitly enabled in Settings/Queues) */}
      {state.settings.medicineEnabled && (
        <section className="card-surface rounded-2xl p-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-rose-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Medicine
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToQueues}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>Queue</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            {activeMedicineItem ? activeMedicineItem.title : 'Light optional review'}
          </p>
          {activeMedicineItem && (
            <button
              type="button"
              onClick={() => onCompleteMedicineQueueItem(activeMedicineItem.id)}
              className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Finish item → next</span>
            </button>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onSetMedicineEffort(daily.medicineEffort === 'floor' ? 'none' : 'floor')
              }
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                daily.medicineEffort === 'floor'
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                  : 'pill-surface text-[var(--text-secondary)]'
              }`}
            >
              Floor (10m)
            </button>
            <button
              type="button"
              onClick={() =>
                onSetMedicineEffort(daily.medicineEffort === 'target' ? 'none' : 'target')
              }
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                daily.medicineEffort === 'target'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                  : 'pill-surface text-[var(--text-secondary)]'
              }`}
            >
              Target (Full)
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

interface ToggleChipProps {
  label: string;
  done: boolean;
  priority?: boolean;
  fullWidth?: boolean;
  onClick: () => void;
}

const ToggleChip: React.FC<ToggleChipProps> = ({
  label,
  done,
  priority,
  fullWidth,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition active:scale-95 ${
      fullWidth ? 'w-full' : ''
    } ${
      done
        ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
        : priority
          ? 'pill-surface text-[var(--text-primary)] ring-1 ring-amber-400/35'
          : 'pill-surface text-[var(--text-secondary)]'
    }`}
  >
    {done ? (
      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
    ) : priority ? (
      <span className="h-2 w-2 rounded-full bg-amber-400" />
    ) : null}
    <span>{label}</span>
  </button>
);
