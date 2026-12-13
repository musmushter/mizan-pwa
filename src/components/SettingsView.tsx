import React, { useRef, useState } from 'react';
import {
  Download,
  Moon,
  Plus,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppSettings, HabitGroup, MizanState } from '../types';
import { DAY_NAMES_SHORT } from '../domain/defaults';
import { computeConsistency } from '../domain/logic';
import { exportStateJson, parseImportedState } from '../storage/db';

interface SettingsViewProps {
  state: MizanState;
  todayYmd: string;
  storagePersisted: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddHabit: (label: string, group: HabitGroup) => void;
  onToggleHabitPriority: (id: string) => void;
  onDeleteHabit: (id: string) => void;
  onImportState: (imported: MizanState) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  todayYmd,
  storagePersisted,
  onUpdateSettings,
  onAddHabit,
  onToggleHabitPriority,
  onDeleteHabit,
  onImportState,
}) => {
  const [newHabitLabel, setNewHabitLabel] = useState('');
  const [newHabitGroup, setNewHabitGroup] = useState<HabitGroup>('morning');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const c7 = computeConsistency(state, todayYmd, 7);
  const c30 = computeConsistency(state, todayYmd, 30);

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitLabel.trim()) return;
    onAddHabit(newHabitLabel.trim(), newHabitGroup);
    setNewHabitLabel('');
  };

  const handleExport = () => {
    const json = exportStateJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mizan-backup-${todayYmd}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseImportedState(text);
      onImportState(restored);
      setImportMessage('Backup restored cleanly.');
    } catch {
      setImportMessage('Could not read backup file. Make sure it is a Mizan JSON export.');
    } finally {
      e.target.value = '';
    }
  };

  const toggleCourseDay = (dow: number) => {
    const current = state.settings.germanCourseDays;
    const next = current.includes(dow)
      ? current.filter((d) => d !== dow)
      : [...current, dow].sort((a, b) => a - b);
    onUpdateSettings({ germanCourseDays: next });
  };

  return (
    <div className="space-y-4 pb-10">
      <header className="pt-1">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Customize & Backup
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
      </header>

      {/* Rolling Consistency Overview */}
      <section className="card-surface rounded-2xl p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Rolling Consistency (No Streaks)
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5 tabular-nums">
          <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
            <div className="text-[11px] text-[var(--text-muted)]">
              7-Day{c7.activeDaysCounted < 7 ? ` (${c7.activeDaysCounted}d)` : ''}
            </div>
            <div className="mt-0.5 text-2xl font-bold text-emerald-400">
              {c7.overallPct}%
            </div>
            <div className="mt-1.5 space-y-0.5 text-[11px] text-[var(--text-secondary)]">
              <div className="flex justify-between">
                <span>Prayers</span>
                <span>{c7.prayersPct}%</span>
              </div>
              <div className="flex justify-between">
                <span>Habits</span>
                <span>{c7.habitsPct}%</span>
              </div>
              <div className="flex justify-between">
                <span>German</span>
                <span>{c7.germanPct}%</span>
              </div>
              <div className="flex justify-between">
                <span>Gym</span>
                <span>{c7.gymPct}%</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
            <div className="text-[11px] text-[var(--text-muted)]">
              30-Day{c30.activeDaysCounted < 30 ? ` (${c30.activeDaysCounted}d)` : ''}
            </div>
            <div className="mt-0.5 text-2xl font-bold text-sky-400">
              {c30.overallPct}%
            </div>
            <div className="mt-1.5 space-y-0.5 text-[11px] text-[var(--text-secondary)]">
              <div className="flex justify-between">
                <span>Prayers</span>
                <span>{c30.prayersPct}%</span>
              </div>
              <div className="flex justify-between">
                <span>Habits</span>
                <span>{c30.habitsPct}%</span>
              </div>
              <div className="flex justify-between">
                <span>German</span>
                <span>{c30.germanPct}%</span>
              </div>
              <div className="flex justify-between">
                <span>Gym</span>
                <span>{c30.gymPct}%</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Schedule & Rollover */}
      <section className="card-surface space-y-3.5 rounded-2xl p-4 text-xs">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Schedule & Rollover
        </h2>

        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-medium text-[var(--text-primary)]">Day Rollover Hour</div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Before this hour still counts toward yesterday
            </div>
          </div>
          <select
            value={state.settings.rolloverHour}
            onChange={(e) =>
              onUpdateSettings({ rolloverHour: parseInt(e.target.value, 10) })
            }
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
              <option key={h} value={h}>
                {h === 0 ? '12:00 AM' : `${h}:00 AM`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1.5 font-medium text-[var(--text-primary)]">
            German Course Days
          </div>
          <div className="grid grid-cols-7 gap-1">
            {DAY_NAMES_SHORT.map((name, dow) => {
              const active = state.settings.germanCourseDays.includes(dow);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggleCourseDay(dow)}
                  className={`rounded-lg py-2 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/50'
                      : 'pill-surface text-[var(--text-muted)]'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-xl bg-[var(--bg-canvas)] p-2.5">
            <div className="text-[10px] text-[var(--text-muted)]">Gym / week</div>
            <select
              value={state.settings.gymWeeklyGoal}
              onChange={(e) =>
                onUpdateSettings({ gymWeeklyGoal: parseInt(e.target.value, 10) })
              }
              className="mt-1 w-full bg-transparent text-sm font-semibold text-[var(--text-primary)] outline-none"
            >
              {[2, 3, 4, 5].map((n) => (
                <option key={n} value={n} className="bg-[#141922]">
                  {n} days
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl bg-[var(--bg-canvas)] p-2.5">
            <div className="text-[10px] text-[var(--text-muted)]">Weight unit</div>
            <select
              value={state.settings.weightUnit}
              onChange={(e) =>
                onUpdateSettings({ weightUnit: e.target.value as 'kg' | 'lb' })
              }
              className="mt-1 w-full bg-transparent text-sm font-semibold text-[var(--text-primary)] outline-none"
            >
              <option value="kg" className="bg-[#141922]">kg</option>
              <option value="lb" className="bg-[#141922]">lb</option>
            </select>
          </div>

          <div className="rounded-xl bg-[var(--bg-canvas)] p-2.5">
            <div className="text-[10px] text-[var(--text-muted)]">Rest timer</div>
            <select
              value={state.settings.defaultRestSeconds}
              onChange={(e) =>
                onUpdateSettings({ defaultRestSeconds: parseInt(e.target.value, 10) })
              }
              className="mt-1 w-full bg-transparent text-sm font-semibold text-[var(--text-primary)] outline-none"
            >
              {[60, 75, 90, 120].map((s) => (
                <option key={s} value={s} className="bg-[#141922]">
                  {s}s
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Daily Habits Editor */}
      <section className="card-surface space-y-3 rounded-2xl p-4 text-xs">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Daily Habits
        </h2>

        <form onSubmit={handleAddHabit} className="flex gap-1.5">
          <input
            type="text"
            value={newHabitLabel}
            onChange={(e) => setNewHabitLabel(e.target.value)}
            placeholder="New habit (e.g. Floss, Creatine)..."
            className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <select
            value={newHabitGroup}
            onChange={(e) => setNewHabitGroup(e.target.value as HabitGroup)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="morning">AM</option>
            <option value="night">PM</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center rounded-xl bg-emerald-500 px-3 py-2 font-semibold text-slate-950"
            aria-label="Add habit"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        <div className="space-y-1.5">
          {state.habits.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between rounded-xl bg-[var(--bg-canvas)] px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="rounded bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--text-muted)]">
                  {h.group === 'morning' ? 'AM' : 'PM'}
                </span>
                <span className="font-medium text-[var(--text-primary)]">{h.label}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onToggleHabitPriority(h.id)}
                  className={`rounded p-1.5 ${
                    h.priority
                      ? 'text-amber-400'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                  title="Toggle subtle highlight (e.g. for Meds)"
                >
                  <Star className={`h-3.5 w-3.5 ${h.priority ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteHabit(h.id)}
                  className="rounded p-1.5 text-[var(--text-muted)] hover:text-rose-400"
                  aria-label="Delete habit"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Appearance & Modules */}
      <section className="card-surface space-y-3 rounded-2xl p-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-[var(--text-primary)]">Theme</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-medium ${
                state.settings.theme === 'dark'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                  : 'pill-surface text-[var(--text-secondary)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-medium ${
                state.settings.theme === 'light'
                  ? 'bg-emerald-500/20 text-emerald-600 ring-1 ring-emerald-500/50'
                  : 'pill-surface text-[var(--text-secondary)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
          </div>
        </div>
      </section>

      {/* Local Data & Backup */}
      <section className="card-surface space-y-3 rounded-2xl p-4 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Local Data & Backup
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{storagePersisted ? 'Protected' : 'Local IndexedDB'}</span>
          </span>
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          All data stays 100% offline on this device. Export a JSON snapshot anytime for peace of mind or moving phones.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="pill-surface flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-semibold text-[var(--text-primary)] active:scale-95"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="pill-surface flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-semibold text-[var(--text-primary)] active:scale-95"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {importMessage && (
          <p className="rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-[11px] text-emerald-400">
            {importMessage}
          </p>
        )}
      </section>
    </div>
  );
};
