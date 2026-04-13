import express from "express";
import cors from "cors";
import aiRoutes from "./aiRoutes.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));
app.use(express.json({ limit: "512kb" }));

app.use("/api/ai", aiRoutes);

app.get("/", (_req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"/><title>TaskAI API</title></head>
  <body style="font-family:system-ui,sans-serif;max-width:40rem;margin:2rem;line-height:1.5">
    <h1>TaskAI API</h1>
    <p>This server exposes JSON under <code>/api</code>. There is no web UI here.</p>
    <p>Open the app: <a href="http://localhost:5173">http://localhost:5173</a> (Vite dev server).</p>
    <p>Try: <a href="/api/health"><code>/api/health</code></a> · AI routes under <code>/api/ai/*</code> (set <code>ANTHROPIC_API_KEY</code> for Claude; otherwise heuristics).</p>
  </body>
</html>`);
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "taskai-backend" });
});

const server = app.listen(PORT, () => {
  console.log(`TaskAI API listening on http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("AI: using local heuristics (set ANTHROPIC_API_KEY for Claude).");
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. Stop the other process or pick a port:\n` +
        `  lsof -nP -iTCP:${PORT} -sTCP:LISTEN\n` +
        `  PORT=3002 npm run dev`,
    );
  } else {
    console.error(err);
  }
  process.exit(1);
});
