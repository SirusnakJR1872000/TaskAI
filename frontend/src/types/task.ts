export type TaskPriority = "low" | "medium" | "high";

export type Subtask = {
  id: string;
  title: string;
  done?: boolean;
};

export type AppTask = {
  id: string;
  title: string;
  description: string;
  time: string;
  status: "blue" | "green";
  peopleExtra?: number;
  done?: boolean;
  priority?: TaskPriority;
  /** Local date YYYY-MM-DD when the task appears on the calendar */
  scheduledDate?: string;
  subtasks?: Subtask[];
};
