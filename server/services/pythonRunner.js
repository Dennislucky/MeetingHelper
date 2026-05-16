import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { modelCacheDir, rootDir } from "../config.js";

export async function runPythonJsonScript(scriptName, args = [], extraEnv = {}) {
  await mkdir(modelCacheDir, { recursive: true });

  return new Promise((resolve) => {
    const child = spawn("python", [join(rootDir, "server", scriptName), ...args], {
      env: {
        ...process.env,
        HF_HOME: process.env.HF_HOME || modelCacheDir,
        TRANSFORMERS_CACHE: process.env.TRANSFORMERS_CACHE || modelCacheDir,
        PYTHONIOENCODING: process.env.PYTHONIOENCODING || "utf-8",
        PYTHONUTF8: process.env.PYTHONUTF8 || "1",
        ...extraEnv,
      },
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("close", (code) => {
      if (code !== 0) {
        resolve({ ok: false, error: parseErrorOutput(stderr) || stderr || "Python 执行失败" });
        return;
      }

      try {
        resolve({ ok: true, data: parseJsonFromOutput(stdout) });
      } catch {
        resolve({ ok: false, error: "Python 输出解析失败", raw: stdout });
      }
    });
  });
}

function parseJsonFromOutput(stdout) {
  const trimmed = stdout.trim();
  if (!trimmed) {
    throw new Error("empty stdout");
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    const lines = trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const line = lines[index];
      if (!line.startsWith("{") && !line.startsWith("[")) {
        continue;
      }
      return JSON.parse(line);
    }

    throw new Error("no json payload found");
  }
}

function parseErrorOutput(stderr) {
  const trimmed = String(stderr || "").trim();
  if (!trimmed) {
    return "";
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    if (!line.startsWith("{")) {
      continue;
    }

    try {
      const parsed = JSON.parse(line);
      return parsed.message || parsed.error || line;
    } catch {
      return line;
    }
  }

  return lines[lines.length - 1];
}