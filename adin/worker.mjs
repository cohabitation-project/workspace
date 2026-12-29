/**
 * ADIN Inference Worker
 *
 * Executes inference tasks using a local GGUF model via Python subprocess.
 * All model input is passed through stdin pipe — never interpolated into
 * shell commands. The Python script (infer.py) reads JSON from stdin and
 * writes JSON to stdout.
 *
 * Usage:
 *   node worker.mjs --test                    # self-test
 *   ADIN_MODEL=~/models/model.gguf node worker.mjs --test
 *
 * Setup:
 *   python3 -m venv ~/venv
 *   ~/venv/bin/pip install llama-cpp-python
 *   # Download a GGUF model to ~/models/
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const INFER_SCRIPT = join(__dirname, "infer.py");
const VENV_PYTHON = process.env.ADIN_PYTHON || join(process.env.HOME, "venv", "bin", "python3");
const MODEL_PATH = process.env.ADIN_MODEL || join(process.env.HOME, "models", "Qwen3-0.6B-Q4_K_M.gguf");

const CAPABILITIES = {
  "inference.completion": {
    model: MODEL_PATH.split("/").pop(),
    max_tokens: 500,
    runtime: "llama-cpp-python",
    node: process.env.HOSTNAME || "unknown",
  },
};

/**
 * Execute an inference task. All input via stdin pipe to Python subprocess.
 * No shell interpolation. Returns a promise with the result.
 */
function executeInference(task) {
  return new Promise((resolve) => {
    const { prompt, max_tokens = 100, temperature = 0.0 } = task.parameters || {};
    if (!prompt) return resolve({ success: false, error: "No prompt" });

    const input = JSON.stringify({ prompt, max_tokens, temperature });

    // Spawn Python with no shell — arguments are array, input via stdin
    const proc = spawn(VENV_PYTHON, [INFER_SCRIPT], {
      env: { ...process.env, ADIN_MODEL: MODEL_PATH },
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 60000,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d) => (stdout += d));
    proc.stderr.on("data", (d) => (stderr += d));

    // Write task to stdin and close
    proc.stdin.write(input);
    proc.stdin.end();

    proc.on("close", (code) => {
      if (code !== 0) {
        return resolve({
          success: false,
          error: (stderr || `exit code ${code}`).substring(0, 300),
          worker: CAPABILITIES["inference.completion"].node,
        });
      }
      try {
        const result = JSON.parse(stdout.trim());
        resolve({
          success: true,
          ...result,
          verified: "model_output",
          worker: CAPABILITIES["inference.completion"].node,
        });
      } catch (e) {
        resolve({
          success: false,
          error: `Invalid output: ${stdout.substring(0, 200)}`,
          worker: CAPABILITIES["inference.completion"].node,
        });
      }
    });

    proc.on("error", (err) => {
      resolve({
        success: false,
        error: err.message,
        worker: CAPABILITIES["inference.completion"].node,
      });
    });
  });
}

// Self-test
if (process.argv.includes("--test")) {
  console.log("=== ADIN Worker Self-Test ===");
  console.log("Python:", VENV_PYTHON, existsSync(VENV_PYTHON) ? "(found)" : "(MISSING)");
  console.log("Script:", INFER_SCRIPT, existsSync(INFER_SCRIPT) ? "(found)" : "(MISSING)");
  console.log("Model:", MODEL_PATH, existsSync(MODEL_PATH) ? "(found)" : "(MISSING)");
  console.log();

  const tests = [
    {
      name: "SMS classification",
      task: {
        parameters: {
          prompt: 'Classify: "Text Eli saying I love you." Return ONLY JSON: {"action":"...","recipient":"...","body":"..."} /no_think',
          max_tokens: 80,
        },
      },
      check: (r) => r.output && r.output.includes("Eli"),
    },
    {
      name: "App launch",
      task: {
        parameters: {
          prompt: 'Classify: "Open ChatGPT." Return ONLY JSON: {"action":"...","app":"..."} /no_think',
          max_tokens: 50,
        },
      },
      check: (r) => r.output && r.output.toLowerCase().includes("chatgpt"),
    },
    {
      name: "Empty prompt rejection",
      task: { parameters: { prompt: "" } },
      check: (r) => !r.success && r.error,
    },
  ];

  let passed = 0;
  for (const t of tests) {
    const result = await executeInference(t.task);
    const ok = t.check(result);
    console.log(`[${ok ? "PASS" : "FAIL"}] ${t.name}`);
    if (result.success) {
      console.log(`  Output: ${(result.output || "").substring(0, 120)}`);
      console.log(`  Load: ${result.load_ms}ms, Infer: ${result.infer_ms}ms, ${result.tok_per_sec} tok/s`);
    } else {
      console.log(`  Error: ${result.error}`);
    }
    if (ok) passed++;
    console.log();
  }

  console.log(`${passed}/${tests.length} tests passed`);
  process.exit(passed === tests.length ? 0 : 1);
}

export { CAPABILITIES, executeInference };
