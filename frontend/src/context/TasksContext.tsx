import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { AppTask, Subtask, TaskPriority } from "../types/task";
import { toYmd } from "../lib/calendarUtils";

const STORAGE_KEY = "taskai.tasks.v1";

function createSeedTasks(): AppTask[] {
  const base = new Date();
  base.setHours(12, 0, 0, 0);
  const shift = (n: number) => {
    const x = new Date(base);
    x.setDate(x.getDate() + n);
    return toYmd(x);
  };
  return [
    {
      id: "1",
      title: "Meeting with team members",
      description: "Sync on sprint goals and blockers for the week ahead.",
      time: "08:00 Am - 10:00 Am",
      status: "blue",
      peopleExtra: 4,
      priority: "high",
      scheduledDate: shift(0),
    },
    {
      id: "2",
      title: "Design System",
      description:
        "Define tokens, components, and documentation for the new glass UI kit used across G.Take.",
      time: "10:30 Am - 02:00 Pm",
      status: "green",
      peopleExtra: 4,
      priority: "high",
      scheduledDate: shift(1),
    },
    {
      id: "3",
      title: "Client presentation prep",
      description: "Finalize slides and demo flow for the quarterly review.",
      time: "03:00 Pm - 04:30 Pm",
      status: "blue",
      peopleExtra: 2,
      priority: "medium",
      scheduledDate: shift(3),
    },
  ];
}

function loadTasks(): AppTask[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppTask[];
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {
    /* ignore */
  }
  return createSeedTasks();
}

type AddTaskInput = {
  title: string;
  description: string;
  priority: TaskPriority;
  scheduledDate?: string;
  subtasks?: Pick<Subtask, "title">[];
};

type TasksContextValue = {
  tasks: AppTask[];
  addTask: (input: AddTaskInput) => void;
  removeTask: (id: string) => void;
  toggleDone: (id: string) => void;
  updateTask: (id: string, patch: Partial<AppTask>) => void;
  setSubtasks: (taskId: string, items: Pick<Subtask, "title">[]) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
};

const TasksContext = createContext<TasksContextValue | null>(null);

function formatAddedTime(d: Date): string {
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function TasksProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<AppTask[]>(loadTasks);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      /* ignore */
    }
  }, [tasks]);

  const addTask = useCallback((input: AddTaskInput) => {
    const title = input.title.trim();
    if (!title) return;
    const now = new Date();
    const row: AppTask = {
      id: crypto.randomUUID(),
      title,
      description: input.description.trim(),
      time: `Added · ${formatAddedTime(now)}`,
      status: "blue",
      priority: input.priority,
    };
    if (input.scheduledDate) {
      row.scheduledDate = input.scheduledDate;
    }
    if (input.subtasks?.length) {
      row.subtasks = input.subtasks.map((s) => ({
        id: crypto.randomUUID(),
        title: s.title,
        done: false,
      }));
    }
    setTasks((prev) => [row, ...prev]);
  }, []);

  const removeTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toggleDone = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const done = !t.done;
        return { ...t, done, status: done ? "green" : "blue" };
      }),
    );
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<AppTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const setSubtasks = useCallback((taskId: string, items: Pick<Subtask, "title">[]) => {
    const subtasks: Subtask[] = items
      .map((s) => s.title.trim())
      .filter(Boolean)
      .map((title) => ({ id: crypto.randomUUID(), title, done: false }));
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, subtasks } : t)),
    );
  }, []);

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId || !t.subtasks?.length) return t;
        return {
          ...t,
          subtasks: t.subtasks.map((s) =>
            s.id === subtaskId ? { ...s, done: !s.done } : s,
          ),
        };
      }),
    );
  }, []);

  const value = useMemo(
    () => ({
      tasks,
      addTask,
      removeTask,
      toggleDone,
      updateTask,
      setSubtasks,
      toggleSubtask,
    }),
    [tasks, addTask, removeTask, toggleDone, updateTask, setSubtasks, toggleSubtask],
  );

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function useTasks() {
  const ctx = useContext(TasksContext);
  if (!ctx) throw new Error("useTasks must be used within TasksProvider");
  return ctx;
}
