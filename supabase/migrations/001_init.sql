-- Ejecutar en Supabase SQL Editor (o como migración).
-- Incluye una tabla extra para IDs del seed eliminados por el admin (misma semántica que el JSON local anterior).

-- Historial de qué se hizo por tarea
create table if not exists task_history (
  task_id text primary key,
  last_completed_date text not null
);

-- Sesiones / visitas completadas
create table if not exists sessions (
  id text primary key,
  date text not null,
  planned_task_ids text[] not null,
  completed_task_ids text[] not null
);

-- Overrides de tareas (modificaciones del admin o tareas nuevas)
create table if not exists tasks_override (
  id text primary key,
  name text not null,
  notes text,
  frequency_days integer not null,
  duration_minutes integer not null,
  active boolean not null default true
);

-- IDs de tareas del seed que el usuario eliminó (no aparecen en getTasks)
create table if not exists deleted_seed_tasks (
  task_id text primary key
);

-- PIN del admin y otros ajustes clave/valor
create table if not exists settings (
  key text primary key,
  value text not null
);

-- Políticas permisivas para la clave anónima (solo para desarrollo / uso personal).
-- En producción restringí por usuario o usá autenticación.
alter table task_history enable row level security;
alter table sessions enable row level security;
alter table tasks_override enable row level security;
alter table deleted_seed_tasks enable row level security;
alter table settings enable row level security;

create policy "allow_anon_task_history" on task_history for all to anon using (true) with check (true);
create policy "allow_anon_sessions" on sessions for all to anon using (true) with check (true);
create policy "allow_anon_tasks_override" on tasks_override for all to anon using (true) with check (true);
create policy "allow_anon_deleted_seed" on deleted_seed_tasks for all to anon using (true) with check (true);
create policy "allow_anon_settings" on settings for all to anon using (true) with check (true);
