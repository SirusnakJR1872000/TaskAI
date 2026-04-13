/** @param {string} ymd */
function parseYmd(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** @param {Date} d */
function toYmd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** @param {string} [todayYmd] */
export function getTodayYmd(todayYmd) {
  if (todayYmd && /^\d{4}-\d{2}-\d{2}$/.test(todayYmd)) return todayYmd;
  return toYmd(new Date());
}

export function smartTaskFromRaw(raw) {
  const t = (raw || "").trim();
  if (!t) {
    return { title: "New task", description: "", priority: "medium" };
  }
  const firstLine = t.split(/\n/)[0].slice(0, 120);
  const rest = t.slice(firstLine.length).trim();
  let priority = "medium";
  const low = /\b(low|minor|someday|whenever)\b/i;
  const high = /\b(urgent|asap|critical|important|today|eod|deadline|blocker)\b/i;
  if (high.test(t)) priority = "high";
  else if (low.test(t)) priority = "low";
  return {
    title: firstLine.length > 80 ? `${firstLine.slice(0, 77)}…` : firstLine,
    description: rest.slice(0, 2000),
    priority,
  };
}

/** @param {unknown[]} tasks @param {string} todayYmd */
export function dailyBriefingFromTasks(tasks, todayYmd) {
  const list = Array.isArray(tasks) ? tasks : [];
  const today = getTodayYmd(todayYmd);
  const high = list.filter((x) => x && x.priority === "high" && !x.done).length;
  const overdue = list.filter((x) => {
    if (!x || x.done || !x.scheduledDate) return false;
    return x.scheduledDate < today;
  }).length;
  const dueToday = list.filter(
    (x) => x && !x.done && x.scheduledDate === today,
  ).length;
  const open = list.filter((x) => x && !x.done).length;
  const parts = [];
  if (open === 0) parts.push("You have no open tasks — nice and clear.");
  else {
    parts.push(`You have ${open} open task${open === 1 ? "" : "s"}.`);
    if (high) parts.push(`${high} high-priority.`);
    if (dueToday) parts.push(`${dueToday} scheduled today.`);
    if (overdue) parts.push(`${overdue} overdue — worth tackling first.`);
  }
  return parts.join(" ");
}

/** @param {string} title @param {string} description */
export function suggestPriority(title, description) {
  const t = `${title || ""} ${description || ""}`.toLowerCase();
  if (/\b(urgent|asap|critical|blocker|p0|today|eod)\b/.test(t)) return { priority: "high" };
  if (/\b(low|minor|nice to have|whenever|someday)\b/.test(t)) return { priority: "low" };
  if (t.length > 120) return { priority: "medium" };
  return { priority: "medium" };
}

/**
 * Very small NL date resolver (fallback when Claude unavailable).
 * @param {string} text
 * @param {string} refYmd
 */
export function parseDeadlineText(text, refYmd) {
  const raw = (text || "").trim().toLowerCase();
  if (!raw) return { scheduledDate: null, explanation: "Empty input." };

  const ref = parseYmd(getTodayYmd(refYmd));
  const addDays = (n) => {
    const d = new Date(ref);
    d.setDate(d.getDate() + n);
    return toYmd(d);
  };

  if (raw === "today") return { scheduledDate: addDays(0), explanation: "Interpreted as today." };
  if (raw === "tomorrow") return { scheduledDate: addDays(1), explanation: "Interpreted as tomorrow." };
  if (/\bnext week\b/.test(raw)) return { scheduledDate: addDays(7), explanation: "Roughly one week out." };
  if (/\bend of (this )?week\b/.test(raw)) {
    const d = new Date(ref);
    const day = d.getDay();
    const add = day === 0 ? 0 : 7 - day;
    d.setDate(d.getDate() + add);
    return { scheduledDate: toYmd(d), explanation: "End of this calendar week (Sunday)." };
  }
  if (/\bfriday\b/.test(raw)) {
    const d = new Date(ref);
    const target = 5;
    let add = (target - d.getDay() + 7) % 7;
    if (add === 0) add = 7;
    d.setDate(d.getDate() + add);
    return { scheduledDate: toYmd(d), explanation: "Next Friday from reference date." };
  }

  const iso = raw.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return { scheduledDate: iso[1], explanation: "Parsed ISO date from text." };

  return {
    scheduledDate: null,
    explanation: "Could not resolve a date locally. Try a phrase like “tomorrow” or YYYY-MM-DD, or set ANTHROPIC_API_KEY for smarter parsing.",
  };
}

/** @param {string} title @param {string} description */
export function breakdownTask(title, description) {
  const base = (title || "Task").trim();
  const desc = (description || "").trim();
  const chunks = desc
    ? desc.split(/[.;]\s+/).filter(Boolean).slice(0, 4)
    : [];
  const titles =
    chunks.length >= 3
      ? chunks.slice(0, 5).map((c, i) => (c.length > 80 ? `${c.slice(0, 77)}…` : c))
      : [
          `Clarify scope for: ${base}`,
          `Identify dependencies for: ${base}`,
          `Draft first version for: ${base}`,
          `Review and ship: ${base}`,
        ];
  return { subtasks: titles.map((t) => ({ title: t })) };
}

/**
 * @param {string} query
 * @param {unknown[]} tasks
 * @param {string} todayYmd
 */
export function naturalFilterTasks(query, tasks, todayYmd) {
  const q = (query || "").toLowerCase();
  const list = Array.isArray(tasks) ? tasks : [];
  const today = getTodayYmd(todayYmd);
  if (!q.trim()) return { matchingIds: list.map((t) => t?.id).filter(Boolean) };

  const ids = [];
  for (const t of list) {
    if (!t?.id) continue;
    let ok = true;
    if (/\bhigh[\s-]?priority\b|\bhigh\b/.test(q) && t.priority !== "high") ok = false;
    if (/\bmedium[\s-]?priority\b/.test(q) && t.priority !== "medium") ok = false;
    if (/\blow[\s-]?priority\b/.test(q) && t.priority !== "low") ok = false;
    if (/\bdone\b|\bcompleted\b/.test(q) && !t.done) ok = false;
    if (/\bopen\b|\bto[\s-]?do\b|\bincomplete\b/.test(q) && t.done) ok = false;
    if (/\boverdue\b/.test(q)) {
      if (!t.scheduledDate || t.done || t.scheduledDate >= today) ok = false;
    }
    if (/\btoday\b/.test(q) && t.scheduledDate !== today) ok = false;
    const words = q
      .replace(/\b(high|medium|low|priority|overdue|done|open|tasks?|show|me|the|my)\b/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2);
    for (const w of words) {
      const hay = `${t.title || ""} ${t.description || ""}`.toLowerCase();
      if (!hay.includes(w)) ok = false;
    }
    if (ok) ids.push(t.id);
  }
  return { matchingIds: ids };
}

/** @param {unknown[]} tasks @param {string} todayYmd */
export function overdueRisksHeuristic(tasks, todayYmd) {
  const list = Array.isArray(tasks) ? tasks : [];
  const today = getTodayYmd(todayYmd);
  const alerts = [];
  for (const t of list) {
    if (!t?.id || t.done || !t.scheduledDate) continue;
    if (t.scheduledDate < today) {
      alerts.push({
        taskId: t.id,
        severity: t.priority === "high" ? "high" : "medium",
        message: `"${(t.title || "Task").slice(0, 48)}" is overdue (${t.scheduledDate}).`,
      });
    } else if (t.scheduledDate === today && t.priority === "high") {
      alerts.push({
        taskId: t.id,
        severity: "medium",
        message: `"${(t.title || "Task").slice(0, 48)}" is due today with high priority.`,
      });
    }
  }
  return { alerts };
}
