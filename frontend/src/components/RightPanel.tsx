import { useEffect, useState } from "react";
import { Pencil, Sparkles, Loader2, AlertTriangle } from "lucide-react";
import { useTasks } from "../context/TasksContext";
import { toYmd } from "../lib/calendarUtils";
import { postAi } from "../lib/aiApi";

type RiskAlert = { taskId: string; message: string; severity: string };

function DailyBriefingWidget() {
  const { tasks } = useTasks();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ymd = toYmd(new Date());
    const cacheKey = `taskai.briefing.${ymd}`;
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const j = JSON.parse(raw) as { text?: string };
        if (j?.text) {
          setText(j.text);
          setLoading(false);
        }
      }
    } catch {
      /* ignore */
    }

    let cancelled = false;
    setLoading(true);
    postAi<{ text: string }>("/daily-briefing", { tasks, today: ymd })
      .then((r) => {
        if (cancelled) return;
        const t = r.text || "No summary available.";
        setText(t);
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ text: t, at: Date.now() }));
        } catch {
          /* ignore */
        }
      })
      .catch(() => {
        if (!cancelled) setText("Could not load briefing. Start the backend and try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tasks]);

  return (
    <div className="widget">
      <div className="widget-header-gradient">
        <h4>
          <Sparkles size={16} className="ai-inline-icon" aria-hidden />
          Daily briefing
        </h4>
      </div>
      <div className="widget-body">
        {loading && !text ? (
          <p className="briefing-loading">
            <Loader2 className="ai-spin" size={16} aria-hidden /> Summarizing your day…
          </p>
        ) : (
          <p className="note-text briefing-text">{text}</p>
        )}
        <p className="note-time">Updates when tasks change · cached per day</p>
      </div>
    </div>
  );
}

export function RightPanel() {
  const { tasks } = useTasks();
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

  return (
    <aside className="right-panel">
      <DailyBriefingWidget />

      <div className="widget">
        <div className="widget-body">
          <h4 className="widget-title">Today Note</h4>
          <p className="note-text">Going to the company offsite — block morning for travel.</p>
          <p className="note-time">20min ago</p>
          <div className="note-actions">
            <button type="button" className="btn-soft">
              I&apos;m going
            </button>
            <button type="button" className="icon-btn" aria-label="Edit note">
              <Pencil size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="widget">
        <div className="widget-body">
          <h4 className="widget-title">My Files</h4>
          <p className="empty-files">You have not added a file yet</p>
          <div className="file-icons" aria-hidden>
            <span className="file-icon word">W</span>
            <span className="file-icon figma">F</span>
            <span className="file-icon notion">N</span>
            <span className="file-icon ps">Ps</span>
          </div>
          <button type="button" className="btn-add-file">
            Add file
          </button>
        </div>
      </div>

      <div className="widget activity-widget">
        <div className="widget-body">
          <div className="activity-head">
            <div className="activity-stat">
              <span className="trophy" aria-hidden>
                🏆
              </span>
              <div>
                <strong>13 Tasks Completed</strong>
                <small>Last 30 days</small>
              </div>
            </div>
            <button type="button" className="btn-report">
              Get the report
              <span aria-hidden>→</span>
            </button>
          </div>

          {risks.length > 0 && (
            <div className="activity-risks" role="region" aria-label="AI risk alerts">
              <div className="activity-risks-title">
                <AlertTriangle size={14} aria-hidden />
                AI risk alerts
              </div>
              <ul className="activity-risks-list">
                {risks.slice(0, 5).map((a) => (
                  <li key={a.taskId}>{a.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="chart-wrap">
            <span className="chart-label-apr">80%</span>
            <svg className="chart-svg" viewBox="0 0 280 100" preserveAspectRatio="none">
              <defs>
                <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(59,130,246,0.35)" />
                  <stop offset="100%" stopColor="rgba(59,130,246,0)" />
                </linearGradient>
              </defs>
              <path
                d="M0,75 L46,68 L92,72 L138,35 L184,50 L230,42 L280,30"
                fill="none"
                stroke="rgba(59,130,246,0.5)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M0,75 L46,68 L92,72 L138,35 L184,50 L230,42 L280,30 L280,100 L0,100 Z"
                fill="url(#lineGrad)"
              />
              <circle cx="138" cy="35" r="4" fill="#3b82f6" stroke="#0a0e14" strokeWidth="2" />
            </svg>
            <svg
              style={{ position: "absolute", left: 0, right: 0, bottom: 4, height: 20 }}
              viewBox="0 0 280 20"
            >
              {["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((m, i) => (
                <text
                  key={m}
                  x={23 + i * 46}
                  y="14"
                  fill="#8b9cb3"
                  fontSize="10"
                  textAnchor="middle"
                >
                  {m}
                </text>
              ))}
            </svg>
          </div>
        </div>
      </div>
    </aside>
  );
}
