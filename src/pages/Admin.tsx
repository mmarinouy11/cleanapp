import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { PinModal } from '@/components/PinModal';
import { TaskModal } from '@/components/TaskModal';
import {
  ADMIN_SESSION_KEY,
  getPin,
  getTasks,
  savePin,
  saveTasks,
} from '@/storage/storage';
import type { Task } from '@/types';

const FREQ_OPTIONS: { label: string; days: number }[] = [
  { label: 'Siempre', days: 0 },
  { label: 'Semanal', days: 7 },
  { label: 'Quincenal', days: 14 },
  { label: 'Mensual', days: 30 },
];

function freqLabel(days: number): string {
  const o = FREQ_OPTIONS.find((x) => x.days === days);
  return o ? o.label : `${days} días`;
}

function newTaskId(): string {
  return `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function emptyDraft(): Task {
  return {
    id: '',
    name: '',
    notes: '',
    frequencyDays: 7,
    durationMinutes: 30,
    active: true,
  };
}

export default function Admin() {
  const navigate = useNavigate();
  const [sessionOk, setSessionOk] = useState(() => {
    if (typeof sessionStorage === 'undefined') return false;
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  });

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Task>(emptyDraft());
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSaving, setPinSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTasks(await getTasks());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (sessionOk) {
      void load();
    }
  }, [load, sessionOk]);

  const sorted = useMemo(() => {
    return [...tasks].sort((a, b) => {
      const na = Number(a.id);
      const nb = Number(b.id);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [tasks]);

  const persist = async (next: Task[]) => {
    setSaving(true);
    try {
      await saveTasks(next);
      setTasks(next);
    } catch {
      window.alert('No se pudieron guardar los cambios. Revisá la conexión.');
    } finally {
      setSaving(false);
    }
  };

  const openNew = () => {
    setDraft({ ...emptyDraft(), id: newTaskId() });
    setEditorOpen(true);
  };

  const openEdit = (t: Task) => {
    setDraft({ ...t });
    setEditorOpen(true);
  };

  const saveDraft = async () => {
    const name = draft.name.trim();
    if (!name) {
      window.alert('Falta el nombre. El nombre es obligatorio.');
      return;
    }
    const dm = Math.max(1, Math.floor(Number(draft.durationMinutes)) || 30);
    const nextTask: Task = {
      ...draft,
      name,
      notes: draft.notes.trim(),
      durationMinutes: dm,
      active: draft.active !== false,
    };
    const idx = tasks.findIndex((t) => t.id === nextTask.id);
    const next =
      idx >= 0
        ? tasks.map((t, i) => (i === idx ? nextTask : t))
        : [...tasks, nextTask];
    await persist(next);
    setEditorOpen(false);
  };

  const toggleActive = (id: string) => {
    const next = tasks.map((t) =>
      t.id === id ? { ...t, active: !t.active } : t
    );
    void persist(next);
  };

  const confirmDelete = (t: Task) => {
    if (!window.confirm(`¿Seguro que querés eliminar «${t.name}»?`)) {
      return;
    }
    const next = tasks.filter((x) => x.id !== t.id);
    void persist(next);
  };

  const submitPinChange = async () => {
    setPinError(null);
    if (
      currentPin.length !== 4 ||
      newPin.length !== 4 ||
      confirmPin.length !== 4
    ) {
      setPinError('Todos los PIN deben tener 4 dígitos.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('El PIN nuevo y la confirmación no coinciden.');
      return;
    }
    setPinSaving(true);
    try {
      const expected = await getPin();
      if (currentPin !== expected) {
        setPinError('PIN actual incorrecto.');
        setCurrentPin('');
        setNewPin('');
        setConfirmPin('');
        return;
      }
      await savePin(newPin);
      setPinModalOpen(false);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      window.alert('El PIN se actualizó.');
    } catch {
      window.alert('No se pudo guardar el PIN.');
    } finally {
      setPinSaving(false);
    }
  };

  if (!sessionOk) {
    return (
      <PinModal
        open
        onClose={() => navigate('/')}
        onSuccess={() => {
          sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
          setSessionOk(true);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-100 px-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-neutral-200 border-t-[#22C55E]" />
        <p className="mt-3 text-base text-neutral-500">Cargando…</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh bg-neutral-100 px-4 pb-10 pt-3">
      {saving ? (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-white/40">
          <div className="flex flex-col items-center rounded-xl bg-white px-6 py-4 shadow-lg">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-[#22C55E]" />
            <p className="mt-2 text-sm font-semibold text-neutral-600">
              Guardando…
            </p>
          </div>
        </div>
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-2">
        <Link to="/" className="text-base font-semibold text-blue-800">
          ← Inicio
        </Link>
        <h1 className="flex-1 text-center text-lg font-bold text-neutral-900">
          Administración
        </h1>
        <button
          type="button"
          className="px-2 text-[28px] font-semibold leading-none text-[#22C55E] disabled:opacity-40"
          onClick={openNew}
          disabled={saving}
          aria-label="Agregar tarea"
        >
          +
        </button>
      </div>

      <Link
        to="/admin/reports"
        className="mb-4 block w-full rounded-xl border border-neutral-200 bg-white py-3.5 text-center text-base font-bold text-[#22C55E] shadow-sm active:bg-neutral-50"
      >
        Reportes
      </Link>

      <div className="pb-4 pt-1">
        {sorted.map((task) => (
          <div
            key={task.id}
            className={`mb-2.5 flex items-start rounded-xl border border-neutral-200 bg-white p-3.5 ${
              !task.active ? 'opacity-[0.55]' : ''
            }`}
          >
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-neutral-900">{task.name}</p>
              <p className="mt-1 text-sm text-neutral-500">
                {freqLabel(task.frequencyDays)}
              </p>
              {!task.active ? (
                <span className="mt-2 inline-block rounded-md bg-neutral-200 px-2 py-1 text-xs font-bold text-slate-600">
                  Inactiva
                </span>
              ) : null}
            </div>
            <div className="ml-2 flex shrink-0 items-center gap-3.5">
              <button
                type="button"
                className="p-1 text-blue-800 disabled:opacity-40"
                onClick={() => openEdit(task)}
                disabled={saving}
                aria-label="Editar"
              >
                ✎
              </button>
              <button
                type="button"
                className="p-1 text-neutral-500 disabled:opacity-40"
                onClick={() => toggleActive(task.id)}
                disabled={saving}
                aria-label={task.active ? 'Desactivar' : 'Activar'}
              >
                {task.active ? '👁' : '🚫'}
              </button>
              <button
                type="button"
                className="p-1 text-red-700 disabled:opacity-40"
                onClick={() => confirmDelete(task)}
                disabled={saving}
                aria-label="Eliminar"
              >
                🗑
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="mt-5 w-full rounded-xl border border-neutral-300 bg-white py-4 text-base font-bold text-blue-800 active:bg-neutral-50 disabled:opacity-50"
          onClick={() => {
            setPinError(null);
            setCurrentPin('');
            setNewPin('');
            setConfirmPin('');
            setPinModalOpen(true);
          }}
          disabled={saving}
        >
          Cambiar PIN
        </button>
      </div>

      <TaskModal
        open={editorOpen}
        title={
          tasks.some((t) => t.id === draft.id) ? 'Editar tarea' : 'Nueva tarea'
        }
        draft={draft}
        onChange={setDraft}
        onClose={() => setEditorOpen(false)}
        onSave={() => void saveDraft()}
      />

      {pinModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Cerrar"
            onClick={() => !pinSaving && setPinModalOpen(false)}
          />
          <div className="relative z-10 max-h-[92%] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl">
            <h2 className="mb-4 text-xl font-bold text-neutral-900">
              Cambiar PIN
            </h2>
            <label className="mb-1.5 mt-2 block text-[13px] font-semibold text-neutral-500">
              PIN actual
            </label>
            <input
              className="mb-2 w-full rounded-[10px] border border-neutral-300 px-3 py-2.5 text-base"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={currentPin}
              disabled={pinSaving}
              onChange={(e) =>
                setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
            <label className="mb-1.5 mt-2 block text-[13px] font-semibold text-neutral-500">
              PIN nuevo
            </label>
            <input
              className="mb-2 w-full rounded-[10px] border border-neutral-300 px-3 py-2.5 text-base"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              disabled={pinSaving}
              onChange={(e) =>
                setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
            <label className="mb-1.5 mt-2 block text-[13px] font-semibold text-neutral-500">
              Confirmar PIN nuevo
            </label>
            <input
              className="w-full rounded-[10px] border border-neutral-300 px-3 py-2.5 text-base"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmPin}
              disabled={pinSaving}
              onChange={(e) =>
                setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
            {pinError ? (
              <p className="mt-2.5 text-sm font-semibold text-red-700">
                {pinError}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-4">
              <button
                type="button"
                className="px-2 py-3 text-base font-semibold text-blue-800 disabled:opacity-50"
                onClick={() => setPinModalOpen(false)}
                disabled={pinSaving}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="flex min-w-[100px] items-center justify-center rounded-[10px] bg-[#22C55E] px-5 py-3 text-base font-bold text-white disabled:opacity-60"
                onClick={() => void submitPinChange()}
                disabled={pinSaving}
              >
                {pinSaving ? (
                  <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  'Guardar'
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
