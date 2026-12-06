import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentSnapshot, HookInstallStatus } from "../types";
import {
  acknowledgeAntigravityDone,
  checkAntigravityHooks,
  getAntigravityState,
  installAntigravityHooks,
  listenEvent,
  resetAntigravityIdle,
} from "../lib/tauri";
import { playGentleChime } from "../lib/uzbek";

const INITIAL_SNAPSHOT: AgentSnapshot = {
  status: "idle",
  phase: "idle",
  stepIndex: 0,
  workspace: "antik-notch",
  cwd: "",
  modelName: "Antigravity",
  summary: "",
  toolName: "",
  fileName: "",
  fileLang: "",
  diffRemoved: "",
  diffAdded: "",
  command: "",
  jobsToday: 0,
  startedAt: null,
  updatedAt: Date.now(),
  conversationId: "",
  source: "idle",
};

export function useAntigravity() {
  const [agent, setAgent] = useState<AgentSnapshot>(INITIAL_SNAPSHOT);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [hookStatus, setHookStatus] = useState<HookInstallStatus>({
    installed: false,
    brainDetected: false,
    sessionsCount: 0,
    serverRunning: false,
    hooksPath: "~/.gemini/config/hooks.json",
    scriptPath: "~/.antik-notch/antigravity-hook.mjs",
    message: "Tekshirilmoqda...",
  });
  const [installingHooks, setInstallingHooks] = useState(false);

  const demoTimersRef = useRef<number[]>([]);
  const fadeTimerRef = useRef<number | null>(null);
  const prevStatusRef = useRef(agent.status);

  const clearDemoTimers = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  }, []);

  // Load initial state & hook status, subscribe to live Tauri events
  useEffect(() => {
    let mounted = true;
    let unlistenState: (() => void) | null = null;
    let unlistenHooks: (() => void) | null = null;

    getAntigravityState().then((snap) => {
      if (mounted && snap) setAgent(snap);
    });

    checkAntigravityHooks().then((status) => {
      if (mounted) setHookStatus(status);
    });

    listenEvent<AgentSnapshot>("antigravity-state", (snap) => {
      if (mounted) setAgent(snap);
    }).then((fn) => {
      unlistenState = fn;
    });

    listenEvent("hooks-updated", () => {
      checkAntigravityHooks().then((s) => mounted && setHookStatus(s));
    }).then((fn) => {
      unlistenHooks = fn;
    });

    return () => {
      mounted = false;
      unlistenState?.();
      unlistenHooks?.();
    };
  }, []);

  // Chime when an agent job finishes
  useEffect(() => {
    if (prevStatusRef.current === "working" && agent.status === "done_unread") {
      playGentleChime("done");
    }
    prevStatusRef.current = agent.status;
  }, [agent.status]);

  // Live elapsed timer while working
  useEffect(() => {
    if (agent.status !== "working" || !agent.startedAt) return;
    const update = () => {
      setElapsedSecs(Math.max(0, Math.floor((Date.now() - (agent.startedAt ?? Date.now())) / 1000)));
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [agent.status, agent.startedAt]);

  // Auto-fade from green (done_viewed) back to idle after 6.5s
  useEffect(() => {
    if (fadeTimerRef.current) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (agent.status === "done_viewed") {
      fadeTimerRef.current = window.setTimeout(() => {
        resetAntigravityIdle().then((snap) => {
          if (snap) {
            setAgent(snap);
          } else {
            setAgent((prev) => ({
              ...prev,
              status: "idle",
              phase: "idle",
              stepIndex: 0,
              startedAt: null,
            }));
          }
        });
      }, 6500);
    }
    return () => {
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    };
  }, [agent.status]);

  const acknowledgeDone = useCallback(async () => {
    if (agent.status !== "done_unread") return;
    const snap = await acknowledgeAntigravityDone();
    if (snap) {
      setAgent(snap);
    } else {
      setAgent((prev) => ({ ...prev, status: "done_viewed", updatedAt: Date.now() }));
    }
  }, [agent.status]);

  const refreshHookStatus = useCallback(async () => {
    const status = await checkAntigravityHooks();
    setHookStatus(status);
  }, []);

  const handleInstallHooks = useCallback(async () => {
    setInstallingHooks(true);
    try {
      const status = await installAntigravityHooks();
      setHookStatus(status);
    } finally {
      setInstallingHooks(false);
    }
  }, []);

  /**
   * Simulates the full TwoCode Antigravity lifecycle (Reading -> Editing diff -> Testing -> Done Blue -> Viewed Green)
   * Great for testing and recording GitHub README demos!
   */
  const runDemoSimulation = useCallback(() => {
    clearDemoTimers();
    const startedAt = Date.now();
    setElapsedSecs(0);

    setAgent((prev) => ({
      ...prev,
      status: "working",
      phase: "reading",
      stepIndex: 0,
      workspace: "webshop",
      modelName: "Antigravity",
      summary: "To‘lov umumiy summasini tuzatish",
      toolName: "read_file",
      fileName: "checkout.ts",
      fileLang: "TS",
      diffRemoved: "",
      diffAdded: "",
      command: "",
      startedAt,
      updatedAt: Date.now(),
      source: "demo",
    }));

    demoTimersRef.current.push(
      window.setTimeout(() => {
        setAgent((prev) => ({
          ...prev,
          status: "working",
          phase: "editing",
          stepIndex: 1,
          toolName: "edit_file",
          fileName: "checkout.ts",
          fileLang: "TS",
          diffRemoved: "const total = 0",
          diffAdded: "const total = sum(items) * 1.12",
          command: "",
          updatedAt: Date.now(),
        }));
      }, 2800),
      window.setTimeout(() => {
        setAgent((prev) => ({
          ...prev,
          status: "working",
          phase: "testing",
          stepIndex: 2,
          toolName: "run_command",
          fileName: "",
          diffRemoved: "",
          diffAdded: "",
          command: "npm test",
          updatedAt: Date.now(),
        }));
      }, 5600),
      window.setTimeout(() => {
        setAgent((prev) => ({
          ...prev,
          status: "done_unread",
          phase: "done",
          stepIndex: 3,
          summary: "QQS hisobi to‘g‘rilandi. Barcha 48 ta test o‘tdi.",
          command: "",
          jobsToday: prev.jobsToday + 1,
          updatedAt: Date.now(),
        }));
      }, 8200)
    );
  }, [clearDemoTimers]);

  useEffect(() => () => clearDemoTimers(), [clearDemoTimers]);

  return {
    agent,
    elapsedSecs,
    hookStatus,
    installingHooks,
    acknowledgeDone,
    handleInstallHooks,
    refreshHookStatus,
    runDemoSimulation,
  };
}
