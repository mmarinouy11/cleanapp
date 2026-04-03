import type { Task } from '@/types';

const FREQ_OPTIONS: { label: string; days: number }[] = [
  { label: 'Siempre', days: 0 },
  { label: 'Semanal', days: 7 },
  { label: 'Quincenal', days: 14 },
  { label: 'Mensual', days: 30 },
];

type Props = {
  open: boolean;
  title: string;
  draft: Task;
  onChange: (next: Task) => void;
  onClose: () => void;
  onSave: () => void;
};

export function TaskModal({
  open,
  title,
  draft,
  onChange,
  onClose,
  onSave,
}: Props) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Cerrar"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[92%] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl">
        <h2 className="mb-4 text-xl font-bold text-neutral-900">{title}</h2>
        <label className="mb-1.5 mt-2.5 block text-[13px] font-semibold text-neutral-500">
          Nombre
        </label>
        <input
          className="w-full rounded-[10px] border border-neutral-300 px-3 py-2.5 text-base text-neutral-900"
          value={draft.name}
          placeholder="Nombre de la tarea"
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
        />
        <label className="mb-1.5 mt-2.5 block text-[13px] font-semibold text-neutral-500">
          Notas (opcional)
        </label>
        <textarea
          className="min-h-[72px] w-full resize-y rounded-[10px] border border-neutral-300 px-3 py-2.5 text-base text-neutral-900"
          value={draft.notes}
          placeholder="Notas"
          rows={3}
          onChange={(e) => onChange({ ...draft, notes: e.target.value })}
        />
        <label className="mb-1.5 mt-2.5 block text-[13px] font-semibold text-neutral-500">
          Frecuencia
        </label>
        <div className="flex flex-wrap gap-2">
          {FREQ_OPTIONS.map((o) => (
            <button
              key={o.days}
              type="button"
              className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                draft.frequencyDays === o.days
                  ? 'border-[#22C55E] bg-emerald-50 text-emerald-900'
                  : 'border-neutral-300 bg-neutral-100 text-neutral-700'
              }`}
              onClick={() => onChange({ ...draft, frequencyDays: o.days })}
            >
              {o.label}
            </button>
          ))}
        </div>
        <label className="mb-1.5 mt-2.5 block text-[13px] font-semibold text-neutral-500">
          Duración (minutos)
        </label>
        <input
          className="w-full rounded-[10px] border border-neutral-300 px-3 py-2.5 text-base text-neutral-900"
          inputMode="numeric"
          value={String(draft.durationMinutes)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '');
            if (digits === '') {
              onChange({ ...draft, durationMinutes: 1 });
              return;
            }
            const n = parseInt(digits, 10);
            onChange({
              ...draft,
              durationMinutes: Math.max(1, Number.isNaN(n) ? 1 : n),
            });
          }}
        />
        <div className="mt-5 flex justify-end gap-4">
          <button
            type="button"
            className="px-2 py-3 text-base font-semibold text-blue-800"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="rounded-[10px] bg-[#22C55E] px-5 py-3 text-base font-bold text-white"
            onClick={onSave}
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
