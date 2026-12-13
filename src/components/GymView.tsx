import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Edit3,
  History,
  Info,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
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
  formatProgressionBadge,
  formatReadableDate,
  formatWeightDisplay,
  getLastExercisePerformance,
  getVisibleTemplateExercises,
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
  onToggleOptionalFinishers: () => void;
  onDeleteSession: (sessionId: string) => void;
}

function getOrderBadgeClass(ex: GymExerciseTemplate): string {
  if (ex.optional) {
    return 'bg-amber-500/15 text-amber-300';
  }
  if (ex.supersetGroup === '2') {
    return 'bg-violet-500/15 text-violet-300';
  }
  if (ex.supersetGroup === '3') {
    return 'bg-sky-500/15 text-sky-300';
  }
  return 'bg-emerald-500/15 text-emerald-300';
}

export const GymView: React.FC<GymViewProps> = ({
  state,
  todayYmd,
  onStartDraft,
  onUpdateDraft,
  onDiscardDraft,
  onFinishDraft,
  onUpdateTemplate,
  onToggleOptionalFinishers,
  onDeleteSession,
}) => {
  const [selectedWorkout, setSelectedWorkout] = useState<WorkoutId>(
    state.gymDraft?.workoutId ?? state.gymNextWorkout,
  );
  const [editingRoutine, setEditingRoutine] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});

  // Rest timer state
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [restContextLabel, setRestContextLabel] = useState<string>('Rest');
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

  const startRest = (secs: number, label?: string) => {
    setRestSecondsLeft(secs);
    setRestContextLabel(label ? `Rest · ${label}` : 'Rest');
    setRestRunning(true);
  };

  const toggleNote = (id: string) => {
    setOpenNotes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const unit = state.settings.weightUnit;
  const includeOptional = state.settings.gymOptionalFinishers;
  const gymSummary = getWeeklyGymSummary(
    state.gymSessions,
    todayYmd,
    state.settings.weekStartsOn,
    state.settings.gymWeeklyGoal,
  );
  const template = state.gymTemplates[selectedWorkout];
  const visibleExercises = getVisibleTemplateExercises(template, includeOptional);
  const optionalExercises = template.exercises.filter((e) => e.optional);
  const draft = state.gymDraft;

  const progressionCount = visibleExercises.filter((ex) => {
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
                {completedSetsInDraft} {completedSetsInDraft === 1 ? 'set' : 'sets'} checked · per-exercise rest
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
            const isBW = Boolean(exTemplate?.isBodyweight);
            const perSide = Boolean(exTemplate?.perSide);
            const noteOpen = Boolean(openNotes[exLog.exerciseId]);

            return (
              <div key={exLog.exerciseId} className="card-surface rounded-2xl p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {exTemplate?.orderLabel && (
                        <span
                          className={`inline-block min-w-[26px] rounded-md px-1.5 py-0.5 text-center text-[10px] font-bold uppercase tabular-nums ${getOrderBadgeClass(
                            exTemplate,
                          )}`}
                        >
                          {exTemplate.orderLabel}
                        </span>
                      )}
                      {exTemplate?.optional && (
                        <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          Month 2+
                        </span>
                      )}
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {exLog.name}
                      </h3>
                    </div>

                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {exTemplate
                        ? `${exTemplate.repMin}–${exTemplate.repMax}${perSide ? ' / leg' : ' reps'}`
                        : ''}
                      {exTemplate?.restLabel ? ` · ${exTemplate.restLabel}` : ''}
                      {prev
                        ? ` · Prev: ${prev.lastSets
                            .map((s) => `${formatWeightDisplay(s.weight, unit, isBW)}×${s.reps}`)
                            .join(', ')}`
                        : ' · First log'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {prev?.shouldProgress && exTemplate && (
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
                                      reps: exTemplate.repMin,
                                    })),
                                  },
                            );
                            return { ...d, exercises };
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/40 active:scale-95"
                      >
                        <ArrowUpRight className="h-3 w-3" />
                        <span>{formatProgressionBadge(exTemplate, prev.lastWeight, unit)}</span>
                      </button>
                    )}

                    {(exTemplate?.notes || exTemplate?.progressionHint) && (
                      <button
                        type="button"
                        onClick={() => toggleNote(exLog.exerciseId)}
                        className={`rounded-lg p-1.5 transition ${
                          noteOpen
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                        aria-label="Toggle form notes"
                      >
                        <Info className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Collapsible coaching note */}
                {noteOpen && (exTemplate?.notes || exTemplate?.progressionHint) && (
                  <div className="mt-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                    {exTemplate?.progressionHint && (
                      <div className="mb-0.5 font-medium text-sky-300">
                        {exTemplate.progressionHint}
                      </div>
                    )}
                    {exTemplate?.notes && <p className="leading-relaxed">{exTemplate.notes}</p>}
                  </div>
                )}

                {/* Sets table */}
                <div className="mt-3 space-y-2">
                  {exLog.sets.map((set, setIdx) => (
                    <div
                      key={setIdx}
                      className={`grid grid-cols-[20px_minmax(0,1.25fr)_minmax(0,1fr)_40px] items-center gap-1.5 rounded-xl px-2 py-2 transition ${
                        set.done
                          ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
                          : 'bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <span className="text-center text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                        {setIdx + 1}
                      </span>

                      {/* Weight / BW / Assisted stepper */}
                      <div className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-1 py-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft((d) =>
                              updateSet(d, exIdx, setIdx, {
                                weight: isBW
                                  ? roundWeight(set.weight - step)
                                  : Math.max(0, roundWeight(set.weight - step)),
                              }),
                            )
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
                            placeholder={isBW ? 'BW' : '0'}
                            onChange={(e) => {
                              const val = e.target.value;
                              const parsed = val === '' || val === '-' ? 0 : Number(val);
                              onUpdateDraft((d) =>
                                updateSet(d, exIdx, setIdx, {
                                  weight: isBW
                                    ? Number.isFinite(parsed)
                                      ? parsed
                                      : 0
                                    : Math.max(0, Number.isFinite(parsed) ? parsed : 0),
                                }),
                              );
                            }}
                            className="w-11 bg-transparent text-center text-sm font-semibold tabular-nums text-[var(--text-primary)] placeholder:text-xs placeholder:text-[var(--text-secondary)] outline-none"
                          />
                          {(!isBW || set.weight !== 0) && (
                            <span className="text-[10px] text-[var(--text-muted)]">{unit}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft((d) =>
                              updateSet(d, exIdx, setIdx, {
                                weight: roundWeight(set.weight + step),
                              }),
                            )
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
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {perSide ? '/leg' : 'r'}
                          </span>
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
                            startRest(
                              exTemplate?.restSeconds ?? state.settings.defaultRestSeconds,
                              exTemplate?.restLabel,
                            );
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
            <div className="fixed bottom-20 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-[#111722]/95 px-3.5 py-3 shadow-2xl backdrop-blur">
              <div className="flex min-w-0 items-center gap-2">
                <Timer className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="tabular-nums text-lg font-bold text-emerald-300">
                  {Math.floor(restSecondsLeft / 60)}:
                  {String(restSecondsLeft % 60).padStart(2, '0')}
                </span>
                <span className="truncate text-xs text-[var(--text-secondary)]">
                  {restContextLabel}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRestSecondsLeft((s) => s + 15)}
                  className="pill-surface rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={() => startRest(60, '60s')}
                  className="pill-surface rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  60s
                </button>
                <button
                  type="button"
                  onClick={() => startRest(120, '2 min')}
                  className="pill-surface rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  2m
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRestRunning(false);
                    setRestSecondsLeft(0);
                  }}
                  className="ml-0.5 rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
                  {visibleExercises.map((ex) => {
                    const prev = getLastExercisePerformance(ex, state.gymSessions);
                    const noteOpen = Boolean(openNotes[ex.id]);
                    return (
                      <div
                        key={ex.id}
                        className="rounded-xl bg-[var(--bg-canvas)] px-3 py-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {ex.orderLabel && (
                                <span
                                  className={`inline-block min-w-[26px] rounded px-1.5 py-0.5 text-center text-[10px] font-bold tabular-nums ${getOrderBadgeClass(
                                    ex,
                                  )}`}
                                >
                                  {ex.orderLabel}
                                </span>
                              )}
                              <span className="text-sm font-medium text-[var(--text-primary)]">
                                {ex.name}
                              </span>
                              {ex.optional && (
                                <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                                  Month 2+
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                              {ex.sets} × {ex.repMin}–{ex.repMax}
                              {ex.perSide ? ' / leg' : ''}
                              {ex.restLabel ? ` · ${ex.restLabel}` : ''}
                              {prev
                                ? ` · Last: ${prev.lastSets
                                    .map((s) =>
                                      `${formatWeightDisplay(s.weight, unit, ex.isBodyweight)}×${s.reps}`,
                                    )
                                    .join(', ')}`
                                : ''}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {prev?.shouldProgress && (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                {formatProgressionBadge(ex, prev.lastWeight, unit)}
                              </span>
                            )}
                            {(ex.notes || ex.progressionHint) && (
                              <button
                                type="button"
                                onClick={() => toggleNote(ex.id)}
                                className={`rounded-lg p-1 transition ${
                                  noteOpen
                                    ? 'bg-sky-500/15 text-sky-300'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                }`}
                                aria-label="Toggle exercise notes"
                              >
                                <Info className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {noteOpen && (ex.notes || ex.progressionHint) && (
                          <div className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--text-secondary)]">
                            {ex.progressionHint && (
                              <div className="mb-0.5 font-medium text-sky-300">
                                {ex.progressionHint}
                              </div>
                            )}
                            {ex.notes && <p className="leading-relaxed">{ex.notes}</p>}
                          </div>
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
                          includeOptional,
                        ),
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-slate-950 transition active:scale-[0.99]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>
                      Start {template.name}
                      {progressionCount > 0
                        ? ` (progression on ${progressionCount})`
                        : ''}
                    </span>
                  </button>
                  <p className="text-center text-[11px] text-[var(--text-muted)]">
                    Supersets 2A↔2B & 3A↔3B · tap <Info className="inline h-3 w-3" /> for form cues
                  </p>
                </div>

                {/* Month 2+ Optional Finishers Toggle */}
                {optionalExercises.length > 0 && (
                  <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs">
                    <div className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">
                          Month 2+ Optional Finishers
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {includeOptional
                            ? 'Active · A: Lateral Raises · B: Face Pulls / Curls'
                            : 'Hidden until core habit feels effortless'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleOptionalFinishers}
                      className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        includeOptional
                          ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                          : 'pill-surface text-[var(--text-secondary)]'
                      }`}
                    >
                      {includeOptional ? 'On' : 'Off'}
                    </button>
                  </div>
                )}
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
                            const exTpl = state.gymTemplates[s.workoutId].exercises.find(
                              (e) => e.id === ex.exerciseId,
                            );
                            return (
                              <div
                                key={ex.exerciseId}
                                className="flex justify-between gap-2 tabular-nums"
                              >
                                <span className="truncate">{ex.name}</span>
                                <span className="shrink-0 text-[var(--text-muted)]">
                                  {doneSets
                                    .map(
                                      (st) =>
                                        `${formatWeightDisplay(
                                          st.weight,
                                          unit,
                                          exTpl?.isBodyweight,
                                        )}×${st.reps}`,
                                    )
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
          orderLabel: String(template.exercises.length + 1),
          name: trimmed,
          sets: 3,
          repMin: 8,
          repMax: 12,
          restSeconds: 75,
          restLabel: '75s',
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
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={ex.orderLabel ?? ''}
              placeholder="#"
              onChange={(e) => updateExercise(idx, { orderLabel: e.target.value })}
              className="w-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-1.5 text-center text-xs font-semibold text-[var(--text-primary)]"
              aria-label="Order"
            />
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
          <div className="grid grid-cols-5 gap-1.5">
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              Sets
              <input
                type="number"
                min={1}
                max={6}
                value={ex.sets}
                onChange={(e) =>
                  updateExercise(idx, {
                    sets: Math.max(1, Math.min(6, parseInt(e.target.value, 10) || 3)),
                  })
                }
                className="rounded-lg bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              Min
              <input
                type="number"
                min={1}
                max={30}
                value={ex.repMin}
                onChange={(e) =>
                  updateExercise(idx, {
                    repMin: Math.max(1, parseInt(e.target.value, 10) || 8),
                  })
                }
                className="rounded-lg bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              Max
              <input
                type="number"
                min={1}
                max={30}
                value={ex.repMax}
                onChange={(e) =>
                  updateExercise(idx, {
                    repMax: Math.max(1, parseInt(e.target.value, 10) || 12),
                  })
                }
                className="rounded-lg bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[var(--text-muted)]">
              Rest s
              <input
                type="number"
                step={15}
                min={30}
                max={300}
                value={ex.restSeconds ?? 90}
                onChange={(e) => {
                  const secs = Math.max(30, Math.min(300, parseInt(e.target.value, 10) || 90));
                  updateExercise(idx, { restSeconds: secs, restLabel: `${secs}s` });
                }}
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

          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => updateExercise(idx, { isBodyweight: !ex.isBodyweight })}
              className={`rounded-lg px-2 py-1 ${
                ex.isBodyweight
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'pill-surface text-[var(--text-muted)]'
              }`}
            >
              BW / Assisted
            </button>
            <button
              type="button"
              onClick={() => updateExercise(idx, { perSide: !ex.perSide })}
              className={`rounded-lg px-2 py-1 ${
                ex.perSide
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'pill-surface text-[var(--text-muted)]'
              }`}
            >
              Per Leg
            </button>
            <button
              type="button"
              onClick={() => updateExercise(idx, { optional: !ex.optional })}
              className={`rounded-lg px-2 py-1 ${
                ex.optional
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'pill-surface text-[var(--text-muted)]'
              }`}
            >
              Optional
            </button>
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
