import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { getSessions, getTaskHistory, getTasks } from '@/storage/storage';
import type { Session, Task, TaskHistory } from '@/types';

function formatVisitDateLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  const d = parts[2];
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  const weekday = date.toLocaleDateString('es', { weekday: 'long' });
  const month = date.toLocaleDateString('es', { month: 'long' });
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return `${cap(weekday)} ${d} de ${month}`;
}

function sessionSortKey(isoDate: string): number {
  const parts = isoDate.split('-').map(Number);
  const y = parts[0] ?? 0;
  const m = (parts[1] ?? 1) - 1;
  const d = parts[2] ?? 1;
  return new Date(y, m, d).getTime();
}

function startOfLocalDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function calendarDaysSince(isoDate: string, today: Date): number {
  const parts = isoDate.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  const day = parts[2];
  if (!y || !m || !day) return 0;
  const from = new Date(y, m - 1, day);
  const diff = startOfLocalDay(today) - startOfLocalDay(from);
  return Math.max(0, Math.floor(diff / 86_400_000));
}

function formatRelativeAgo(days: number): string {
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days < 7) return `Hace ${days} días`;
  if (days < 30) {
    const w = Math.floor(days / 7);
    return w === 1 ? 'Hace 1 semana' : `Hace ${w} semanas`;
  }
  if (days < 365) {
    const mo = Math.floor(days / 30);
    return mo === 1 ? 'Hace 1 mes' : `Hace ${mo} meses`;
  }
  const y = Math.floor(days / 365);
  return y === 1 ? 'Hace 1 año' : `Hace ${y} años`;
}

export default function History() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [taskHistory, setTaskHistory] = useState<TaskHistory[]>([]);
  const [mergedTasks, setMergedTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState(() => new Set<string>());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, h, merged] = await Promise.all([
        getSessions(),
        getTaskHistory(),
        getTasks(),
      ]);
      setSessions(s);
      setTaskHistory(h);
      setMergedTasks(merged);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const taskById = useMemo(
    () => new Map(mergedTasks.map((t) => [t.id, t])),
    [mergedTasks]
  );

  const sortedSessions = useMemo(() => {
    return [...sessions].sort(
      (a, b) => sessionSortKey(b.date) - sessionSortKey(a.date)
    );
  }, [sessions]);

  const lastDoneRows = useMemo(() => {
    const today = new Date();
    const historyByTask = new Map(taskHistory.map((h) => [h.taskId, h]));

    const rows = mergedTasks.map((task) => {
      const entry = historyByTask.get(task.id);
      const daysSince = entry
        ? calendarDaysSince(entry.lastCompletedDate, today)
        : Number.POSITIVE_INFINITY;
      return {
        task,
        daysSince,
        label: entry ? formatRelativeAgo(daysSince) : 'Sin registro',
      };
    });

    rows.sort((a, b) => {
      const da = a.daysSince;
      const db = b.daysSince;
      if (da !== db) {
        if (da === Number.POSITIVE_INFINITY) return -1;
        if (db === Number.POSITIVE_INFINITY) return 1;
        return db - da;
      }
      return a.task.name.localeCompare(b.task.name, 'es');
    });

    return rows;
  }, [taskHistory, mergedTasks]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-100 px-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-neutral-200 border-t-[#22C55E]" />
        <p className="mt-3.5 text-base text-neutral-500">Cargando historial…</p>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-100 px-7 text-center">
        <p className="mb-4 text-5xl" aria-hidden>
          📋
        </p>
        <h1 className="text-[22px] font-bold text-neutral-900">
          No hay visitas todavía
        </h1>
        <p className="mt-3 text-base leading-relaxed text-neutral-500">
          Cuando finalices una visita desde el plan del día, aparecerá acá el
          resumen de lo que hiciste.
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
    <div className="min-h-dvh bg-neutral-100 px-5 pb-8 pt-4">
      <Link
        to="/"
        className="mb-4 inline-block text-base font-semibold text-blue-800"
      >
        ← Inicio
      </Link>

      {sortedSessions.map((session) => {
        const planned = session.plannedTaskIds.length;
        const done = session.completedTaskIds.length;
        const expanded = expandedIds.has(session.id);
        const completedNames = session.completedTaskIds
          .map((id) => taskById.get(id)?.name ?? id)
          .filter(Boolean);

        return (
          <div
            key={session.id}
            className="mb-3 overflow-hidden rounded-[14px] border border-neutral-200 bg-white"
          >
            <button
              type="button"
              className="flex w-full items-center gap-2 px-4 py-4 text-left active:bg-neutral-100"
              onClick={() => toggleExpanded(session.id)}
              aria-expanded={expanded}
              aria-label={`Visita del ${formatVisitDateLabel(session.date)}, ${done} de ${planned} tareas`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold text-neutral-900">
                  {formatVisitDateLabel(session.date)}
                </p>
                <p className="mt-1 text-[15px] font-semibold text-neutral-500">
                  {done} de {planned} tareas
                </p>
              </div>
              <span className="text-neutral-500" aria-hidden>
                {expanded ? '▲' : '▼'}
              </span>
            </button>

            {expanded ? (
              <div className="border-t border-neutral-200 px-4 pb-4">
                {completedNames.length === 0 ? (
                  <p className="mt-3 text-[15px] italic text-neutral-400">
                    No se registraron tareas completadas.
                  </p>
                ) : (
                  <>
                    <p className="mb-2 mt-3 text-[13px] font-bold uppercase tracking-wide text-neutral-400">
                      Completadas
                    </p>
                    {completedNames.map((name, idx) => (
                      <div
                        key={`${session.id}-${idx}`}
                        className="mb-2 flex items-start gap-2"
                      >
                        <span className="mt-0.5 text-[15px] font-bold text-[#22C55E]">
                          ✓
                        </span>
                        <span className="flex-1 text-base leading-snug text-neutral-900">
                          {name}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            ) : null}
          </div>
        );
      })}

      <div className="mt-2 pb-2 pt-2">
        <h2 className="text-xl font-bold text-neutral-900">
          Última vez por tarea
        </h2>
        <p className="mb-4 mt-1.5 text-sm leading-relaxed text-neutral-500">
          Ordenadas por las que llevan más tiempo sin hacerse.
        </p>
        {lastDoneRows.map(({ task, label }) => (
          <div
            key={task.id}
            className="mb-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-3.5"
          >
            <p className="text-base font-semibold leading-snug text-neutral-900">
              {task.name}
            </p>
            <p
              className={`mt-1.5 text-[15px] font-semibold ${
                label === 'Sin registro' ? 'text-orange-600' : 'text-[#22C55E]'
              }`}
            >
              {label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
