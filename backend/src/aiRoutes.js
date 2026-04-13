import { Router } from "express";
import { callClaude, extractJsonObject } from "./ai/claude.js";
import {
  smartTaskFromRaw,
  dailyBriefingFromTasks,
  suggestPriority,
  parseDeadlineText,
  breakdownTask,
  naturalFilterTasks,
  overdueRisksHeuristic,
  getTodayYmd,
} from "./ai/heuristics.js";

const router = Router();

router.post("/smart-task", async (req, res) => {
  const raw = String(req.body?.raw ?? "");
  if (!raw.trim()) {
    return res.status(400).json({ error: "raw is required" });
  }

  const prompt = `Convert the user's rough task idea into JSON with keys: title (string), description (string), priority (one of: low, medium, high).
User idea:
${raw.slice(0, 4000)}`;

  const text = await callClaude(prompt, { maxTokens: 500 });
  const parsed = text ? extractJsonObject(text) : null;
  if (parsed?.title && parsed?.priority) {
    return res.json({
      title: String(parsed.title).slice(0, 200),
      description: String(parsed.description ?? "").slice(0, 2000),
      priority: ["low", "medium", "high"].includes(parsed.priority) ? parsed.priority : "medium",
      source: "claude",
    });
  }

  const h = smartTaskFromRaw(raw);
  res.json({ ...h, source: "heuristic" });
});

router.post("/daily-briefing", async (req, res) => {
  const tasks = req.body?.tasks ?? [];
  const todayYmd = getTodayYmd(req.body?.today);

  const prompt = `Summarize this task list for the user in 2-4 short sentences, conversational. Today is ${todayYmd}. Mention open count, high priority count, due today, overdue if any.
Tasks JSON:
${JSON.stringify(tasks).slice(0, 12000)}`;

  const text = await callClaude(prompt, { maxTokens: 350 });
  if (text) {
    return res.json({ text, source: "claude" });
  }
  res.json({
    text: dailyBriefingFromTasks(tasks, todayYmd),
    source: "heuristic",
  });
});

router.post("/suggest-priority", async (req, res) => {
  const title = String(req.body?.title ?? "");
  const description = String(req.body?.description ?? "");

  const prompt = `Given this task title and description, respond with JSON only: {"priority":"low"|"medium"|"high"}
Title: ${title.slice(0, 400)}
Description: ${description.slice(0, 2000)}`;

  const text = await callClaude(prompt, { maxTokens: 120 });
  const parsed = text ? extractJsonObject(text) : null;
  if (parsed?.priority && ["low", "medium", "high"].includes(parsed.priority)) {
    return res.json({ priority: parsed.priority, source: "claude" });
  }
  res.json({ ...suggestPriority(title, description), source: "heuristic" });
});

router.post("/parse-deadline", async (req, res) => {
  const text = String(req.body?.text ?? "");
  const ref = getTodayYmd(req.body?.referenceDate);

  const prompt = `Interpret the user's natural language date relative to reference date ${ref} (YYYY-MM-DD). Return JSON only: {"scheduledDate":"YYYY-MM-DD"|null,"explanation":"short string"}
Rules: scheduledDate is calendar date in the same timezone assumption as reference, or null if impossible.
User phrase: ${text.slice(0, 500)}`;

  const out = await callClaude(prompt, { maxTokens: 200 });
  const parsed = out ? extractJsonObject(out) : null;
  if (parsed && Object.prototype.hasOwnProperty.call(parsed, "scheduledDate")) {
    const sd = parsed.scheduledDate;
    const ok = sd === null || (typeof sd === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sd));
    if (ok) {
      return res.json({
        scheduledDate: sd,
        explanation: String(parsed.explanation ?? "").slice(0, 200),
        source: "claude",
      });
    }
  }
  const h = parseDeadlineText(text, ref);
  res.json({ ...h, source: "heuristic" });
});

router.post("/breakdown-task", async (req, res) => {
  const title = String(req.body?.title ?? "");
  const description = String(req.body?.description ?? "");

  const prompt = `Break this task into 3-5 concrete subtasks. Return JSON only: {"subtasks":[{"title":"..."}]}
Task title: ${title.slice(0, 400)}
Description: ${description.slice(0, 2000)}`;

  const text = await callClaude(prompt, { maxTokens: 500 });
  const parsed = text ? extractJsonObject(text) : null;
  if (parsed?.subtasks && Array.isArray(parsed.subtasks)) {
    const subtasks = parsed.subtasks
      .map((s) => ({ title: String(s?.title ?? "").trim() }))
      .filter((s) => s.title)
      .slice(0, 8);
    if (subtasks.length) {
      return res.json({ subtasks, source: "claude" });
    }
  }
  const h = breakdownTask(title, description);
  res.json({ ...h, source: "heuristic" });
});

router.post("/natural-filter", async (req, res) => {
  const query = String(req.body?.query ?? "");
  const tasks = req.body?.tasks ?? [];
  const todayYmd = getTodayYmd(req.body?.today);

  const prompt = `User wants to filter tasks with this natural language query: "${query.slice(0, 400)}"
Tasks (id, title, description, priority, done, scheduledDate):
${JSON.stringify(tasks).slice(0, 14000)}
Return JSON only: {"matchingIds":["task id strings that match the query"]}`;

  const text = await callClaude(prompt, { maxTokens: 600 });
  const parsed = text ? extractJsonObject(text) : null;
  if (parsed?.matchingIds && Array.isArray(parsed.matchingIds)) {
    const ids = parsed.matchingIds.map(String).filter(Boolean);
    return res.json({ matchingIds: ids, source: "claude" });
  }
  const h = naturalFilterTasks(query, tasks, todayYmd);
  res.json({ ...h, source: "heuristic" });
});

router.post("/overdue-risks", async (req, res) => {
  const tasks = req.body?.tasks ?? [];
  const todayYmd = getTodayYmd(req.body?.today);

  const prompt = `Today is ${todayYmd}. Tasks JSON includes scheduledDate (YYYY-MM-DD), priority, done.
Return JSON only: {"alerts":[{"taskId":"...","severity":"low"|"medium"|"high","message":"short risk note"}]}
Flag overdue items and items due soon that look at risk given priority. Max 8 alerts.
${JSON.stringify(tasks).slice(0, 14000)}`;

  const text = await callClaude(prompt, { maxTokens: 600 });
  const parsed = text ? extractJsonObject(text) : null;
  if (parsed?.alerts && Array.isArray(parsed.alerts)) {
    const alerts = parsed.alerts
      .filter((a) => a?.taskId && a?.message)
      .map((a) => ({
        taskId: String(a.taskId),
        severity: ["low", "medium", "high"].includes(a.severity) ? a.severity : "medium",
        message: String(a.message).slice(0, 200),
      }))
      .slice(0, 12);
    if (alerts.length) {
      return res.json({ alerts, source: "claude" });
    }
  }
  const h = overdueRisksHeuristic(tasks, todayYmd);
  res.json({ ...h, source: "heuristic" });
});

export default router;
