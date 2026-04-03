import type { Task } from '@/types';

export type TaskCardStatus = 'overdue' | 'due' | 'upcoming' | 'ok';

const BORDER_COLORS: Record<TaskCardStatus, string> = {
  overdue: '#EF4444',
  due: '#F97316',
  upcoming: '#EAB308',
  ok: '#22C55E',
};

const STATUS_A11Y: Record<TaskCardStatus, string> = {
  overdue: 'Vencida',
  due: 'Por vencer',
  upcoming: 'Pronto',
  ok: 'Al día',
};

type Props = {
  task: Task;
  status: TaskCardStatus;
  isChecked: boolean;
  onToggle: () => void;
};

export function TaskCard({ task, status, isChecked, onToggle }: Props) {
  const borderColor = BORDER_COLORS[status];

  return (
    <div
      className="mb-3 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
      style={{
        borderLeftWidth: 5,
        borderLeftColor: borderColor,
        opacity: isChecked ? 0.78 : 1,
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start gap-3 px-3.5 py-4 text-left active:bg-neutral-50 min-h-[56px]"
        role="checkbox"
        aria-checked={isChecked}
        aria-label={`${task.name}, ${STATUS_A11Y[status]}`}
      >
        <div className="min-w-0 flex-1">
          <p
            className={`text-lg font-bold leading-snug text-neutral-900 ${isChecked ? 'text-neutral-400 line-through' : ''}`}
          >
            {task.name}
          </p>
          {task.notes ? (
            <p
              className={`mt-1.5 text-[13px] leading-relaxed text-neutral-400 ${isChecked ? 'text-neutral-300 line-through' : ''}`}
            >
              {task.notes}
            </p>
          ) : null}
        </div>
        <div
          className="mt-0.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] border-2 border-[#22C55E] bg-white"
          style={{
            backgroundColor: isChecked ? '#22C55E' : '#ffffff',
          }}
          aria-hidden
        >
          {isChecked ? (
            <span className="text-base font-extrabold text-white">✓</span>
          ) : null}
        </div>
      </button>
    </div>
  );
}
