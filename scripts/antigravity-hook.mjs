#!/usr/bin/env node
/**
 * Antik Notch — Google Antigravity Lifecycle Hook Bridge
 * Reads hook JSON from stdin and forwards normalized live state to
 * Antik's local HTTP listener (http://127.0.0.1:47891/hook).
 * Always exits quickly and prints "{}" so it never blocks or alters Antigravity.
 */

import http from "node:http";
import path from "node:path";

const PORT = Number(process.env.ANTIK_HOOK_PORT || 47891);

function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", () => resolve(data));
    setTimeout(() => resolve(data), 150);
  });
}

function basenameSafe(p) {
  if (!p || typeof p !== "string") return "";
  return path.basename(p.replace(/[\\/]+$/, ""));
}

function firstLine(str, max = 64) {
  if (!str || typeof str !== "string") return "";
  const line = str.split(/\r?\n/).find((l) => l.trim().length > 0) || "";
  return line.trim().slice(0, max);
}

function detectLang(filePath) {
  const ext = path.extname(filePath || "").toLowerCase().replace(".", "");
  const map = {
    ts: "TS",
    tsx: "TSX",
    js: "JS",
    jsx: "JSX",
    rs: "RS",
    py: "PY",
    go: "GO",
    css: "CSS",
    html: "HTML",
    json: "JSON",
    md: "MD",
    sql: "SQL",
    sh: "SH",
    ps1: "PS1",
  };
  return map[ext] || (ext ? ext.toUpperCase().slice(0, 4) : "FILE");
}

function normalizePayload(raw) {
  const event = raw.hookEventName || "Unknown";
  const cwd = raw.cwd || (Array.isArray(raw.workspacePaths) ? raw.workspacePaths[0] : "") || "";
  const workspace = basenameSafe(cwd) || "antigravity";
  const tool = raw.toolCall || null;
  const toolName = tool?.name || "";
  const args = tool?.args || {};

  let phase = "reading";
  let stepIndex = 0; // 0: Read, 1: Edit, 2: Test, 3: Done
  let filePath = "";
  let fileName = "";
  let fileLang = "";
  let diffRemoved = "";
  let diffAdded = "";
  let command = "";

  if (toolName) {
    if (/edit|write|replace|patch|create/i.test(toolName)) {
      phase = "editing";
      stepIndex = 1;
      filePath = args.Path || args.path || args.TargetFile || "";
      fileName = basenameSafe(filePath);
      fileLang = detectLang(filePath);
      if (args.Target || args.Replacement) {
        diffRemoved = firstLine(args.Target);
        diffAdded = firstLine(args.Replacement);
      } else if (Array.isArray(args.Edits) && args.Edits[0]) {
        diffRemoved = firstLine(args.Edits[0].Target);
        diffAdded = firstLine(args.Edits[0].Replacement);
      } else if (args.Content) {
        diffAdded = firstLine(args.Content);
      }
    } else if (/run_command|terminal|shell|exec/i.test(toolName)) {
      command = String(args.CommandLine || args.command || "").slice(0, 80);
      phase = /test|vitest|jest|pytest|cargo test|npm test|build|check|tsc/i.test(command)
        ? "testing"
        : "running";
      stepIndex = 2;
    } else {
      phase = "reading";
      stepIndex = 0;
      filePath = args.Path || args.path || "";
      fileName = basenameSafe(filePath);
      fileLang = detectLang(filePath);
    }
  }

  if (event === "Stop") {
    phase = raw.terminationReason === "ERROR" ? "error" : "done";
    stepIndex = 3;
  } else if (event === "SessionStart" || event === "PreInvocation") {
    phase = "reading";
    stepIndex = 0;
  }

  return {
    event,
    conversationId: raw.conversationId || "",
    workspace,
    cwd,
    modelName: raw.modelName || "Antigravity",
    lastUserInput: typeof raw.lastUserInput === "string" ? raw.lastUserInput.slice(0, 120) : "",
    toolName,
    phase,
    stepIndex,
    fileName,
    fileLang,
    diffRemoved,
    diffAdded,
    command,
    error: raw.error || "",
    terminationReason: raw.terminationReason || "",
    timestamp: Date.now(),
  };
}

function postHook(payload) {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: PORT,
        path: "/hook",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
        timeout: 250,
      },
      (res) => {
        res.resume();
        resolve();
      }
    );
    req.on("error", () => resolve());
    req.on("timeout", () => {
      req.destroy();
      resolve();
    });
    req.write(body);
    req.end();
  });
}

async function main() {
  try {
    const rawText = await readStdin();
    if (rawText.trim()) {
      const parsed = JSON.parse(rawText);
      const normalized = normalizePayload(parsed);
      await postHook(normalized);
    }
  } catch {
    // Ignore errors so Antigravity is never disrupted
  }
  process.stdout.write("{}\n");
}

main();
