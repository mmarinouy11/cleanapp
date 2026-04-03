import { TASKS_SEED } from '@/data/tasks';
import { supabase } from '@/lib/supabase';
import type { Session, Task, TaskHistory } from '@/types';

export const DEFAULT_PIN = '1903';
export const SETTINGS_ADMIN_PIN_KEY = 'admin_pin';

/** sessionStorage: acceso a panel admin en esta pestaña */
export const ADMIN_SESSION_KEY = 'cleanapp_admin_ok';

type TasksOverridePayload = {
  deletedSeedIds: string[];
  tasks: Task[];
};

type TaskOverrideRow = {
  id: string;
  name: string;
  notes: string | null;
  frequency_days: number;
  duration_minutes: number;
  active: boolean;
};

function normalizeTask(t: Task): Task {
  return {
    ...t,
    active: t.active !== false,
    notes: t.notes ?? '',
  };
}

function matchesSeedDefault(t: Task, seed: Task): boolean {
  return (
    t.name === seed.name &&
    (t.notes ?? '') === (seed.notes ?? '') &&
    t.frequencyDays === seed.frequencyDays &&
    t.durationMinutes === seed.durationMinutes &&
    t.active === true
  );
}

function mergeTasksWithSeed(
  seed: Task[],
  state: TasksOverridePayload | null
): Task[] {
  if (!state) {
    return seed.map((s) => normalizeTask({ ...s, active: s.active !== false }));
  }
  const deleted = new Set(state.deletedSeedIds ?? []);
  const userById = new Map(state.tasks.map((x) => [x.id, x]));
  const seedIds = new Set(seed.map((x) => x.id));
  const out: Task[] = [];

  for (const s of seed) {
    if (deleted.has(s.id)) continue;
    const u = userById.get(s.id);
    out.push(
      normalizeTask(
        u ? { ...s, ...u } : { ...s, active: s.active !== false }
      )
    );
  }
  for (const t of state.tasks) {
    if (!seedIds.has(t.id)) {
      out.push(normalizeTask(t));
    }
  }
  return out;
}

function taskToOverrideRow(t: Task): TaskOverrideRow {
  return {
    id: t.id,
    name: t.name,
    notes: t.notes ?? '',
    frequency_days: t.frequencyDays,
    duration_minutes: t.durationMinutes,
    active: t.active !== false,
  };
}

function overrideRowToTask(r: TaskOverrideRow): Task {
  return normalizeTask({
    id: r.id,
    name: r.name,
    notes: r.notes ?? '',
    frequencyDays: r.frequency_days,
    durationMinutes: r.duration_minutes,
    active: r.active,
  });
}

export async function getTaskHistory(): Promise<TaskHistory[]> {
  try {
    const { data, error } = await supabase
      .from('task_history')
      .select('task_id, last_completed_date');
    if (error) throw error;
    return (data ?? []).map((row) => ({
      taskId: row.task_id as string,
      lastCompletedDate: row.last_completed_date as string,
    }));
  } catch (e) {
    console.error('[storage] getTaskHistory', e);
    return [];
  }
}

export async function saveTaskHistory(history: TaskHistory[]): Promise<void> {
  try {
    const rows = history.map((h) => ({
      task_id: h.taskId,
      last_completed_date: h.lastCompletedDate,
    }));
    const { error } = await supabase.from('task_history').upsert(rows, {
      onConflict: 'task_id',
    });
    if (error) throw error;
  } catch (e) {
    console.error('[storage] saveTaskHistory', e);
    throw e;
  }
}

export async function getSessions(): Promise<Session[]> {
  try {
    const { data, error } = await supabase
      .from('sessions')
      .select('id, date, planned_task_ids, completed_task_ids')
      .order('date', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id as string,
      date: row.date as string,
      plannedTaskIds: row.planned_task_ids as string[],
      completedTaskIds: row.completed_task_ids as string[],
    }));
  } catch (e) {
    console.error('[storage] getSessions', e);
    return [];
  }
}

/** Sesiones con `date` entre fromIso y toIso (inclusive), formato YYYY-MM-DD. */
export async function getSessionsInDateRange(
  fromIso: string,
  toIso: string
): Promise<Session[]> {
  try {
    const { data, error } = await supabase
      .from('sessions')
      .select('id, date, planned_task_ids, completed_task_ids')
      .gte('date', fromIso)
      .lte('date', toIso)
      .order('date', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id as string,
      date: row.date as string,
      plannedTaskIds: row.planned_task_ids as string[],
      completedTaskIds: row.completed_task_ids as string[],
    }));
  } catch (e) {
    console.error('[storage] getSessionsInDateRange', e);
    return [];
  }
}

export async function saveSession(session: Session): Promise<void> {
  try {
    const { error } = await supabase.from('sessions').insert({
      id: session.id,
      date: session.date,
      planned_task_ids: session.plannedTaskIds,
      completed_task_ids: session.completedTaskIds,
    });
    if (error) throw error;
  } catch (e) {
    console.error('[storage] saveSession', e);
    throw e;
  }
}

async function fetchTasksOverridePayload(): Promise<TasksOverridePayload | null> {
  const { data: deletedRows, error: e1 } = await supabase
    .from('deleted_seed_tasks')
    .select('task_id');
  if (e1) throw e1;

  const { data: overrideRows, error: e2 } = await supabase
    .from('tasks_override')
    .select('id, name, notes, frequency_days, duration_minutes, active');
  if (e2) throw e2;

  const deletedSeedIds = (deletedRows ?? []).map(
    (r) => r.task_id as string
  );
  const tasks = (overrideRows ?? []).map((r) =>
    overrideRowToTask(r as TaskOverrideRow)
  );

  if (deletedSeedIds.length === 0 && tasks.length === 0) {
    return null;
  }
  return { deletedSeedIds, tasks };
}

export async function getTasks(): Promise<Task[]> {
  try {
    const payload = await fetchTasksOverridePayload();
    if (!payload) {
      return TASKS_SEED.map((s) => normalizeTask({ ...s, active: true }));
    }
    return mergeTasksWithSeed(TASKS_SEED, payload);
  } catch (e) {
    console.error('[storage] getTasks', e);
    return TASKS_SEED.map((s) => normalizeTask({ ...s, active: true }));
  }
}

export async function saveTasks(allTasks: Task[]): Promise<void> {
  try {
    const deletedSeedIds = TASKS_SEED.filter(
      (s) => !allTasks.some((t) => t.id === s.id)
    ).map((s) => s.id);
    const overrideTasks: Task[] = [];
    for (const t of allTasks) {
      const seed = TASKS_SEED.find((s) => s.id === t.id);
      if (!seed) {
        overrideTasks.push(t);
        continue;
      }
      if (!matchesSeedDefault(t, seed)) {
        overrideTasks.push(t);
      }
    }

    const desiredIds = new Set(overrideTasks.map((t) => t.id));

    const { data: currentRows, error: curErr } = await supabase
      .from('tasks_override')
      .select('id');
    if (curErr) throw curErr;
    const currentIds = new Set((currentRows ?? []).map((r) => r.id as string));
    const toRemove = [...currentIds].filter((id) => !desiredIds.has(id));
    if (toRemove.length > 0) {
      const { error: delErr } = await supabase
        .from('tasks_override')
        .delete()
        .in('id', toRemove);
      if (delErr) throw delErr;
    }

    if (overrideTasks.length > 0) {
      const { error: upErr } = await supabase
        .from('tasks_override')
        .upsert(overrideTasks.map(taskToOverrideRow), { onConflict: 'id' });
      if (upErr) throw upErr;
    }

    const { data: delExisting, error: deErr } = await supabase
      .from('deleted_seed_tasks')
      .select('task_id');
    if (deErr) throw deErr;
    const oldDeletedIds = (delExisting ?? []).map((r) => r.task_id as string);
    if (oldDeletedIds.length > 0) {
      const { error: drErr } = await supabase
        .from('deleted_seed_tasks')
        .delete()
        .in('task_id', oldDeletedIds);
      if (drErr) throw drErr;
    }
    if (deletedSeedIds.length > 0) {
      const { error: insErr } = await supabase
        .from('deleted_seed_tasks')
        .insert(deletedSeedIds.map((task_id) => ({ task_id })));
      if (insErr) throw insErr;
    }
  } catch (e) {
    console.error('[storage] saveTasks', e);
    throw e;
  }
}

export async function getPin(): Promise<string> {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', SETTINGS_ADMIN_PIN_KEY)
      .maybeSingle();
    if (error) throw error;
    const v = data?.value;
    return v != null && String(v).length > 0 ? String(v) : DEFAULT_PIN;
  } catch (e) {
    console.error('[storage] getPin', e);
    return DEFAULT_PIN;
  }
}

export async function savePin(pin: string): Promise<void> {
  try {
    const { error } = await supabase.from('settings').upsert(
      { key: SETTINGS_ADMIN_PIN_KEY, value: pin },
      { onConflict: 'key' }
    );
    if (error) throw error;
  } catch (e) {
    console.error('[storage] savePin', e);
    throw e;
  }
}
