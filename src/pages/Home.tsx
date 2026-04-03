import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { PinModal } from '@/components/PinModal';
import { generatePlan } from '@/lib/planGenerator';
import { ADMIN_SESSION_KEY, getTaskHistory, getTasks } from '@/storage/storage';
import type { TaskHistory } from '@/types';

const PLAN_CAP_MINUTES = 60 * 24 * 7;

function formatTodayLabel(today: Date): string {
  const weekday = today.toLocaleDateString('es', { weekday: 'long' });
  const month = today.toLocaleDateString('es', { month: 'long' });
  const day = today.getDate();
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return `${cap(weekday)} ${day} de ${month}`;
}

export default function Home() {
  const navigate = useNavigate();
  const [history, setHistory] = useState<TaskHistory[]>([]);
  const [tasks, setTasks] = useState<Awaited<ReturnType<typeof getTasks>>>([]);
  const [loading, setLoading] = useState(true);
  const [adminModal, setAdminModal] = useState(false);

  const today = useMemo(() => new Date(), []);
  const dateLabel = useMemo(() => formatTodayLabel(today), [today]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [h, t] = await Promise.all([getTaskHistory(), getTasks()]);
        if (!cancelled) {
          setHistory(h);
          setTasks(t);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const urgentCount = useMemo(() => {
    return generatePlan(tasks, history, today, PLAN_CAP_MINUTES).length;
  }, [history, today, tasks]);

  const allClear = urgentCount === 0;

  const refreshData = async () => {
    const [h, t] = await Promise.all([getTaskHistory(), getTasks()]);
    setHistory(h);
    setTasks(t);
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-white px-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-neutral-200 border-t-[#22C55E]" />
        <p className="mt-4 text-base text-neutral-500">Cargando tareas…</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh bg-white px-6 pb-8 pt-4">
      <button
        type="button"
        className="absolute right-1 top-1 z-10 px-2.5 py-1.5 text-[13px] font-semibold text-neutral-400"
        onClick={() => setAdminModal(true)}
        aria-label="Administrador"
      >
        Admin
      </button>

      <PinModal
        open={adminModal}
        onClose={() => setAdminModal(false)}
        onSuccess={() => {
          setAdminModal(false);
          sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
          navigate('/admin');
        }}
      />

      <header className="mb-7 flex items-center gap-3.5">
        <span className="text-[44px] leading-none" aria-hidden>
          🧹
        </span>
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-neutral-900">
            CleanApp
          </h1>
          <p className="mt-1 text-base text-neutral-500">Tu visita de limpieza</p>
        </div>
      </header>

      <p className="mb-5 text-[26px] font-semibold leading-tight text-neutral-900">
        {dateLabel}
      </p>

      <div
        className={`flex min-h-[120px] flex-col items-center justify-center rounded-2xl px-5 py-5 text-center ${
          allClear ? 'bg-emerald-50' : 'bg-orange-50'
        }`}
      >
        <span
          className={`mb-2 text-[40px] font-bold leading-none ${
            allClear ? 'text-[#22C55E]' : 'text-orange-600'
          }`}
        >
          {allClear ? '✓' : urgentCount}
        </span>
        <p
          className={`text-lg font-semibold leading-relaxed ${
            allClear ? 'text-[#22C55E]' : 'text-orange-600'
          }`}
        >
          {allClear
            ? 'Todo al día. No hay tareas vencidas ni próximas a vencer.'
            : urgentCount === 1
              ? '1 tarea vencida o próxima a vencer.'
              : `${urgentCount} tareas vencidas o próximas a vencer.`}
        </p>
      </div>

      <div className="min-h-6 flex-1" />

      <button
        type="button"
        className="mb-5 w-full rounded-[14px] bg-[#22C55E] py-[18px] text-xl font-bold text-white active:bg-emerald-700"
        onClick={async () => {
          await refreshData();
          navigate('/plan');
        }}
        aria-label="Iniciar visita"
      >
        Iniciar visita
      </button>

      <Link
        to="/history"
        className="block py-3 text-center text-[17px] font-semibold text-blue-800 underline"
        onClick={() => void refreshData()}
        aria-label="Ver historial"
      >
        Ver historial
      </Link>
    </div>
  );
}
