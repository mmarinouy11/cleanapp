export type Task = {
  id: string;
  name: string;
  notes: string;
  frequencyDays: number;
  durationMinutes: number;
  active: boolean;
};

export type Session = {
  id: string;
  date: string;
  plannedTaskIds: string[];
  completedTaskIds: string[];
};

export type TaskHistory = {
  taskId: string;
  lastCompletedDate: string;
};
