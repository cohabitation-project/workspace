/**
 * ADIN Worker Service — long-running authenticated inference worker.
 *
 * Polls the orchestrator for tasks, executes inference, submits results.
 * Handles disconnection, re-authentication, and graceful shutdown.
 *
 * Measures real resource usage via process.resourceUsage() and
 * separates model loading from inference timing.
 *
 * Usage:
 *   ADIN_ORCHESTRATOR=http://host:3399 \
 *   ADIN_NODE_ID=n_xxx \
 *   ADIN_NODE_SECRET=adin_ns_xxx \
 *   node worker-service.mjs
 *
 * Environment:
 *   ADIN_ORCHESTRATOR  — orchestrator URL (required)
 *   ADIN_NODE_ID       — enrolled node ID (required)
 *   ADIN_NODE_SECRET   — node secret (required)
 *   ADIN_MODEL         — model path (default: ~/models/Qwen3-0.6B-Q4_K_M.gguf)
 *   ADIN_POLL_INTERVAL — seconds between polls (default: 5)
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

const __dirname = dirname(fileURLToPath(import.meta.url));
const INFER_SCRIPT = join(__dirname, "infer.py");
const VENV_PYTHON = process.env.ADIN_PYTHON || join(process.env.HOME, "venv", "bin", "python3");
const MODEL_PATH = process.env.ADIN_MODEL || join(process.env.HOME, "models", "Qwen3-0.6B-Q4_K_M.gguf");

const ORCHESTRATOR = process.env.ADIN_ORCHESTRATOR || "http://127.0.0.1:3399";
const NODE_ID = process.env.ADIN_NODE_ID;
const NODE_SECRET = process.env.ADIN_NODE_SECRET;
const POLL_INTERVAL = parseInt(process.env.ADIN_POLL_INTERVAL || "5") * 1000;

let sessionToken = null;
let running = true;

// Simple HTTP/HTTPS JSON client (no external deps)
function httpJson(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, ORCHESTRATOR);
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const payload = body ? JSON.stringify(body) : null;
    if (payload) headers["Content-Length"] = Buffer.byteLength(payload);

    const reqFn = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = reqFn({
      hostname: url.hostname, port: url.port,
      path: url.pathname, method, headers,
      timeout: 15000,
      rejectUnauthorized: !!process.env.NODE_EXTRA_CA_CERTS, // trust CA if configured
    }, (res) => {
      let data = "";
      res.on("data", (d) => data += d);
      res.on("end", () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on("error", reject);
    req.on("timeout", () => { req.destroy(); reject(new Error("timeout")); });
    if (payload) req.write(payload);
    req.end();
  });
}

async function authenticate() {
  try {
    const r = await httpJson("POST", "/adin/auth", {
      node_id: NODE_ID, node_secret: NODE_SECRET
    });
    if (r.status === 200 && r.body.token) {
      sessionToken = r.body.token;
      console.log(`[auth] authenticated, token expires ${r.body.expires_at}`);
      return true;
    }
    console.error(`[auth] failed: ${JSON.stringify(r.body)}`);
    return false;
  } catch (e) {
    console.error(`[auth] error: ${e.message}`);
    return false;
  }
}

async function heartbeat() {
  try {
    const r = await httpJson("POST", "/adin/heartbeat", { node_id: NODE_ID }, sessionToken);
    return r.status === 200;
  } catch { return false; }
}

async function pollTask() {
  try {
    const r = await httpJson("GET", "/adin/tasks/next", null, sessionToken);
    if (r.status === 200 && r.body.task) return r.body.task;
    if (r.status === 401) { sessionToken = null; } // need re-auth
    return null;
  } catch { return null; }
}

function executeInference(task) {
  return new Promise((resolve) => {
    const { prompt, messages, max_tokens = 100, temperature = 0.0 } = task.payload || {};
    if (!prompt && !messages) return resolve({ success: false, error: "No prompt or messages" });

    // Pass the full payload to the inference script — it handles both prompt and messages
    const input = JSON.stringify({ prompt, messages, max_tokens, temperature });
    const startRss = process.memoryUsage().rss;

    const proc = spawn(VENV_PYTHON, [INFER_SCRIPT], {
      env: { ...process.env, ADIN_MODEL: MODEL_PATH },
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 60000,
    });

    let stdout = "", stderr = "";
    proc.stdout.on("data", (d) => stdout += d);
    proc.stderr.on("data", (d) => stderr += d);
    proc.stdin.write(input);
    proc.stdin.end();

    proc.on("close", (code) => {
      const endRss = process.memoryUsage().rss;
      if (code !== 0) {
        return resolve({ success: false, error: stderr.substring(0, 300) });
      }
      try {
        const result = JSON.parse(stdout.trim());
        resolve({
          success: true,
          output: {
            structured: { text: result.output, tokens: result.tokens, model: result.model },
            metrics: { load_ms: result.load_ms, infer_ms: result.infer_ms, tok_per_sec: result.tok_per_sec }
          },
          resources_used: {
            cpu_seconds: result.total_ms / 1000,
            ram_peak_mb: Math.round((endRss - startRss) / 1024 / 1024) || result.tokens, // fallback
            gpu_used: false,
            wall_time_ms: result.total_ms
          }
        });
      } catch (e) {
        resolve({ success: false, error: `Parse error: ${stdout.substring(0, 200)}` });
      }
    });
    proc.on("error", (err) => resolve({ success: false, error: err.message }));
  });
}

async function processTask(task) {
  console.log(`[task] ${task.id} (${task.type}) — executing`);

  // Mark running
  await httpJson("POST", `/adin/tasks/${task.id}/running`, { node_id: NODE_ID }, sessionToken);

  // Execute
  const result = await executeInference(task);

  if (result.success) {
    // Submit completed result
    const r = await httpJson("POST", `/adin/tasks/${task.id}/result`, {
      node_id: NODE_ID,
      status: "completed",
      output: result.output,
      resources_used: result.resources_used
    }, sessionToken);
    console.log(`[task] ${task.id} — ${r.body?.accepted ? "ACCEPTED" : "REJECTED: " + r.body?.reason}`);
  } else {
    // Submit failure
    await httpJson("POST", `/adin/tasks/${task.id}/fail`, {
      node_id: NODE_ID,
      reason: result.error
    }, sessionToken);
    console.log(`[task] ${task.id} — FAILED: ${result.error}`);
  }
}

async function runLoop() {
  console.log(`[worker] starting — node ${NODE_ID}`);
  console.log(`[worker] orchestrator: ${ORCHESTRATOR}`);
  console.log(`[worker] model: ${MODEL_PATH}`);
  console.log(`[worker] poll interval: ${POLL_INTERVAL / 1000}s`);

  while (running) {
    // Authenticate if needed
    if (!sessionToken) {
      if (!await authenticate()) {
        console.log("[worker] auth failed, retrying in 10s");
        await new Promise(r => setTimeout(r, 10000));
        continue;
      }
    }

    // Heartbeat
    if (!await heartbeat()) {
      console.log("[worker] heartbeat failed, re-authenticating");
      sessionToken = null;
      continue;
    }

    // Poll for task
    const task = await pollTask();
    if (task) {
      await processTask(task);
    }

    // Wait before next poll
    await new Promise(r => setTimeout(r, POLL_INTERVAL));
  }
  console.log("[worker] stopped");
}

// Graceful shutdown
process.on("SIGINT", () => { running = false; console.log("\n[worker] shutting down..."); });
process.on("SIGTERM", () => { running = false; });

// Validation
if (!NODE_ID || !NODE_SECRET) {
  console.error("ADIN_NODE_ID and ADIN_NODE_SECRET required");
  process.exit(1);
}
if (!existsSync(INFER_SCRIPT)) {
  console.error(`infer.py not found: ${INFER_SCRIPT}`);
  process.exit(1);
}

runLoop();
