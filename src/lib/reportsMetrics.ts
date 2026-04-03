import { TASKS_SEED } from '@/data/tasks';
import type { Session } from '@/types';

const seedById = new Map(TASKS_SEED.map((t) => [t.id, t]));

export function getSeedTaskMeta(taskId: string): {
  name: string;
  durationMinutes: number;
  frequencyDays: number;
} {
  const t = seedById.get(taskId);
  if (t) {
    return {
      name: t.name,
      durationMinutes: t.durationMinutes,
      frequencyDays: t.frequencyDays,
    };
  }
  return {
    name: `Tarea ${taskId}`,
    durationMinutes: 30,
    frequencyDays: 7,
  };
}

export function freqBadgeLabel(days: number): string {
  if (days === 0) return 'Siempre';
  if (days === 7) return 'Semanal';
  if (days === 14) return 'Quincenal';
  if (days === 30) return 'Mensual';
  return `${days} días`;
}

export function freqBadgeClass(days: number): string {
  if (days === 0) return 'bg-neutral-200 text-neutral-700';
  if (days === 7) return 'bg-emerald-100 text-emerald-900';
  if (days === 14) return 'bg-amber-100 text-amber-900';
  if (days === 30) return 'bg-sky-100 text-sky-900';
  return 'bg-violet-100 text-violet-900';
}

function parseIsoDate(iso: string): Date {
  const parts = iso.split('-').map(Number);
  const y = parts[0] ?? 0;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(y, m - 1, d);
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Lunes de la semana calendario (es-AR) que contiene `iso`. */
export function mondayKeyOf(iso: string): string {
  const d = parseIsoDate(iso);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toIsoDate(d);
}

function prevWeekMonday(mondayIso: string): string {
  const d = parseIsoDate(mondayIso);
  d.setDate(d.getDate() - 7);
  return toIsoDate(d);
}

/** Semanas consecutivas con al menos 1 visita, desde la semana más reciente con actividad. */
export function computeWeekStreak(sessions: Session[]): number {
  const planned = sessions.filter((s) => s.plannedTaskIds.length > 0);
  if (planned.length === 0) return 0;

  const weekKeys = new Set<string>();
  for (const s of planned) {
    weekKeys.add(mondayKeyOf(s.date));
  }

  const sortedDesc = [...weekKeys].sort((a, b) => b.localeCompare(a));
  const newest = sortedDesc[0];
  if (!newest) return 0;

  let streak = 0;
  let cursor = newest;
  while (weekKeys.has(cursor)) {
    streak += 1;
    cursor = prevWeekMonday(cursor);
  }
  return streak;
}

export type VisitDetail = {
  session: Session;
  pct: number;
  plannedMinutes: number;
  completedMinutes: number;
  completedTaskIds: string[];
  skippedTaskIds: string[];
};

function barColor(pct: number): string {
  if (pct >= 90) return '#22C55E';
  if (pct >= 70) return '#EAB308';
  return '#EF4444';
}

export type BarPoint = {
  date: string;
  label: string;
  pct: number;
  fill: string;
};

export type SkippedRow = {
  taskId: string;
  name: string;
  count: number;
  frequencyDays: number;
};

export function buildReportsFromSessions(sessions: Session[]): {
  visits: VisitDetail[];
  totalVisits: number;
  avgPct: number;
  avgCompletedMinutes: number;
  weekStreak: number;
  barData: BarPoint[];
  skippedTasks: SkippedRow[];
} {
  const valid = sessions.filter((s) => s.plannedTaskIds.length > 0);

  const visits: VisitDetail[] = [];
  const skipCount = new Map<string, number>();
  let sumPct = 0;
  let sumCompletedMin = 0;

  for (const s of valid) {
    const planned = s.plannedTaskIds;
    const completedSet = new Set(
      s.completedTaskIds.filter((id) => planned.includes(id))
    );
    const plannedN = planned.length;
    const completedN = completedSet.size;
    const pct = Math.round((100 * completedN) / plannedN);

    let plannedMinutes = 0;
    let completedMinutes = 0;
    const completedTaskIds: string[] = [];
    const skippedTaskIds: string[] = [];

    for (const id of planned) {
      const meta = getSeedTaskMeta(id);
      plannedMinutes += meta.durationMinutes;
      if (completedSet.has(id)) {
        completedMinutes += meta.durationMinutes;
        completedTaskIds.push(id);
      } else {
        skippedTaskIds.push(id);
        skipCount.set(id, (skipCount.get(id) ?? 0) + 1);
      }
    }

    sumPct += pct;
    sumCompletedMin += completedMinutes;

    visits.push({
      session: s,
      pct,
      plannedMinutes,
      completedMinutes,
      completedTaskIds,
      skippedTaskIds,
    });
  }

  const totalVisits = visits.length;
  const avgPct =
    totalVisits > 0 ? Math.round(sumPct / totalVisits) : 0;
  const avgCompletedMinutes =
    totalVisits > 0 ? Math.round(sumCompletedMin / totalVisits) : 0;

  const weekStreak = computeWeekStreak(valid);

  const sortedByDateAsc = [...visits].sort((a, b) =>
    a.session.date.localeCompare(b.session.date)
  );
  const barData: BarPoint[] = sortedByDateAsc.map((v) => {
    const [, m, d] = v.session.date.split('-');
    const label = `${d}/${m}`;
    return {
      date: v.session.date,
      label,
      pct: v.pct,
      fill: barColor(v.pct),
    };
  });

  const skippedTasks: SkippedRow[] = [...skipCount.entries()]
    .map(([taskId, count]) => {
      const meta = getSeedTaskMeta(taskId);
      return {
        taskId,
        name: meta.name,
        count,
        frequencyDays: meta.frequencyDays,
      };
    })
    .filter((r) => r.count >= 1)
    .sort((a, b) => b.count - a.count);

  return {
    visits,
    totalVisits,
    avgPct,
    avgCompletedMinutes,
    weekStreak,
    barData,
    skippedTasks,
  };
}

export function formatShortVisitDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  const weekday = date.toLocaleDateString('es', { weekday: 'short' });
  return `${weekday} ${d}/${m}`;
}
