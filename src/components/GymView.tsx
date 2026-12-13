import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Edit3,
  History,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  GymActiveDraft,
  GymExerciseTemplate,
  GymWorkoutTemplate,
  MizanState,
  WorkoutId,
} from '../types';
import {
  buildWorkoutDraft,
  formatReadableDate,
  getLastExercisePerformance,
  getWeeklyGymSummary,
  roundWeight,
} from '../domain/logic';
import { DEFAULT_GYM_TEMPLATES } from '../domain/defaults';

interface GymViewProps {
  state: MizanState;
  todayYmd: string;
  onStartDraft: (draft: GymActiveDraft) => void;
  onUpdateDraft: (updater: (d: GymActiveDraft) => GymActiveDraft) => void;
  onDiscardDraft: () => void;
  onFinishDraft: () => void;
  onUpdateTemplate: (workoutId: WorkoutId, template: GymWorkoutTemplate) => void;
  onDeleteSession: (sessionId: string) => void;
}

export const GymView: React.FC<GymViewProps> = ({
  state,
  todayYmd,
  onStartDraft,
  onUpdateDraft,
  onDiscardDraft,
  onFinishDraft,
  onUpdateTemplate,
  onDeleteSession,
}) => {
  const [selectedWorkout, setSelectedWorkout] = useState<WorkoutId>(
    state.gymDraft?.workoutId ?? state.gymNextWorkout,
  );
  const [editingRoutine, setEditingRoutine] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Rest timer state
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [restRunning, setRestRunning] = useState(false);

  useEffect(() => {
    if (!restRunning || restSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setRestSecondsLeft((s) => {
        if (s <= 1) {
          setRestRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, restSecondsLeft]);

  const startRest = (secs: number) => {
    setRestSecondsLeft(secs);
    setRestRunning(true);
  };

  const unit = state.settings.weightUnit;
  const gymSummary = getWeeklyGymSummary(
    state.gymSessions,
    todayYmd,
    state.settings.weekStartsOn,
    state.settings.gymWeeklyGoal,
  );
  const template = state.gymTemplates[selectedWorkout];
  const draft = state.gymDraft;

  const progressionCount = template.exercises.filter((ex) => {
    const prev = getLastExercisePerformance(ex, state.gymSessions);
    return Boolean(prev?.shouldProgress);
  }).length;

  const completedSetsInDraft = draft
    ? draft.exercises.reduce(
        (acc, ex) => acc + ex.sets.filter((s) => s.done).length,
        0,
      )
    : 0;

  return (
    <div className="space-y-4 pb-24">
      {/* Header */}
      <header className="flex items-center justify-between pt-1">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            3× / Week Full Body
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Gym Tracker
          </h1>
        </div>
        <div className="pill-surface flex items-center gap-2 rounded-2xl px-3 py-2">
          <div className="flex items-center gap-1">
            {Array.from({ length: gymSummary.goal }).map((_, i) => (
              <span
                key={i}
                className={`h-2.5 w-2.5 rounded-full ${
                  i < gymSummary.count ? 'bg-emerald-400' : 'bg-[var(--border-subtle)]'
                }`}
              />
            ))}
          </div>
          <span className="tabular-nums text-xs font-semibold text-[var(--text-primary)]">
            {gymSummary.count}/{gymSummary.goal}
          </span>
        </div>
      </header>

      {/* ACTIVE WORKOUT RUNNER */}
      {draft ? (
        <div className="space-y-3">
          <div className="card-surface flex items-center justify-between rounded-2xl p-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Workout {draft.workoutId} — Live
                </span>
              </div>
              <p className="mt-0.5 tabular-nums text-xs text-[var(--text-muted)]">
                {completedSetsInDraft} {completedSetsInDraft === 1 ? 'set' : 'sets'} checked · rest {state.settings.defaultRestSeconds}s
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDiscardDraft}
                className="rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-rose-400"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={onFinishDraft}
                disabled={completedSetsInDraft === 0}
                className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition active:scale-95 disabled:opacity-40"
              >
                Finish
              </button>
            </div>
          </div>

          {draft.exercises.map((exLog, exIdx) => {
            const exTemplate = state.gymTemplates[draft.workoutId].exercises.find(
              (e) => e.id === exLog.exerciseId,
            );
            const prev = exTemplate
              ? getLastExercisePerformance(exTemplate, state.gymSessions)
              : null;
            const step = exTemplate?.incrementKg ?? 2.5;

            return (
              <div key={exLog.exerciseId} className="card-surface rounded-2xl p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {exTemplate?.supersetGroup && (
                        <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-violet-300">
                          {exTemplate.supersetGroup}
                        </span>
                      )}
                      {exTemplate?.optional && (
                        <span className="rounded-md bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                          Optional
                        </span>
                      )}
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {exLog.name}
                      </h3>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {exTemplate ? `Target ${exTemplate.repMin}–${exTemplate.repMax} reps` : ''}
                      {prev
                        ? ` · Prev: ${prev.lastSets.map((s) => `${s.weight}${unit}×${s.reps}`).join(', ')}`
                        : ' · First log'}
                    </p>
                  </div>

                  {prev?.shouldProgress && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDraft((d) => {
                          const exercises = d.exercises.map((e, i) =>
                            i !== exIdx
                              ? e
                              : {
                                  ...e,
                                  sets: e.sets.map((s) => ({
                                    ...s,
                                    weight: prev.suggestedWeight,
                                    reps: exTemplate?.repMin ?? s.reps,
                                  })),
                                },
                          );
                          return { ...d, exercises };
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/40 active:scale-95"
                    >
                      <ArrowUpRight className="h-3 w-3" />
                      <span>
                        +{exTemplate?.incrementKg ?? 2.5}
                        {unit}
                      </span>
                    </button>
                  )}
                </div>

                {/* Sets table */}
                <div className="mt-3 space-y-2">
                  {exLog.sets.map((set, setIdx) => (
                    <div
                      key={setIdx}
                      className={`grid grid-cols-[24px_1fr_1fr_42px] items-center gap-2 rounded-xl px-2 py-2 transition ${
                        set.done
                          ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
                          : 'bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <span className="text-center text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                        {setIdx + 1}
                      </span>

                      {/* Weight stepper */}
                      <div className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-1 py-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft((d) => updateSet(d, exIdx, setIdx, { weight: Math.max(0, roundWeight(set.weight - step)) }))
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] active:bg-[var(--bg-pill)]"
                          aria-label="Decrease weight"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <div className="flex items-baseline gap-0.5">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            value={set.weight === 0 ? '' : set.weight}
                            placeholder="0"
                            onChange={(e) =>
                              onUpdateDraft((d) =>
                                updateSet(d, exIdx, setIdx, {
                                  weight: Math.max(0, Number(e.target.value) || 0),
                                }),
                              )
                            }
                            className="w-11 bg-transparent text-center text-sm font-semibold tabular-nums text-[var(--text-primary)] outline-none"
                          />
                          <span className="text-[10px] text-[var(--text-muted)]">{unit}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft((d) => updateSet(d, exIdx, setIdx, { weight: roundWeight(set.weight + step) }))
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] active:bg-[var(--bg-pill)]"
                          aria-label="Increase weight"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Reps stepper */}
                      <div className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-1 py-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft((d) =>
                              updateSet(d, exIdx, setIdx, { reps: Math.max(0, set.reps - 1) }),
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] active:bg-[var(--bg-pill)]"
                          aria-label="Decrease reps"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <div className="flex items-baseline gap-0.5">
                          <input
                            type="number"
                            inputMode="numeric"
                            value={set.reps === 0 ? '' : set.reps}
                            placeholder="0"
                            onChange={(e) =>
                              onUpdateDraft((d) =>
                                updateSet(d, exIdx, setIdx, {
                                  reps: Math.max(0, parseInt(e.target.value, 10) || 0),
                                }),
                              )
                            }
                            className="w-8 bg-transparent text-center text-sm font-semibold tabular-nums text-[var(--text-primary)] outline-none"
                          />
                          <span className="text-[10px] text-[var(--text-muted)]">r</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft((d) =>
                              updateSet(d, exIdx, setIdx, { reps: set.reps + 1 }),
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] active:bg-[var(--bg-pill)]"
                          aria-label="Increase reps"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Done check */}
                      <button
                        type="button"
                        onClick={() => {
                          const nextDone = !set.done;
                          onUpdateDraft((d) =>
                            updateSet(d, exIdx, setIdx, { done: nextDone }),
                          );
                          if (nextDone) {
                            startRest(state.settings.defaultRestSeconds);
                          }
                        }}
                        className={`flex h-9 w-10 items-center justify-center rounded-xl transition active:scale-95 ${
                          set.done
                            ? 'bg-emerald-500 text-slate-950'
                            : 'pill-surface text-[var(--text-muted)]'
                        }`}
                        aria-label="Toggle set done"
                      >
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add/remove extra set */}
                <div className="mt-2 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDraft((d) => {
                        const last = exLog.sets[exLog.sets.length - 1] ?? {
                          weight: 0,
                          reps: exTemplate?.repMin ?? 8,
                          done: false,
                        };
                        const exercises = d.exercises.map((e, i) =>
                          i !== exIdx
                            ? e
                            : {
                                ...e,
                                sets: [
                                  ...e.sets,
                                  { weight: last.weight, reps: last.reps, done: false },
                                ],
                              },
                        );
                        return { ...d, exercises };
                      })
                    }
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add set</span>
                  </button>
                  {exLog.sets.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDraft((d) => {
                          const exercises = d.exercises.map((e, i) =>
                            i !== exIdx ? e : { ...e, sets: e.sets.slice(0, -1) },
                          );
                          return { ...d, exercises };
                        })
                      }
                      className="text-[var(--text-muted)] hover:text-rose-400"
                    >
                      Remove set
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Floating Rest Timer Bar */}
          {restSecondsLeft > 0 && (
            <div className="fixed bottom-20 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between rounded-2xl border border-emerald-500/40 bg-[#111722]/95 px-4 py-3 shadow-2xl backdrop-blur">
              <div className="flex items-center gap-2.5">
                <Timer className="h-4 w-4 text-emerald-400" />
                <span className="tabular-nums text-lg font-bold text-emerald-300">
                  {Math.floor(restSecondsLeft / 60)}:
                  {String(restSecondsLeft % 60).padStart(2, '0')}
                </span>
                <span className="text-xs text-[var(--text-muted)]">Rest</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRestSecondsLeft((s) => s + 15)}
                  className="pill-surface rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={() => startRest(60)}
                  className="pill-surface rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  60s
                </button>
                <button
                  type="button"
                  onClick={() => startRest(90)}
                  className="pill-surface rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  90s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRestRunning(false);
                    setRestSecondsLeft(0);
                  }}
                  className="ml-1 rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Close rest timer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* IDLE WORKOUT SELECTOR & PREVIEW */
        <div className="space-y-3.5">
          {/* Workout A / B Switcher */}
          <div className="card-surface grid grid-cols-2 gap-1.5 rounded-2xl p-1.5">
            {(['A', 'B'] as WorkoutId[]).map((id) => {
              const active = selectedWorkout === id;
              const isNext = state.gymNextWorkout === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedWorkout(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <span>Workout {id}</span>
                  {isNext && (
                    <span className="rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                      Next
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Preview Card */}
          <div className="card-surface rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  {template.name}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">{template.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRoutine((v) => !v)}
                className="pill-surface inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{editingRoutine ? 'Done' : 'Edit'}</span>
              </button>
            </div>

            {editingRoutine ? (
              <RoutineEditor
                template={template}
                unit={unit}
                onChange={(updated) => onUpdateTemplate(selectedWorkout, updated)}
                onReset={() =>
                  onUpdateTemplate(selectedWorkout, {
                    ...DEFAULT_GYM_TEMPLATES[selectedWorkout],
                    exercises: DEFAULT_GYM_TEMPLATES[selectedWorkout].exercises.map((e) => ({
                      ...e,
                    })),
                  })
                }
              />
            ) : (
              <>
                <div className="mt-3.5 space-y-2">
                  {template.exercises.map((ex) => {
                    const prev = getLastExercisePerformance(ex, state.gymSessions);
                    return (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {ex.supersetGroup && (
                              <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">
                                {ex.supersetGroup}
                              </span>
                            )}
                            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {ex.name}
                            </span>
                            {ex.optional && (
                              <span className="text-[10px] text-[var(--text-muted)]">
                                (opt)
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {ex.sets} × {ex.repMin}–{ex.repMax} reps
                            {prev
                              ? ` · Last: ${prev.lastSets.map((s) => `${s.weight}${unit}×${s.reps}`).join(', ')}`
                              : ''}
                          </div>
                        </div>
                        {prev?.shouldProgress && (
                          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            +{ex.incrementKg}
                            {unit} ready
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onStartDraft(
                        buildWorkoutDraft(
                          template,
                          state.gymSessions,
                          todayYmd,
                          progressionCount > 0,
                        ),
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-slate-950 transition active:scale-[0.99]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>
                      Start {template.name}
                      {progressionCount > 0
                        ? ` (+weight on ${progressionCount})`
                        : ''}
                    </span>
                  </button>
                  <p className="text-center text-[11px] text-[var(--text-muted)]">
                    Pair matching S1/S2 sets back-to-back with 60–90s rest · keep lifts 8–12 wks
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Workout History Accordion */}
          <div className="card-surface rounded-2xl p-3.5">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              <span className="inline-flex items-center gap-2">
                <History className="h-4 w-4 text-[var(--text-muted)]" />
                <span>Recent Sessions ({state.gymSessions.length})</span>
              </span>
              {showHistory ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showHistory && (
              <div className="mt-3 space-y-2.5">
                {state.gymSessions.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    No sessions logged yet. Start Workout A to establish your baseline numbers.
                  </p>
                ) : (
                  [...state.gymSessions]
                    .sort((a, b) => b.completedAt - a.completedAt)
                    .slice(0, 12)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl bg-[var(--bg-canvas)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Dumbbell className="h-3.5 w-3.5 text-violet-400" />
                            <span className="font-semibold text-[var(--text-primary)]">
                              Workout {s.workoutId}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              · {formatReadableDate(s.date)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteSession(s.id)}
                            className="text-[var(--text-muted)] hover:text-rose-400"
                            aria-label="Delete session"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 space-y-1 text-[var(--text-secondary)]">
                          {s.exercises.map((ex) => {
                            const doneSets = ex.sets.filter((st) => st.done);
                            if (doneSets.length === 0) return null;
                            return (
                              <div
                                key={ex.exerciseId}
                                className="flex justify-between gap-2 tabular-nums"
                              >
                                <span className="truncate">{ex.name}</span>
                                <span className="shrink-0 text-[var(--text-muted)]">
                                  {doneSets
                                    .map((st) => `${st.weight}${unit}×${st.reps}`)
                                    .join(', ')}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

function updateSet(
  draft: GymActiveDraft,
  exIdx: number,
  setIdx: number,
  patch: Partial<{ weight: number; reps: number; done: boolean }>,
): GymActiveDraft {
  return {
    ...draft,
    exercises: draft.exercises.map((ex, i) =>
      i !== exIdx
        ? ex
        : {
            ...ex,
            sets: ex.sets.map((s, j) => (j !== setIdx ? s : { ...s, ...patch })),
          },
    ),
  };
}

interface RoutineEditorProps {
  template: GymWorkoutTemplate;
  unit: string;
  onChange: (updated: GymWorkoutTemplate) => void;
  onReset: () => void;
}

const RoutineEditor: React.FC<RoutineEditorProps> = ({
  template,
  unit,
  onChange,
  onReset,
}) => {
  const [newName, setNewName] = useState('');

  const updateExercise = (idx: number, patch: Partial<GymExerciseTemplate>) => {
    onChange({
      ...template,
      exercises: template.exercises.map((ex, i) => (i === idx ? { ...ex, ...patch } : ex)),
    });
  };

  const removeExercise = (idx: number) => {
    onChange({
      ...template,
      exercises: template.exercises.filter((_, i) => i !== idx),
    });
  };

  const addExercise = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onChange({
      ...template,
      exercises: [
        ...template.exercises,
        {
          id: `ex-${Date.now()}`,
          name: trimmed,
          sets: 2,
          repMin: 8,
          repMax: 10,
          incrementKg: 2.5,
        },
      ],
    });
    setNewName('');
  };

  return (
    <div className="mt-3 space-y-2.5 text-xs">
      {template.exercises.map((ex, idx) => (
        <div
          key={ex.id}
          className="space-y-2 rounded-xl bg-[var(--bg-canvas)] p-2.5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={ex.name}
              onChange={(e) => updateExercise(idx, { name: e.target.value })}
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => removeExercise(idx)}
              className="p-1.5 text-[var(--text-muted)] hover:text-rose-400"
              aria-label="Remove exercise"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              Sets
              <input
                type="number"
                min={1}
                max={6}
                value={ex.sets}
                onChange={(e) =>
                  updateExercise(idx, {
                    sets: Math.max(1, Math.min(6, parseInt(e.target.value, 10) || 2)),
                  })
                }
                className="rounded-lg bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              Min rep
              <input
                type="number"
                min={1}
                max={30}
                value={ex.repMin}
                onChange={(e) =>
                  updateExercise(idx, {
                    repMin: Math.max(1, parseInt(e.target.value, 10) || 6),
                  })
                }
                className="rounded-lg bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              Max rep
              <input
                type="number"
                min={1}
                max={30}
                value={ex.repMax}
                onChange={(e) =>
                  updateExercise(idx, {
                    repMax: Math.max(1, parseInt(e.target.value, 10) || 10),
                  })
                }
                className="rounded-lg bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              +{unit}
              <input
                type="number"
                step="0.5"
                value={ex.incrementKg}
                onChange={(e) =>
                  updateExercise(idx, {
                    incrementKg: Math.max(0.5, Number(e.target.value) || 2.5),
                  })
                }
                className="rounded-lg bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>
        </div>
      ))}

      <div className="flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addExercise();
          }}
          placeholder="Add exercise..."
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
        />
        <button
          type="button"
          onClick={addExercise}
          className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950"
        >
          Add
        </button>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
      >
        <RotateCcw className="h-3 w-3" />
        <span>Reset {template.name} to default</span>
      </button>
    </div>
  );
};
