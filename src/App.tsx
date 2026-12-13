import React, { useEffect, useState } from 'react';
import { CheckSquare, Dumbbell, ListTodo, Settings } from 'lucide-react';
import type {
  AppSettings,
  EffortLevel,
  GymActiveDraft,
  GymWorkoutTemplate,
  HabitGroup,
  MizanState,
  PrayerKey,
  WorkoutId,
} from './types';
import { createDefaultState, createEmptyDailyRecord } from './domain/defaults';
import { getLogicalDate, getQuranStatus } from './domain/logic';
import { loadState, requestPersistentStorage, saveState } from './storage/db';
import { TodayView } from './components/TodayView';
import { GymView } from './components/GymView';
import { QueuesView } from './components/QueuesView';
import { SettingsView } from './components/SettingsView';

type TabKey = 'today' | 'gym' | 'queues' | 'settings';

export function App() {
  const [state, setState] = useState<MizanState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [storagePersisted, setStoragePersisted] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [now, setNow] = useState<Date>(() => new Date());

  // Hydrate from IndexedDB / localStorage
  useEffect(() => {
    let active = true;
    loadState().then((loaded) => {
      if (!active) return;
      setState(loaded);
      setHydrated(true);
    });
    requestPersistentStorage().then((ok) => {
      if (active) setStoragePersisted(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes locally after hydration
  useEffect(() => {
    if (!hydrated) return;
    void saveState(state);
  }, [state, hydrated]);

  // Apply theme class
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
  }, [state.settings.theme]);

  // Tick every 30s so crossing 5:00 AM rolls the day cleanly even if app stays open
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const todayYmd = getLogicalDate(now, state.settings.rolloverHour);

  const mutateDaily = (updater: (rec: ReturnType<typeof createEmptyDailyRecord>) => ReturnType<typeof createEmptyDailyRecord>) => {
    setState((prev) => {
      const existing = prev.daily[todayYmd] ?? createEmptyDailyRecord(todayYmd);
      return {
        ...prev,
        daily: {
          ...prev.daily,
          [todayYmd]: updater(existing),
        },
      };
    });
  };

  const handleTogglePrayer = (key: PrayerKey) => {
    mutateDaily((rec) => ({
      ...rec,
      prayers: { ...rec.prayers, [key]: !rec.prayers[key] },
    }));
  };

  const handleToggleHabit = (habitId: string) => {
    mutateDaily((rec) => ({
      ...rec,
      habits: { ...rec.habits, [habitId]: !rec.habits[habitId] },
    }));
  };

  const handleUpdateQuran = (updater: (q: MizanState['quran']) => MizanState['quran']) => {
    setState((prev) => ({
      ...prev,
      quran: updater(prev.quran),
    }));
  };

  const handleFinishQuranCycle = (nextDate: string) => {
    setState((prev) => {
      const status = getQuranStatus(prev.quran, todayYmd);
      const archiveEntry = {
        id: prev.quran.id,
        label: prev.quran.label.trim(),
        completedDate: todayYmd,
        newDone: status.isNewMemorized,
        reviewsDone: status.reviewsDone,
        oldDoneCount: status.oldDoneCount,
        oldTotal: status.oldTotal,
      };
      return {
        ...prev,
        quranHistory: [archiveEntry, ...prev.quranHistory].slice(0, 60),
        quran: {
          id: `qc-${Date.now()}`,
          label: '',
          nextRecitationDate: nextDate,
          splitNewInTwo: prev.quran.splitNewInTwo,
          newMemorized: false,
          newPart1: false,
          newPart2: false,
          newReview1: false,
          newReview2: false,
          oldCount: prev.quran.oldCount,
          oldDone: Array.from({ length: prev.quran.oldCount }, () => false),
          startedAt: todayYmd,
        },
      };
    });
  };

  const handleUpdateQuranOldCount = (count: number) => {
    setState((prev) => ({
      ...prev,
      quran: {
        ...prev.quran,
        oldCount: count,
        oldDone: Array.from({ length: count }, (_, i) => Boolean(prev.quran.oldDone[i])),
      },
    }));
  };

  const handleSetGermanEffort = (effort: EffortLevel) => {
    mutateDaily((rec) => ({ ...rec, germanEffort: effort }));
  };

  const handleUpdateGermanHomework = (text: string) => {
    setState((prev) => ({
      ...prev,
      german: {
        ...prev.german,
        homework: text,
        homeworkDone: text.trim() === '' ? false : prev.german.homeworkDone,
        homeworkUpdatedDate: todayYmd,
      },
    }));
  };

  const handleToggleGermanHomeworkDone = () => {
    setState((prev) => ({
      ...prev,
      german: { ...prev.german, homeworkDone: !prev.german.homeworkDone },
    }));
  };

  const handleClearGermanHomework = () => {
    setState((prev) => ({
      ...prev,
      german: { ...prev.german, homework: '', homeworkDone: false },
    }));
  };

  const handleAddGermanItem = (title: string) => {
    setState((prev) => ({
      ...prev,
      german: {
        ...prev.german,
        queue: [
          ...prev.german.queue,
          { id: `gq-${Date.now()}`, title, done: false, createdAt: todayYmd },
        ],
      },
    }));
  };

  const handleToggleGermanItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      german: {
        ...prev.german,
        queue: prev.german.queue.map((q) =>
          q.id === id
            ? { ...q, done: !q.done, completedAt: !q.done ? todayYmd : undefined }
            : q,
        ),
      },
    }));
  };

  const handleMoveGermanItem = (id: string, dir: -1 | 1) => {
    setState((prev) => {
      const open = prev.german.queue.filter((q) => !q.done);
      const done = prev.german.queue.filter((q) => q.done);
      const idx = open.findIndex((q) => q.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= open.length) return prev;
      const reordered = [...open];
      [reordered[idx], reordered[target]] = [reordered[target], reordered[idx]];
      return {
        ...prev,
        german: { ...prev.german, queue: [...reordered, ...done] },
      };
    });
  };

  const handleDeleteGermanItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      german: {
        ...prev.german,
        queue: prev.german.queue.filter((q) => q.id !== id),
      },
    }));
  };

  const handleClearDoneGerman = () => {
    setState((prev) => ({
      ...prev,
      german: {
        ...prev.german,
        queue: prev.german.queue.filter((q) => !q.done),
      },
    }));
  };

  const handleSetMedicineEffort = (effort: EffortLevel) => {
    mutateDaily((rec) => ({ ...rec, medicineEffort: effort }));
  };

  const handleAddMedicineItem = (title: string) => {
    setState((prev) => ({
      ...prev,
      medicine: {
        queue: [
          ...prev.medicine.queue,
          { id: `mq-${Date.now()}`, title, done: false, createdAt: todayYmd },
        ],
      },
    }));
  };

  const handleToggleMedicineItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      medicine: {
        queue: prev.medicine.queue.map((q) =>
          q.id === id
            ? { ...q, done: !q.done, completedAt: !q.done ? todayYmd : undefined }
            : q,
        ),
      },
    }));
  };

  const handleDeleteMedicineItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      medicine: {
        queue: prev.medicine.queue.filter((q) => q.id !== id),
      },
    }));
  };

  const handleStartDraft = (draft: GymActiveDraft) => {
    setState((prev) => ({ ...prev, gymDraft: draft }));
  };

  const handleUpdateDraft = (updater: (d: GymActiveDraft) => GymActiveDraft) => {
    setState((prev) => (prev.gymDraft ? { ...prev, gymDraft: updater(prev.gymDraft) } : prev));
  };

  const handleDiscardDraft = () => {
    setState((prev) => ({ ...prev, gymDraft: null }));
  };

  const handleFinishDraft = () => {
    setState((prev) => {
      if (!prev.gymDraft) return prev;
      const completedSession = {
        id: `gs-${Date.now()}`,
        date: prev.gymDraft.date,
        workoutId: prev.gymDraft.workoutId,
        startedAt: prev.gymDraft.startedAt,
        completedAt: Date.now(),
        exercises: prev.gymDraft.exercises,
        notes: prev.gymDraft.notes || undefined,
      };
      const nextWorkout: WorkoutId = prev.gymDraft.workoutId === 'A' ? 'B' : 'A';
      return {
        ...prev,
        gymSessions: [completedSession, ...prev.gymSessions],
        gymNextWorkout: nextWorkout,
        gymDraft: null,
      };
    });
  };

  const handleUpdateTemplate = (workoutId: WorkoutId, template: GymWorkoutTemplate) => {
    setState((prev) => ({
      ...prev,
      gymTemplates: {
        ...prev.gymTemplates,
        [workoutId]: template,
      },
    }));
  };

  const handleDeleteSession = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      gymSessions: prev.gymSessions.filter((s) => s.id !== sessionId),
    }));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleAddHabit = (label: string, group: HabitGroup) => {
    setState((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        { id: `hab-${Date.now()}`, label, group, active: true },
      ],
    }));
  };

  const handleToggleHabitPriority = (id: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, priority: !h.priority } : h)),
    }));
  };

  const handleDeleteHabit = (id: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
    }));
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <main className="safe-top mx-auto max-w-md px-4 pb-24 pt-3">
        {activeTab === 'today' && (
          <TodayView
            state={state}
            todayYmd={todayYmd}
            now={now}
            onTogglePrayer={handleTogglePrayer}
            onToggleHabit={handleToggleHabit}
            onUpdateQuran={handleUpdateQuran}
            onFinishQuranCycle={handleFinishQuranCycle}
            onSetGermanEffort={handleSetGermanEffort}
            onUpdateGermanHomework={handleUpdateGermanHomework}
            onToggleGermanHomeworkDone={handleToggleGermanHomeworkDone}
            onCompleteGermanQueueItem={handleToggleGermanItem}
            onSetMedicineEffort={handleSetMedicineEffort}
            onCompleteMedicineQueueItem={handleToggleMedicineItem}
            onGoToGym={() => setActiveTab('gym')}
            onGoToQueues={() => setActiveTab('queues')}
          />
        )}

        {activeTab === 'gym' && (
          <GymView
            state={state}
            todayYmd={todayYmd}
            onStartDraft={handleStartDraft}
            onUpdateDraft={handleUpdateDraft}
            onDiscardDraft={handleDiscardDraft}
            onFinishDraft={handleFinishDraft}
            onUpdateTemplate={handleUpdateTemplate}
            onToggleOptionalFinishers={() =>
              handleUpdateSettings({
                gymOptionalFinishers: !state.settings.gymOptionalFinishers,
              })
            }
            onDeleteSession={handleDeleteSession}
          />
        )}

        {activeTab === 'queues' && (
          <QueuesView
            state={state}
            todayYmd={todayYmd}
            onUpdateGermanHomework={handleUpdateGermanHomework}
            onToggleGermanHomeworkDone={handleToggleGermanHomeworkDone}
            onClearGermanHomework={handleClearGermanHomework}
            onAddGermanItem={handleAddGermanItem}
            onToggleGermanItem={handleToggleGermanItem}
            onMoveGermanItem={handleMoveGermanItem}
            onDeleteGermanItem={handleDeleteGermanItem}
            onClearDoneGerman={handleClearDoneGerman}
            onUpdateQuranOldCount={handleUpdateQuranOldCount}
            onToggleMedicineEnabled={() =>
              handleUpdateSettings({ medicineEnabled: !state.settings.medicineEnabled })
            }
            onAddMedicineItem={handleAddMedicineItem}
            onToggleMedicineItem={handleToggleMedicineItem}
            onDeleteMedicineItem={handleDeleteMedicineItem}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            state={state}
            todayYmd={todayYmd}
            storagePersisted={storagePersisted}
            onUpdateSettings={handleUpdateSettings}
            onAddHabit={handleAddHabit}
            onToggleHabitPriority={handleToggleHabitPriority}
            onDeleteHabit={handleDeleteHabit}
            onImportState={(imported) => setState(imported)}
          />
        )}
      </main>

      {/* Bottom Tab Navigation */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
          <NavButton
            label="Today"
            icon={<CheckSquare className="h-5 w-5" />}
            active={activeTab === 'today'}
            onClick={() => setActiveTab('today')}
          />
          <NavButton
            label="Gym"
            icon={<Dumbbell className="h-5 w-5" />}
            active={activeTab === 'gym'}
            badge={Boolean(state.gymDraft)}
            onClick={() => setActiveTab('gym')}
          />
          <NavButton
            label="Queues"
            icon={<ListTodo className="h-5 w-5" />}
            active={activeTab === 'queues'}
            onClick={() => setActiveTab('queues')}
          />
          <NavButton
            label="Settings"
            icon={<Settings className="h-5 w-5" />}
            active={activeTab === 'settings'}
            onClick={() => setActiveTab('settings')}
          />
        </div>
      </nav>
    </div>
  );
}

interface NavButtonProps {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  badge?: boolean;
  onClick: () => void;
}

const NavButton: React.FC<NavButtonProps> = ({ label, icon, active, badge, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${
      active ? 'text-emerald-400' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
    }`}
  >
    <span className="relative">
      {icon}
      {badge && (
        <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-amber-400" />
      )}
    </span>
    <span>{label}</span>
  </button>
);

export default App;
