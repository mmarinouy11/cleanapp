import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { TaskCard } from '@/components/TaskCard';
import {
  generatePlan,
  getTaskStatus,
  PLAN_CAPACITY_MINUTES,
} from '@/lib/planGenerator';
import {
  getTaskHistory,
  getTasks,
  saveSession,
  saveTaskHistory,
} from '@/storage/storage';
import type { Session, Task, TaskHistory } from '@/types';

function todayDateIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function newSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export default function Plan() {
  const navigate = useNavigate();

  const [history, setHistory] = useState<TaskHistory[]>([]);
  const [plan, setPlan] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkedTasks, setCheckedTasks] = useState(() => new Set<string>());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [h, merged] = await Promise.all([
          getTaskHistory(),
          getTasks(),
        ]);
        if (cancelled) return;
        setHistory(h);
        const today = new Date();
        const generated = generatePlan(merged, h, today, PLAN_CAPACITY_MINUTES);
        setPlan(generated);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const completedCount = useMemo(() => {
    let n = 0;
    for (const t of plan) {
      if (checkedTasks.has(t.id)) n += 1;
    }
    return n;
  }, [plan, checkedTasks]);

  const progress =
    plan.length === 0 ? 0 : Math.min(1, completedCount / plan.length);

  const toggleTask = useCallback((taskId: string) => {
    setCheckedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }, []);

  const finalizeVisit = useCallback(async () => {
    if (checkedTasks.size === 0 || plan.length === 0 || saving) return;

    setSaving(true);
    try {
      const dateIso = todayDateIso();
      const completedTaskIds = plan
        .filter((t) => checkedTasks.has(t.id))
        .map((t) => t.id);

      const session: Session = {
        id: newSessionId(),
        date: dateIso,
        plannedTaskIds: plan.map((t) => t.id),
        completedTaskIds,
      };

      await saveSession(session);

      const historySnapshot = await getTaskHistory();
      const byId = new Map(historySnapshot.map((h) => [h.taskId, h]));
      for (const taskId of completedTaskIds) {
        byId.set(taskId, { taskId, lastCompletedDate: dateIso });
      }
      await saveTaskHistory(Array.from(byId.values()));

      setCheckedTasks(new Set());
      navigate('/', { replace: true });
    } catch {
      window.alert('No se pudo guardar la visita. Revisá la conexión e intentá de nuevo.');
    } finally {
      setSaving(false);
    }
  }, [checkedTasks, plan, navigate, saving]);

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-100 px-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-neutral-200 border-t-[#22C55E]" />
        <p className="mt-4 text-base text-neutral-500">Preparando tu plan…</p>
      </div>
    );
  }

  if (plan.length === 0) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-100 px-6 text-center">
        <p className="mb-4 text-[56px] leading-none" aria-hidden>
          🎉
        </p>
        <p className="text-xl font-bold leading-relaxed text-neutral-900">
          ¡Todo al día! No hay tareas urgentes para hoy
        </p>
        <Link
          to="/"
          className="mt-8 text-[17px] font-semibold text-blue-800 underline"
        >
          Volver al inicio
        </Link>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh bg-neutral-100 pb-28">
      <div className="px-5 pb-6 pt-4">
        <Link
          to="/"
          className="mb-3 inline-block text-base font-semibold text-blue-800"
        >
          ← Inicio
        </Link>
        <p className="text-[22px] font-bold text-neutral-900">
          {plan.length} tareas · 4 hs estimadas
        </p>

        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-neutral-300">
          <div
            className="h-full rounded-full bg-[#22C55E] transition-[width] duration-150"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <p className="mt-2 text-[15px] font-semibold text-neutral-700">
          {completedCount} de {plan.length} completadas
        </p>

        <div className="mt-5">
          {plan.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              isChecked={checkedTasks.has(task.id)}
              onToggle={() => toggleTask(task.id)}
              status={getTaskStatus(task, history)}
            />
          ))}
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 flex justify-center bg-white/95 backdrop-blur-sm">
        <div className="w-full max-w-[480px] border-t border-neutral-300 px-5 py-3">
          <button
            type="button"
            className={`flex min-h-[52px] w-full items-center justify-center rounded-[14px] text-lg font-bold text-white ${
              checkedTasks.size === 0 || saving
                ? 'bg-emerald-300'
                : 'bg-[#22C55E] active:bg-emerald-700'
            }`}
            onClick={() => void finalizeVisit()}
            disabled={checkedTasks.size === 0 || saving}
            aria-label="Finalizar visita"
          >
            {saving ? (
              <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              'Finalizar visita'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
