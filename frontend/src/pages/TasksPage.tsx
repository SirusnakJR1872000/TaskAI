import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Trash2, Check, Circle, Calendar, Sparkles, Loader2 } from "lucide-react";
import { useTasks } from "../context/TasksContext";
import type { TaskPriority } from "../types/task";
import { formatScheduleLabel, toYmd, ymdFromInputValue } from "../lib/calendarUtils";
import { postAi } from "../lib/aiApi";

const priorities: { value: TaskPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export function TasksPage() {
  const { tasks, addTask, removeTask, toggleDone } = useTasks();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [addToCalendar, setAddToCalendar] = useState(true);
  const [scheduleDate, setScheduleDate] = useState(() => toYmd(new Date()));

  const [smartRaw, setSmartRaw] = useState("");
  const [smartBusy, setSmartBusy] = useState(false);
  const [smartErr, setSmartErr] = useState<string | null>(null);

  const [nlDate, setNlDate] = useState("");
  const [nlBusy, setNlBusy] = useState(false);
  const [nlHint, setNlHint] = useState<string | null>(null);

  const priorityTouchedRef = useRef(false);
  const suggestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (priorityTouchedRef.current) return;
    const combined = `${title}\n${description}`.trim();
    if (combined.length < 8) return;
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    suggestTimerRef.current = setTimeout(async () => {
      try {
        const r = await postAi<{ priority: TaskPriority }>("/suggest-priority", {
          title,
          description,
        });
        if (!priorityTouchedRef.current && r.priority) {
          setPriority(r.priority);
        }
      } catch {
        /* ignore */
      }
    }, 450);
    return () => {
      if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    };
  }, [title, description]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const ymd = ymdFromInputValue(scheduleDate);
    addTask({
      title,
      description,
      priority,
      scheduledDate: addToCalendar && ymd ? ymd : undefined,
    });
    setTitle("");
    setDescription("");
    setPriority("medium");
    priorityTouchedRef.current = false;
    setAddToCalendar(true);
    setScheduleDate(toYmd(new Date()));
    setNlDate("");
    setNlHint(null);
  }

  async function runSmartWriter() {
    if (!smartRaw.trim()) return;
    setSmartErr(null);
    setSmartBusy(true);
    try {
      const r = await postAi<{ title: string; description: string; priority: TaskPriority }>(
        "/smart-task",
        { raw: smartRaw },
      );
      setTitle(r.title ?? "");
      setDescription(r.description ?? "");
      if (r.priority) setPriority(r.priority);
      priorityTouchedRef.current = false;
    } catch (err) {
      setSmartErr(err instanceof Error ? err.message : "Could not expand task");
    } finally {
      setSmartBusy(false);
    }
  }

  async function runNlDeadline() {
    if (!nlDate.trim()) return;
    setNlBusy(true);
    setNlHint(null);
    try {
      const r = await postAi<{ scheduledDate: string | null; explanation?: string }>(
        "/parse-deadline",
        { text: nlDate, referenceDate: toYmd(new Date()) },
      );
      if (r.scheduledDate) {
        setScheduleDate(r.scheduledDate);
        setAddToCalendar(true);
        setNlHint(r.explanation ?? "Date applied.");
      } else {
        setNlHint(r.explanation ?? "Could not parse a date.");
      }
    } catch {
      setNlHint("Request failed. Try “tomorrow” or an ISO date.");
    } finally {
      setNlBusy(false);
    }
  }

  return (
    <main className="tasks-page">
      <div className="hero-block">
        <h1>Add & manage tasks</h1>
        <p>
          Describe work in plain English, let AI draft the task, infer priority as you type, and
          resolve natural-language deadlines. Everything still saves locally and syncs with the
          dashboard and calendar.
        </p>
      </div>

      <section className="tasks-form-card ai-smart-card" aria-labelledby="smart-writer-heading">
        <h2 id="smart-writer-heading" className="tasks-form-title">
          <Sparkles size={18} className="ai-inline-icon" aria-hidden />
          Smart task writer
        </h2>
        <p className="ai-helper">
          Paste a rough idea — AI fills title, description, and suggested priority below (uses your
          API key on the server when set; otherwise local heuristics).
        </p>
        <textarea
          className="tasks-input tasks-textarea"
          value={smartRaw}
          onChange={(e) => setSmartRaw(e.target.value)}
          placeholder='e.g. "Ship the analytics dashboard before Friday — urgent for the board deck"'
          rows={3}
        />
        {smartErr && <p className="ai-error">{smartErr}</p>}
        <div className="tasks-form-actions">
          <button
            type="button"
            className="btn-new-task"
            disabled={smartBusy || !smartRaw.trim()}
            onClick={() => void runSmartWriter()}
          >
            {smartBusy ? <Loader2 className="ai-spin" size={18} /> : null}
            {smartBusy ? "Expanding…" : "Expand with AI"}
          </button>
        </div>
      </section>

      <section className="tasks-form-card" aria-labelledby="add-task-heading">
        <h2 id="add-task-heading" className="tasks-form-title">
          Task details
        </h2>
        <form className="tasks-form" onSubmit={handleSubmit}>
          <label className="tasks-field">
            <span>Title</span>
            <input
              className="tasks-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              required
              autoComplete="off"
            />
          </label>
          <label className="tasks-field">
            <span>Description</span>
            <textarea
              className="tasks-input tasks-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional context, links, or checklist items"
              rows={3}
            />
          </label>
          <div className="tasks-field">
            <span className="tasks-field-label">Priority (auto-suggested while typing)</span>
            <div className="tasks-priority-row" role="group" aria-label="Priority">
              {priorities.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  className={`tasks-priority-btn${priority === p.value ? " active" : ""}`}
                  onClick={() => {
                    priorityTouchedRef.current = true;
                    setPriority(p.value);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="tasks-calendar-block">
            <label className="tasks-calendar-toggle">
              <input
                type="checkbox"
                checked={addToCalendar}
                onChange={(e) => setAddToCalendar(e.target.checked)}
              />
              <span>Add to calendar</span>
            </label>
            {addToCalendar && (
              <>
                <label className="tasks-field tasks-calendar-date-field">
                  <span>Date</span>
                  <input
                    type="date"
                    className="tasks-input tasks-input-date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    required={addToCalendar}
                  />
                </label>
                <div className="tasks-field ai-nl-deadline">
                  <span>Smart deadline (natural language)</span>
                  <div className="ai-nl-row">
                    <input
                      className="tasks-input"
                      value={nlDate}
                      onChange={(e) => setNlDate(e.target.value)}
                      placeholder='e.g. "tomorrow", "end of next week"'
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="btn-soft"
                      disabled={nlBusy || !nlDate.trim()}
                      onClick={() => void runNlDeadline()}
                    >
                      {nlBusy ? "…" : "Apply"}
                    </button>
                  </div>
                  {nlHint && <p className="ai-hint">{nlHint}</p>}
                </div>
              </>
            )}
          </div>

          <div className="tasks-form-actions">
            <button type="submit" className="btn-new-task">
              Add task
            </button>
            <Link to="/" className="btn-soft tasks-link-dashboard">
              Back to dashboard
            </Link>
          </div>
        </form>
      </section>

      <section className="tasks-list-section" aria-labelledby="your-tasks-heading">
        <div className="tasks-list-head">
          <h2 id="your-tasks-heading" className="tasks-list-title">
            All tasks
          </h2>
          <span className="tasks-count">{tasks.length} total</span>
        </div>
        {tasks.length === 0 ? (
          <p className="tasks-empty">No tasks yet. Add one above.</p>
        ) : (
          <ul className="tasks-manage-list">
            {tasks.map((task) => (
              <li key={task.id} className={`tasks-manage-row${task.done ? " done" : ""}`}>
                <button
                  type="button"
                  className="tasks-done-toggle"
                  onClick={() => toggleDone(task.id)}
                  aria-pressed={task.done}
                  aria-label={task.done ? "Mark not done" : "Mark done"}
                >
                  {task.done ? <Check size={18} strokeWidth={2.5} /> : <Circle size={20} />}
                </button>
                <div className="tasks-manage-body">
                  <div className="tasks-manage-top">
                    <span className="tasks-manage-title">{task.title}</span>
                    {task.priority && (
                      <span className={`tasks-priority-pill ${task.priority}`}>{task.priority}</span>
                    )}
                  </div>
                  {task.description ? (
                    <p className="tasks-manage-desc">{task.description}</p>
                  ) : null}
                  <p className="tasks-manage-meta">{task.time}</p>
                  {task.scheduledDate ? (
                    <p className="tasks-manage-scheduled">
                      <Calendar size={14} aria-hidden />
                      {formatScheduleLabel(task.scheduledDate)}
                    </p>
                  ) : null}
                  {task.subtasks?.length ? (
                    <ul className="tasks-subtasks-preview">
                      {task.subtasks.map((s) => (
                        <li key={s.id} className={s.done ? "done" : ""}>
                          {s.title}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="tasks-delete"
                  onClick={() => removeTask(task.id)}
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
