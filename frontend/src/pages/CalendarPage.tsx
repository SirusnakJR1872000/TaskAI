import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTasks } from "../context/TasksContext";
import type { AppTask } from "../types/task";
import { formatScheduleLabel, toYmd } from "../lib/calendarUtils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const POPOVER_W = 280;
const POPOVER_MARGIN = 8;

type RectSnap = {
  top: number;
  left: number;
  bottom: number;
  right: number;
  width: number;
  height: number;
};

function copyRect(el: Element): RectSnap {
  const r = el.getBoundingClientRect();
  return {
    top: r.top,
    left: r.left,
    bottom: r.bottom,
    right: r.right,
    width: r.width,
    height: r.height,
  };
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function addMonths(d: Date, delta: number) {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1);
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildMonthCells(view: Date): { date: Date; inMonth: boolean }[] {
  const first = startOfMonth(view);
  const year = first.getFullYear();
  const month = first.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const mondayFirstOffset = (first.getDay() + 6) % 7;
  const cells: { date: Date; inMonth: boolean }[] = [];
  const prevLast = new Date(year, month, 0).getDate();
  for (let i = 0; i < mondayFirstOffset; i++) {
    const day = prevLast - mondayFirstOffset + i + 1;
    cells.push({ date: new Date(year, month - 1, day), inMonth: false });
  }
  for (let d = 1; d <= lastDay; d++) {
    cells.push({ date: new Date(year, month, d), inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1].date;
    const next = new Date(last);
    next.setDate(next.getDate() + 1);
    cells.push({ date: next, inMonth: false });
  }
  return cells;
}

/** Popover is `position: absolute` inside the calendar shell (not portaled) to avoid GPU / blank-viewport issues with `backdrop-filter` on `document.body`. */
function popoverPositionInShell(shell: RectSnap, cell: RectSnap): { top: number; left: number } {
  const gap = 8;
  const estH = 240;
  const shellW = shell.width;
  let left = cell.left - shell.left + cell.width / 2 - POPOVER_W / 2;
  left = Math.max(
    POPOVER_MARGIN,
    Math.min(left, shellW - POPOVER_W - POPOVER_MARGIN),
  );
  let top = cell.bottom - shell.top + gap;
  if (top + estH > shell.height - POPOVER_MARGIN) {
    top = cell.top - shell.top - gap - estH;
    if (top < POPOVER_MARGIN) top = cell.bottom - shell.top + gap;
  }
  return { top, left };
}

type PopoverState = {
  ymd: string;
  cellRect: RectSnap;
  pinned: boolean;
};

export function CalendarPage() {
  const { tasks } = useTasks();
  const today = useMemo(() => new Date(), []);
  const [view, setView] = useState(() => startOfMonth(today));
  const [selected, setSelected] = useState<Date | null>(null);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const popoverElRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLElement | null>(null);

  const clearLeaveTimer = useCallback(() => {
    if (leaveTimerRef.current != null) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const cells = useMemo(() => buildMonthCells(view), [view]);
  const title = view.toLocaleString(undefined, { month: "long", year: "numeric" });

  const taskCountByYmd = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tasks) {
      if (!t.scheduledDate) continue;
      m.set(t.scheduledDate, (m.get(t.scheduledDate) ?? 0) + 1);
    }
    return m;
  }, [tasks]);

  const tasksForYmd = useCallback(
    (ymd: string): AppTask[] => tasks.filter((t) => t.scheduledDate === ymd),
    [tasks],
  );

  useLayoutEffect(() => {
    if (!popover) {
      setPopoverPos(null);
      return;
    }
    const p = popover;
    function measure() {
      const shellEl = shellRef.current;
      if (!shellEl) return;
      const shell = copyRect(shellEl);
      const btn = shellEl.querySelector<HTMLElement>(`[data-cal-ymd="${p.ymd}"]`);
      const cell = btn ? copyRect(btn) : p.cellRect;
      setPopoverPos(popoverPositionInShell(shell, cell));
    }
    measure();
    const shellEl = shellRef.current;
    const ro = shellEl ? new ResizeObserver(measure) : null;
    if (shellEl && ro) ro.observe(shellEl);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [popover]);

  useEffect(() => {
    if (!popover?.pinned) return;
    function onPointerDown(e: PointerEvent) {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (popoverElRef.current?.contains(el)) return;
      if (el.closest("[data-cal-day]")) return;
      setPopover(null);
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [popover?.pinned]);

  useEffect(() => {
    return () => clearLeaveTimer();
  }, [clearLeaveTimer]);

  useEffect(() => {
    setPopover(null);
  }, [view]);

  const onDayEnter = (ymd: string, e: React.MouseEvent<HTMLButtonElement>) => {
    clearLeaveTimer();
    const cellRect = copyRect(e.currentTarget);
    setPopover((prev) => {
      if (prev?.pinned) {
        if (prev.ymd === ymd) return { ...prev, cellRect };
        return prev;
      }
      return { ymd, cellRect, pinned: false };
    });
  };

  const onDayLeave = () => {
    clearLeaveTimer();
    leaveTimerRef.current = setTimeout(() => {
      setPopover((prev) => (prev?.pinned ? prev : null));
    }, 120);
  };

  const onPopoverEnter = () => {
    clearLeaveTimer();
  };

  const onPopoverLeave = () => {
    leaveTimerRef.current = setTimeout(() => {
      setPopover((prev) => (prev?.pinned ? prev : null));
    }, 120);
  };

  const onDayClick = (date: Date, e: React.MouseEvent<HTMLButtonElement>) => {
    clearLeaveTimer();
    setSelected(date);
    const ymd = toYmd(date);
    setPopover({
      ymd,
      cellRect: copyRect(e.currentTarget),
      pinned: true,
    });
  };

  return (
    <main className="calendar-page">
      <div className="hero-block">
        <h1>Calendar</h1>
        <p>
          Day numbers sit in the center of each cell. Hover or click a day to see scheduled tasks
          in a popover — click away to close a pinned popover.
        </p>
      </div>

      <section ref={shellRef} className="cal-shell" aria-label="Month calendar">
        <div className="cal-header">
          <button
            type="button"
            className="cal-nav-btn"
            onClick={() => setView((v) => addMonths(v, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft size={22} />
          </button>
          <h2 className="cal-title">{title}</h2>
          <button
            type="button"
            className="cal-nav-btn"
            onClick={() => setView((v) => addMonths(v, 1))}
            aria-label="Next month"
          >
            <ChevronRight size={22} />
          </button>
        </div>

        <div className="cal-today-row">
          <button
            type="button"
            className="btn-soft cal-today-btn"
            onClick={() => {
              const t = new Date();
              setView(startOfMonth(t));
              setSelected(t);
              setPopover(null);
            }}
          >
            Today
          </button>
        </div>

        <div className="cal-grid" role="grid" aria-label={title}>
          {WEEKDAYS.map((d) => (
            <div key={d} className="cal-dow" role="columnheader">
              {d}
            </div>
          ))}
          {cells.map(({ date, inMonth }) => {
            const isToday = sameDay(date, today);
            const isSelected = selected != null && sameDay(date, selected);
            const ymd = toYmd(date);
            const n = taskCountByYmd.get(ymd) ?? 0;
            return (
              <button
                key={date.getTime()}
                type="button"
                role="gridcell"
                data-cal-day
                data-cal-ymd={ymd}
                className={`cal-cell${inMonth ? " in-month" : " out-month"}${isToday ? " today" : ""}${isSelected ? " selected" : ""}${n > 0 ? " has-tasks" : ""}`}
                onMouseEnter={(e) => onDayEnter(ymd, e)}
                onMouseLeave={onDayLeave}
                onClick={(e) => onDayClick(date, e)}
                aria-label={`${date.toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}${n > 0 ? `, ${n} scheduled task${n === 1 ? "" : "s"}` : ""}`}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={isSelected}
              >
                {n > 0 && (
                  <span className="cal-task-mark" aria-hidden>
                    <span className="cal-task-dot" />
                    {n > 1 ? <span className="cal-task-count">{n}</span> : null}
                  </span>
                )}
                <span className="cal-cell-num">{date.getDate()}</span>
              </button>
            );
          })}
        </div>

        {popover && popoverPos && (
          <div
            ref={popoverElRef}
            className="cal-popover"
            data-cal-popover
            style={{ top: popoverPos.top, left: popoverPos.left }}
            onMouseEnter={onPopoverEnter}
            onMouseLeave={onPopoverLeave}
            role="dialog"
            aria-label={`Tasks on ${formatScheduleLabel(popover.ymd)}`}
          >
            <div className="cal-popover-inner">
              <h3 className="cal-popover-title">{formatScheduleLabel(popover.ymd)}</h3>
              {tasksForYmd(popover.ymd).length === 0 ? (
                <p className="cal-popover-empty">No tasks scheduled for this day.</p>
              ) : (
                <ul className="cal-popover-list">
                  {tasksForYmd(popover.ymd).map((t) => (
                    <li key={t.id} className={`cal-popover-item${t.done ? " done" : ""}`}>
                      <span className="cal-popover-item-title">{t.title}</span>
                      {t.priority ? (
                        <span className={`tasks-priority-pill ${t.priority}`}>{t.priority}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              <Link to="/tasks" className="btn-soft cal-popover-link">
                Add or edit tasks
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
