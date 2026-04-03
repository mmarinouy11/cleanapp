import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { PinModal } from '@/components/PinModal';
import {
  buildReportsFromSessions,
  formatShortVisitDate,
  freqBadgeClass,
  freqBadgeLabel,
  getSeedTaskMeta,
  toIsoDate,
} from '@/lib/reportsMetrics';
import { ADMIN_SESSION_KEY, getSessionsInDateRange } from '@/storage/storage';
import type { Session } from '@/types';

type Preset = 'month' | '3months' | 'custom';

function initRollingRange(daysBack: number): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - daysBack);
  return { from: toIsoDate(from), to: toIsoDate(to) };
}

export default function AdminReports() {
  const navigate = useNavigate();
  const [sessionOk, setSessionOk] = useState(() => {
    if (typeof sessionStorage === 'undefined') return false;
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  });

  const init = initRollingRange(30);
  const [preset, setPreset] = useState<Preset>('month');
  const [from, setFrom] = useState(init.from);
  const [to, setTo] = useState(init.to);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState(() => new Set<string>());

  const effectiveFrom = from <= to ? from : to;
  const effectiveTo = from <= to ? to : from;
  const rangeInvalid = from > to;

  const load = useCallback(async () => {
    if (!sessionOk) return;
    if (rangeInvalid) {
      setSessions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getSessionsInDateRange(effectiveFrom, effectiveTo);
      setSessions(data);
    } finally {
      setLoading(false);
    }
  }, [sessionOk, effectiveFrom, effectiveTo, rangeInvalid]);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = useMemo(
    () => buildReportsFromSessions(sessions),
    [sessions]
  );

  const visitsSorted = useMemo(
    () =>
      [...metrics.visits].sort((a, b) =>
        b.session.date.localeCompare(a.session.date)
      ),
    [metrics.visits]
  );

  const applyPreset = (p: Preset) => {
    if (p === 'custom') {
      setPreset('custom');
      return;
    }
    const d = p === 'month' ? 30 : 90;
    const r = initRollingRange(d);
    setPreset(p);
    setFrom(r.from);
    setTo(r.to);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!sessionOk) {
    return (
      <PinModal
        open
        onClose={() => navigate('/admin')}
        onSuccess={() => {
          sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
          setSessionOk(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-neutral-100 px-4 pb-12 pt-3">
      <div className="mb-4 flex items-center gap-2">
        <Link
          to="/admin"
          className="text-base font-semibold text-blue-800"
        >
          ← Admin
        </Link>
        <h1 className="flex-1 text-center text-lg font-bold text-neutral-900">
          Reportes
        </h1>
        <span className="w-14" aria-hidden />
      </div>

      <section className="mb-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-neutral-600">Período</p>
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={`flex-1 min-w-[120px] rounded-xl px-3 py-2.5 text-sm font-bold ${
              preset === 'month'
                ? 'bg-[#22C55E] text-white'
                : 'border border-neutral-300 bg-neutral-50 text-neutral-800'
            }`}
            onClick={() => applyPreset('month')}
          >
            Último mes
          </button>
          <button
            type="button"
            className={`flex-1 min-w-[120px] rounded-xl px-3 py-2.5 text-sm font-bold ${
              preset === '3months'
                ? 'bg-[#22C55E] text-white'
                : 'border border-neutral-300 bg-neutral-50 text-neutral-800'
            }`}
            onClick={() => applyPreset('3months')}
          >
            Últimos 3 meses
          </button>
          <button
            type="button"
            className={`w-full rounded-xl px-3 py-2.5 text-sm font-bold sm:w-auto ${
              preset === 'custom'
                ? 'bg-[#22C55E] text-white'
                : 'border border-neutral-300 bg-neutral-50 text-neutral-800'
            }`}
            onClick={() => applyPreset('custom')}
          >
            Rango personalizado
          </button>
        </div>
        {preset === 'custom' ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-xs font-semibold text-neutral-500">Desde</span>
              <input
                type="date"
                className="rounded-xl border border-neutral-300 px-3 py-2 text-base"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPreset('custom');
                }}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-xs font-semibold text-neutral-500">Hasta</span>
              <input
                type="date"
                className="rounded-xl border border-neutral-300 px-3 py-2 text-base"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPreset('custom');
                }}
              />
            </label>
          </div>
        ) : null}
        {rangeInvalid ? (
          <p className="mt-2 text-sm font-semibold text-red-600">
            La fecha &quot;Desde&quot; no puede ser posterior a &quot;Hasta&quot;.
          </p>
        ) : null}
      </section>

      {rangeInvalid ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-center text-sm font-medium text-red-800 shadow-sm">
          Corregí el rango: &quot;Desde&quot; tiene que ser anterior o igual a
          &quot;Hasta&quot;.
        </div>
      ) : loading ? (
        <div className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-neutral-200 border-t-[#22C55E]" />
          <p className="mt-4 text-base text-neutral-500">Cargando datos…</p>
        </div>
      ) : metrics.totalVisits === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center shadow-sm">
          <p className="text-4xl" aria-hidden>
            📊
          </p>
          <p className="mt-4 text-lg font-bold text-neutral-900">
            No hay visitas en este período
          </p>
          <p className="mt-2 text-base leading-relaxed text-neutral-500">
            Probá ampliar el rango de fechas o registrá visitas desde el plan del
            día.
          </p>
        </div>
      ) : (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Visitas
              </p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">
                {metrics.totalVisits}
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Promedio completitud
              </p>
              <p className="mt-1 text-2xl font-bold text-[#22C55E]">
                {metrics.avgPct}%
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Racha (semanas)
              </p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">
                {metrics.weekStreak}
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Promedio min hechos
              </p>
              <p className="mt-1 text-2xl font-bold text-neutral-900">
                {metrics.avgCompletedMinutes}
              </p>
              <p className="text-[11px] text-neutral-400">min / visita</p>
            </div>
          </section>

          <section className="mb-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-neutral-900">
              % completado por visita
            </h2>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.barData}
                  margin={{ top: 8, right: 8, left: -8, bottom: 8 }}
                >
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    interval={0}
                    angle={-35}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11 }}
                    unit="%"
                    width={36}
                  />
                  <Tooltip
                    formatter={(value) => [`${value ?? ''}%`, 'Completitud']}
                    labelFormatter={(_, payload) => {
                      const p = payload?.[0]?.payload as { date?: string } | undefined;
                      return p?.date ?? '';
                    }}
                  />
                  <Bar dataKey="pct" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {metrics.barData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-neutral-600">
              <span className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-sm bg-[#22C55E]" />{' '}
                ≥ 90%
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-sm bg-[#EAB308]" />{' '}
                70–89%
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-sm bg-[#EF4444]" />{' '}
                &lt; 70%
              </span>
            </div>
          </section>

          <section className="mb-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-neutral-900">
              Tareas saltadas con más frecuencia
            </h2>
            {metrics.skippedTasks.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No hay omisiones en este período.
              </p>
            ) : (
              <ul className="space-y-3">
                {metrics.skippedTasks.map((row) => (
                  <li
                    key={row.taskId}
                    className="flex flex-col gap-1 border-b border-neutral-100 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-semibold text-neutral-900">
                      {row.name}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm text-neutral-600">
                        {row.count}{' '}
                        {row.count === 1 ? 'vez saltada' : 'veces saltada'}
                      </span>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-xs font-bold ${freqBadgeClass(row.frequencyDays)}`}
                      >
                        {freqBadgeLabel(row.frequencyDays)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-neutral-900">
              Historial de visitas
            </h2>
            <ul className="space-y-2">
              {visitsSorted.map((v) => {
                const expanded = expandedIds.has(v.session.id);
                return (
                  <li
                    key={v.session.id}
                    className="overflow-hidden rounded-xl border border-neutral-200"
                  >
                    <button
                      type="button"
                      className="flex w-full flex-col gap-1 px-3 py-3 text-left active:bg-neutral-50 sm:flex-row sm:items-center sm:justify-between"
                      onClick={() => toggleExpanded(v.session.id)}
                      aria-expanded={expanded}
                    >
                      <div>
                        <p className="font-bold text-neutral-900">
                          {formatShortVisitDate(v.session.date)}
                        </p>
                        <p className="text-sm text-neutral-500">
                          {v.plannedMinutes} min planificados /{' '}
                          {v.completedMinutes} min completados · {v.pct}%
                          completitud
                        </p>
                      </div>
                      <span className="text-neutral-400" aria-hidden>
                        {expanded ? '▲' : '▼'}
                      </span>
                    </button>
                    {expanded ? (
                      <div className="border-t border-neutral-200 px-3 pb-3 pt-0">
                        <p className="mb-2 mt-3 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                          Completadas
                        </p>
                        <ul className="mb-3 space-y-1">
                          {v.completedTaskIds.map((id) => (
                            <li
                              key={id}
                              className="flex items-start gap-2 text-sm text-neutral-800"
                            >
                              <span className="text-[#22C55E]" aria-hidden>
                                ✅
                              </span>
                              <span>{getSeedTaskMeta(id).name}</span>
                            </li>
                          ))}
                          {v.completedTaskIds.length === 0 ? (
                            <li className="text-sm italic text-neutral-400">
                              Ninguna
                            </li>
                          ) : null}
                        </ul>
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                          No completadas
                        </p>
                        <ul className="space-y-1">
                          {v.skippedTaskIds.map((id) => (
                            <li
                              key={id}
                              className="flex items-start gap-2 text-sm text-neutral-800"
                            >
                              <span className="text-red-500" aria-hidden>
                                ❌
                              </span>
                              <span>{getSeedTaskMeta(id).name}</span>
                            </li>
                          ))}
                          {v.skippedTaskIds.length === 0 ? (
                            <li className="text-sm italic text-neutral-400">
                              Ninguna
                            </li>
                          ) : null}
                        </ul>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
