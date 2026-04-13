import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  SlidersHorizontal,
  Paperclip,
  MoreHorizontal,
  Clock,
  Palette,
  Calendar,
  Sparkles,
  Loader2,
  Search,
  AlertTriangle,
} from "lucide-react";
import { useTasks } from "../context/TasksContext";
import type { AppTask } from "../types/task";
import { formatScheduleLabel, toYmd } from "../lib/calendarUtils";
import { postAi } from "../lib/aiApi";

function MiniAvatar({ seed }: { seed: number }) {
  return (
    <div
      className="mini"
      style={{
        backgroundImage: `url(https://i.pravatar.cc/48?img=${seed})`,
        backgroundSize: "cover",
      }}
    />
  );
}

type RiskAlert = { taskId: string; message: string; severity: string };

function TaskCard({
  task,
  expanded,
  onToggleExpand,
}: {
  task: AppTask;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const { setSubtasks, toggleSubtask } = useTasks();
  const showRichExpanded = expanded && task.peopleExtra != null;
  const dotClass = task.done ? "green" : task.status;
  const [breakBusy, setBreakBusy] = useState(false);

  async function runBreakdown() {
    setBreakBusy(true);
    try {
      const r = await postAi<{ subtasks: { title: string }[] }>("/breakdown-task", {
        title: task.title,
        description: task.description,
      });
      if (r.subtasks?.length) {
        setSubtasks(task.id, r.subtasks);
      }
    } catch {
      /* ignore */
    } finally {
      setBreakBusy(false);
    }
  }

  return (
    <article
      className={`task-card${expanded ? " expanded" : ""}`}
      onClick={onToggleExpand}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleExpand();
        }
      }}
      role="button"
      tabIndex={0}
      aria-expanded={expanded}
    >
      <div className="task-card-inner">
        {expanded ? (
          <div className="expanded-icon" aria-hidden>
            <Palette size={24} />
          </div>
        ) : (
          <span className={`status-dot ${dotClass}`} aria-hidden />
        )}
        <div className="task-body">
          <h3>{task.title}</h3>
          <p className="desc">{task.description || "No description yet."}</p>
          {showRichExpanded && (
            <>
              <div className="expanded-badges">
                <span className="badge">6 Files</span>
                <span className="badge">
                  <span aria-hidden>🔔</span> Updates
                </span>
              </div>
              <div className="team-pills">
                <span className="team-pill">Design team</span>
                <span className="team-pill">Marketing team</span>
                <span className="team-pill">Development Team</span>
              </div>
              <div className="progress-block">
                <div className="progress-label">
                  <span>Progress</span>
                  <span>70%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" />
                </div>
              </div>
            </>
          )}
          {expanded && (
            <div
              className="task-ai-expand"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <div className="task-ai-expand-head">
                <span className="task-ai-label">
                  <Sparkles size={14} aria-hidden />
                  AI breakdown
                </span>
                <button
                  type="button"
                  className="btn-soft task-ai-break-btn"
                  disabled={breakBusy}
                  onClick={() => void runBreakdown()}
                >
                  {breakBusy ? <Loader2 className="ai-spin" size={14} /> : null}
                  {breakBusy ? "Working…" : "Generate subtasks"}
                </button>
              </div>
              {task.subtasks?.length ? (
                <ul className="task-subtasks-list">
                  {task.subtasks.map((s) => (
                    <li key={s.id}>
                      <label className="task-subtask-row">
                        <input
                          type="checkbox"
                          checked={!!s.done}
                          onChange={() => toggleSubtask(task.id, s.id)}
                        />
                        <span className={s.done ? "done" : ""}>{s.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="task-ai-hint">Splits this task into a short checklist you can tick off.</p>
              )}
            </div>
          )}
          <div className="task-meta-row">
            <span>
              <Clock size={14} aria-hidden />
              {task.time}
            </span>
            {task.scheduledDate && (
              <span className="task-meta-cal">
                <Calendar size={14} aria-hidden />
                {formatScheduleLabel(task.scheduledDate)}
              </span>
            )}
            {!expanded && (
              <span>
                <Paperclip size={14} aria-hidden />
                Attachments
              </span>
            )}
          </div>
        </div>
        <div className="task-right">
          <div className="mini-avatars" aria-hidden>
            <MiniAvatar seed={20} />
            <MiniAvatar seed={31} />
            <MiniAvatar seed={45} />
          </div>
          {task.peopleExtra != null && (
            <span className="people-count">+{task.peopleExtra} People</span>
          )}
          <div className="task-actions-row">
            <button
              type="button"
              className="task-icon-btn"
              aria-label="Attachments"
              onClick={(e) => e.stopPropagation()}
            >
              <Paperclip size={16} />
            </button>
            <button
              type="button"
              className="task-icon-btn"
              aria-label="More options"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal size={16} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function TaskBoard() {
  const { tasks } = useTasks();
  const [expandedId, setExpandedId] = useState<string>(() => tasks[1]?.id ?? tasks[0]?.id ?? "");
  const [filterQuery, setFilterQuery] = useState("");
  const [filterIds, setFilterIds] = useState<string[] | null>(null);
  const [filterBusy, setFilterBusy] = useState(false);
  const [filterErr, setFilterErr] = useState<string | null>(null);
  const [risks, setRisks] = useState<RiskAlert[]>([]);

  useEffect(() => {
    let cancelled = false;
    postAi<{ alerts: RiskAlert[] }>("/overdue-risks", {
      tasks,
      today: toYmd(new Date()),
    })
      .then((r) => {
        if (!cancelled) setRisks(Array.isArray(r.alerts) ? r.alerts : []);
      })
      .catch(() => {
        if (!cancelled) setRisks([]);
      });
    return () => {
      cancelled = true;
    };
  }, [tasks]);

  const displayTasks =
    filterIds === null ? tasks : tasks.filter((t) => filterIds.includes(t.id));

  async function runAiFilter() {
    if (!filterQuery.trim()) {
      setFilterIds(null);
      setFilterErr(null);
      return;
    }
    setFilterBusy(true);
    setFilterErr(null);
    try {
      const r = await postAi<{ matchingIds: string[] }>("/natural-filter", {
        query: filterQuery,
        tasks,
        today: toYmd(new Date()),
      });
      setFilterIds(Array.isArray(r.matchingIds) ? r.matchingIds : []);
    } catch (e) {
      setFilterErr(e instanceof Error ? e.message : "Filter failed");
      setFilterIds(null);
    } finally {
      setFilterBusy(false);
    }
  }

  return (
    <main className="dashboard-page">
      <div className="hero-block">
        <h1>Make Things Simple!</h1>
        <p>
          Plan your day, track progress, and keep every stakeholder aligned — all in one calm,
          focused workspace built for how you actually work.
        </p>
      </div>

      {risks.length > 0 && (
        <div className="ai-risk-strip" role="status">
          <AlertTriangle size={18} aria-hidden />
          <div className="ai-risk-strip-body">
            <strong>Schedule risk</strong>
            <ul>
              {risks.slice(0, 4).map((a) => (
                <li key={a.taskId}>{a.message}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="toolbar toolbar-ai">
        <div className="ai-filter-wrap">
          <div className="ai-filter-field" role="search">
            <Search size={16} className="ai-filter-icon" aria-hidden />
            <input
              type="search"
              className="ai-filter-input"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void runAiFilter();
              }}
              placeholder='AI filter: e.g. "overdue high priority"'
            />
          </div>
          <div className="ai-filter-actions" aria-label="Filter actions">
            <button
              type="button"
              className="filter-pill ai-toolbar-btn"
              disabled={filterBusy}
              onClick={() => void runAiFilter()}
            >
              {filterBusy ? "…" : "Apply"}
            </button>
            {filterIds !== null && (
              <button
                type="button"
                className="filter-pill ai-toolbar-btn"
                onClick={() => {
                  setFilterIds(null);
                  setFilterQuery("");
                  setFilterErr(null);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
        <button type="button" className="icon-btn" aria-label="Filter settings">
          <SlidersHorizontal size={18} />
        </button>
        <div className="toolbar-spacer" />
        <Link to="/tasks" className="btn-new-task">
          New task
        </Link>
      </div>
      {filterErr ? <p className="ai-toolbar-error">{filterErr}</p> : null}

      <div className="task-list">
        {displayTasks.length === 0 ? (
          <p className="tasks-empty">No tasks match this filter.</p>
        ) : (
          displayTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              expanded={expandedId === task.id}
              onToggleExpand={() => setExpandedId(task.id)}
            />
          ))
        )}
      </div>
    </main>
  );
}
