import type { Task, TaskHistory } from '@/types';

/** Capacidad máxima por visita (4 h). La suma de `durationMinutes` del plan nunca la supera. */
export const PLAN_CAPACITY_MINUTES = 240;

export type TaskStatus = 'overdue' | 'due' | 'upcoming' | 'ok';

function startOfLocalDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function daysSinceLastDone(lastCompletedIso: string, today: Date): number {
  const last = new Date(lastCompletedIso);
  if (Number.isNaN(last.getTime())) {
    return Number.POSITIVE_INFINITY;
  }
  const diffMs = startOfLocalDay(today) - startOfLocalDay(last);
  return Math.max(0, Math.floor(diffMs / 86_400_000));
}

function urgencyScore(task: Task, history: TaskHistory[], today: Date): number {
  if (task.frequencyDays === 0) {
    return 9999;
  }
  const entry = history.find((h) => h.taskId === task.id);
  if (!entry) {
    return 9999;
  }
  const daysSince = daysSinceLastDone(entry.lastCompletedDate, today);
  return daysSince / task.frequencyDays;
}

export function generatePlan(
  tasks: Task[],
  history: TaskHistory[],
  today: Date,
  availableMinutes: number = PLAN_CAPACITY_MINUTES
): Task[] {
  const activeTasks = tasks.filter((t) => t.active !== false);
  const scored = activeTasks.map((task) => ({
    task,
    score: urgencyScore(task, history, today),
  }));

  const eligible = scored.filter((x) => x.score >= 0.5);
  eligible.sort((a, b) => b.score - a.score);

  const selected: Task[] = [];
  let usedMinutes = 0;
  for (const { task } of eligible) {
    const nextTotal = usedMinutes + task.durationMinutes;
    if (nextTotal > availableMinutes) {
      continue;
    }
    selected.push(task);
    usedMinutes = nextTotal;
    if (usedMinutes >= availableMinutes) {
      break;
    }
  }

  return selected;
}

export function getTaskStatus(task: Task, history: TaskHistory[]): TaskStatus {
  const score = urgencyScore(task, history, new Date());
  if (score > 1.2) {
    return 'overdue';
  }
  if (score >= 0.8) {
    return 'due';
  }
  if (score >= 0.5) {
    return 'upcoming';
  }
  return 'ok';
}
