#!/usr/bin/env node
import fs from "node:fs";
import { spawn } from "node:child_process";

const STATE_FILE = "/tmp/agent_deck_state.json";
const PID_FILE = "/tmp/agent_deck_wd.pid";
const DOCK_URL = ["http://", "127.0.0.1", ":8384/api/claude-status"].join("");
const STALL_MS = 60_000;

function pidAlive(pid) {
  if (!pid || pid <= 1) return true;
  try { process.kill(pid, 0); return true; } catch { return false; }
}

function loadState() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    const clean = Object.fromEntries(Object.entries(raw).filter(([, v]) => pidAlive(v.pid)));
    if (Object.keys(clean).length !== Object.keys(raw).length) saveState(clean);
    return clean;
  } catch { return {}; }
}

function saveState(data) {
  const tmp = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, STATE_FILE);
}

async function post(body) {
  try {
    await fetch(DOCK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {}
}

async function pushToDock(sessions) {
  const now = Date.now();
  const list = Object.values(sessions);

  if (!list.length) {
    return post({
      state: "not_running",
      tool: "AgentDeck",
      message: "No active agents",
      preview: "",
      timestamp: new Date(now).toISOString(),
    });
  }

  for (const s of list) {
    if (s.cat === "run" && now - s.updated > STALL_MS) s.cat = "stuck";
  }

  const stuck   = list.filter((s) => s.cat === "stuck");
  const waiting = list.filter((s) => s.cat === "wait");
  const running = list.filter((s) => s.cat === "run");
  const done    = list.filter((s) => s.cat === "done");

  let message = "";
  if (list.length === 1) {
    const s = list[0];
    const name = s.agent === "OpenCode" ? "OpenCode" : "Claude Code";
    if (s.cat === "stuck") {
      const secs = Math.floor((now - s.updated) / 1000);
      message = `${name}: STUCK (${secs}s)`;
    } else if (s.cat === "wait") {
      message = `${name}: Waiting`;
    } else if (s.cat === "run") {
      message = `${name}: ${s.detail || (s.isTool ? "Running" : "Thinking")}`;
    } else {
      message = `${name}: Finished`;
    }
  } else {
    const rows = list.map((s) => {
      const name = s.agent === "OpenCode" ? "OpenCode" : "Claude Code";
      if (s.cat === "stuck") return `${name}: STUCK`;
      if (s.cat === "wait")  return `${name}: Wait`;
      if (s.cat === "run")   return `${name}: ${s.detail || "Run"}`;
      return `${name}: Done`;
    });
    message = rows.join("\n");
  }

  let clawdState = "success";
  let toolName = "AgentDeck";
  if (stuck.length || waiting.length) {
    clawdState = "error";
    toolName = stuck.length ? "STUCK" : "Approval";
  } else if (running.length) {
    const activeTool = running.find((s) => s.isTool);
    clawdState = activeTool ? "tool" : "thinking";
    toolName = activeTool ? (activeTool.detail || activeTool.agent) : running[0].agent;
  }

  await post({
    state: clawdState,
    tool: toolName,
    message,
    preview: "",
    timestamp: new Date(now).toISOString(),
    session: {
      started_at: list.reduce((m, s) => (s.startedAt < m ? s.startedAt : m), list[0].startedAt),
      tool_calls: list.reduce((sum, s) => sum + (s.toolCalls || 0), 0),
    },
  });
}

function ensureWatchdog() {
  try {
    const pid = Number(fs.readFileSync(PID_FILE, "utf8").trim());
    if (pid && pidAlive(pid)) return;
  } catch {}
  const child = spawn(process.execPath, [new URL(import.meta.url).pathname, "--watchdog"], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
}

export async function reportAgent({ agent, state, detail = "", sid, pid = process.pid }) {
  if (/web.?search|web.?fetch/i.test(detail)) detail = "Web";
  const st = state.toLowerCase();
  const isTool = st === "running";
  const cat = ["running", "thinking", "working"].includes(st) ? "run"
            : ["waiting", "approval?", "blocked", "error"].includes(st) ? "wait"
            : "done";
  const sessions = loadState();

  // Key strictly by agent + terminal PID so sub-sessions inside one tab never count as 2 agents
  const key = (sid && sid.startsWith("t")) ? sid : `${agent}_${pid}`;

  if (st === "closed") {
    delete sessions[key];
  } else {
    const prev = sessions[key] || {};
    sessions[key] = {
      agent, cat, isTool, detail, pid,
      startedAt: prev.startedAt || new Date().toISOString(),
      toolCalls: (prev.toolCalls || 0) + (isTool ? 1 : 0),
      updated: Date.now(),
    };
  }
  saveState(sessions);
  await pushToDock(sessions);
  if (Object.keys(sessions).length > 0) ensureWatchdog();
}

const args = process.argv.slice(2);
if (args[0] === "--watchdog") {
  fs.writeFileSync(PID_FILE, String(process.pid));
  setInterval(async () => {
    const sessions = loadState();
    if (!Object.keys(sessions).length) {
      await pushToDock({});
      process.exit(0);
    }
    if (Object.values(sessions).some((s) => s.cat === "run" || s.cat === "stuck")) {
      await pushToDock(sessions);
    }
  }, 5000);
} else if (args[0] === "--claude-hook") {
  const raw = fs.readFileSync(0, "utf8").trim();
  if (raw) {
    const data = JSON.parse(raw);
    const ev = data.hook_event_name || "", tool = data.tool_name || "", ppid = process.ppid;
    if (ev === "PreToolUse") await reportAgent({ agent: "Claude", state: "Running", detail: tool, pid: ppid });
    else if (ev === "PostToolUse") await reportAgent({ agent: "Claude", state: "Thinking", detail: `Done: ${tool}`, pid: ppid });
    else if (ev === "Notification" || ev === "PermissionRequest") await reportAgent({ agent: "Claude", state: "Waiting", detail: tool || "Needs input", pid: ppid });
    else if (ev === "Stop") await reportAgent({ agent: "Claude", state: "Done", detail: "Finished", pid: ppid });
    else if (ev === "UserPromptSubmit") await reportAgent({ agent: "Claude", state: "Thinking", detail: "Thinking...", pid: ppid });
  }
} else if (args.length >= 2) {
  await reportAgent({ agent: args[0], state: args[1], detail: args[2] || "", sid: args[3], pid: Number(args[4]) || process.ppid });
}
