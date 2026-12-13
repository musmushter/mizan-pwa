import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  GraduationCap,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type { MizanState, QueueItem } from '../types';
import { formatReadableDate } from '../domain/logic';

interface QueuesViewProps {
  state: MizanState;
  todayYmd: string;
  onUpdateGermanHomework: (text: string) => void;
  onToggleGermanHomeworkDone: () => void;
  onClearGermanHomework: () => void;
  onAddGermanItem: (title: string) => void;
  onToggleGermanItem: (id: string) => void;
  onMoveGermanItem: (id: string, dir: -1 | 1) => void;
  onDeleteGermanItem: (id: string) => void;
  onClearDoneGerman: () => void;
  onUpdateQuranOldCount: (count: number) => void;
  onToggleMedicineEnabled: () => void;
  onAddMedicineItem: (title: string) => void;
  onToggleMedicineItem: (id: string) => void;
  onDeleteMedicineItem: (id: string) => void;
}

export const QueuesView: React.FC<QueuesViewProps> = ({
  state,
  onUpdateGermanHomework,
  onToggleGermanHomeworkDone,
  onClearGermanHomework,
  onAddGermanItem,
  onToggleGermanItem,
  onMoveGermanItem,
  onDeleteGermanItem,
  onClearDoneGerman,
  onUpdateQuranOldCount,
  onToggleMedicineEnabled,
  onAddMedicineItem,
  onToggleMedicineItem,
  onDeleteMedicineItem,
}) => {
  const [newGermanTitle, setNewGermanTitle] = useState('');
  const [newMedicineTitle, setNewMedicineTitle] = useState('');

  const openGerman = state.german.queue.filter((q) => !q.done);
  const doneGerman = state.german.queue.filter((q) => q.done);

  const handleAddGerman = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGermanTitle.trim()) return;
    onAddGermanItem(newGermanTitle.trim());
    setNewGermanTitle('');
  };

  const handleAddMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedicineTitle.trim()) return;
    onAddMedicineItem(newMedicineTitle.trim());
    setNewMedicineTitle('');
  };

  return (
    <div className="space-y-4 pb-8">
      <header className="pt-1">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Backlogs & Cycles
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Queues
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Park backlogs here — Today only ever pulls #1 so you never stare at a pile.
        </p>
      </header>

      {/* 1. German Homework & Catch-up Queue */}
      <section className="card-surface rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              German Homework & Catch-up
            </h2>
          </div>
          <span className="tabular-nums text-xs text-[var(--text-muted)]">
            {openGerman.length} queued
          </span>
        </div>

        {/* Homework quick box */}
        <div className="mt-3 rounded-xl bg-[var(--bg-canvas)] p-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-medium text-[var(--text-secondary)]">
              Current Course Homework
            </span>
            {state.german.homework.trim() && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleGermanHomeworkDone}
                  className={
                    state.german.homeworkDone
                      ? 'font-medium text-emerald-400'
                      : 'text-sky-400'
                  }
                >
                  {state.german.homeworkDone ? 'Done ✓' : 'Mark done'}
                </button>
                <button
                  type="button"
                  onClick={onClearGermanHomework}
                  className="text-[var(--text-muted)] hover:text-rose-400"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
          <input
            type="text"
            value={state.german.homework}
            onChange={(e) => onUpdateGermanHomework(e.target.value)}
            placeholder="e.g. Workbook Ch.5 p.48-49"
            className={`w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-xs outline-none focus:border-sky-500/50 ${
              state.german.homeworkDone
                ? 'text-[var(--text-muted)] line-through'
                : 'text-[var(--text-primary)]'
            }`}
          />
        </div>

        {/* Add catch-up item */}
        <form onSubmit={handleAddGerman} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newGermanTitle}
            onChange={(e) => setNewGermanTitle(e.target.value)}
            placeholder="Add 1 concrete catch-up topic..."
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-sky-500/50 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </form>

        {/* Active queue list */}
        <div className="mt-3 space-y-1.5">
          {openGerman.length === 0 ? (
            <p className="py-2 text-xs text-[var(--text-muted)]">
              Queue is empty. Add 3–5 bite-sized items you want to catch up on (e.g. “Dativ verbs — 20m”, “Ch.4 vocab”).
            </p>
          ) : (
            openGerman.map((item, idx) => (
              <QueueRow
                key={item.id}
                item={item}
                index={idx}
                isFirst={idx === 0}
                isLast={idx === openGerman.length - 1}
                onToggle={() => onToggleGermanItem(item.id)}
                onMoveUp={() => onMoveGermanItem(item.id, -1)}
                onMoveDown={() => onMoveGermanItem(item.id, 1)}
                onDelete={() => onDeleteGermanItem(item.id)}
              />
            ))
          )}
        </div>

        {/* Completed items */}
        {doneGerman.length > 0 && (
          <div className="mt-3 border-t border-[var(--border-subtle)] pt-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Completed ({doneGerman.length})</span>
              <button
                type="button"
                onClick={onClearDoneGerman}
                className="hover:text-[var(--text-primary)]"
              >
                Clear done
              </button>
            </div>
            <div className="space-y-1">
              {doneGerman.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg px-2 py-1 text-xs text-[var(--text-muted)]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleGermanItem(item.id)}
                    className="flex items-center gap-2 text-left line-through"
                  >
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span>{item.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteGermanItem(item.id)}
                    aria-label="Delete item"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Quran Cycle Settings & History */}
      <section className="card-surface rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Quran Cycle & History
            </h2>
          </div>
          <span className="tabular-nums text-xs text-[var(--text-muted)]">
            {state.quranHistory.length} completed
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--bg-canvas)] px-3 py-2.5 text-xs">
          <span className="text-[var(--text-secondary)]">Old rub’s per cycle</span>
          <div className="flex items-center gap-2">
            {[2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onUpdateQuranOldCount(n)}
                className={`h-7 w-7 rounded-lg font-semibold tabular-nums ${
                  state.quran.oldCount === n
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                    : 'pill-surface text-[var(--text-secondary)]'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {state.quranHistory.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              Recent Recitations
            </p>
            {state.quranHistory.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-medium text-[var(--text-primary)]">
                    {entry.label || 'Weekly Recitation'}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {formatReadableDate(entry.completedDate)}
                  </div>
                </div>
                <div className="tabular-nums text-right text-[11px] text-emerald-400">
                  {entry.newDone ? 'New ✓' : 'New –'} · Rev {entry.reviewsDone}/2 · Old{' '}
                  {entry.oldDoneCount}/{entry.oldTotal}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Medicine Study (Dormant by default) */}
      <section className="card-surface rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Medicine Study
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {state.settings.medicineEnabled
                  ? 'Active on Today screen'
                  : 'Parked — hidden from Today'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMedicineEnabled}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              state.settings.medicineEnabled
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                : 'pill-surface text-[var(--text-secondary)]'
            }`}
          >
            {state.settings.medicineEnabled ? 'On Today' : 'Enable'}
          </button>
        </div>

        {state.settings.medicineEnabled && (
          <div className="mt-3 space-y-2">
            <form onSubmit={handleAddMedicine} className="flex gap-2">
              <input
                type="text"
                value={newMedicineTitle}
                onChange={(e) => setNewMedicineTitle(e.target.value)}
                placeholder="Add medicine topic..."
                className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="rounded-xl bg-rose-400 px-3 py-2 text-xs font-semibold text-slate-950"
              >
                Add
              </button>
            </form>
            {state.medicine.queue
              .filter((q) => !q.done)
              .map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onToggleMedicineItem(item.id)}
                    className="flex items-center gap-2 text-left text-[var(--text-primary)]"
                  >
                    <span className="text-[10px] font-bold text-rose-400">#{idx + 1}</span>
                    <span>{item.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMedicineItem(item.id)}
                    className="text-[var(--text-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
};

interface QueueRowProps {
  item: QueueItem;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onToggle: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}

const QueueRow: React.FC<QueueRowProps> = ({
  item,
  index,
  isFirst,
  isLast,
  onToggle,
  onMoveUp,
  onMoveDown,
  onDelete,
}) => (
  <div
    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs ${
      isFirst
        ? 'bg-sky-500/10 ring-1 ring-sky-500/35'
        : 'bg-[var(--bg-canvas)]'
    }`}
  >
    <button
      type="button"
      onClick={onToggle}
      className="flex min-w-0 flex-1 items-center gap-2 text-left"
    >
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
          isFirst
            ? 'bg-sky-500/20 text-sky-300'
            : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
        }`}
      >
        #{index + 1}
      </span>
      <span className="truncate font-medium text-[var(--text-primary)]">
        {item.title}
      </span>
    </button>
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        disabled={isFirst}
        onClick={onMoveUp}
        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
        aria-label="Move up"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={isLast}
        onClick={onMoveDown}
        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
        aria-label="Move down"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400"
        aria-label="Delete"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
);
