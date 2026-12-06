import { CheckCircle2, FolderGit2, Play, Terminal } from "lucide-react";
import type { AgentSnapshot, HookInstallStatus } from "../types";
import { formatElapsed, PHASE_LABELS_DETAIL, PIPELINE_STEPS } from "../lib/uzbek";

interface AntigravityViewProps {
  agent: AgentSnapshot;
  elapsedSecs: number;
  hookStatus: HookInstallStatus;
  onRunDemo: () => void;
  onInstallHooks: () => void;
}

export function AntigravityView({
  agent,
  elapsedSecs,
  hookStatus,
  onRunDemo,
  onInstallHooks,
}: AntigravityViewProps) {
  const isWorking = agent.status === "working";
  const isDoneTeal = agent.status === "done_unread";
  const isDoneEmerald = agent.status === "done_viewed";
  const isIdle = agent.status === "idle";

  const panelClass = isWorking
    ? "antik-card-working border-cyan-400/30"
    : isDoneTeal
      ? "antik-card-done-teal border-teal-300/35"
      : isDoneEmerald
        ? "antik-card-done-emerald border-emerald-400/35"
        : "antik-card-idle border-cyan-300/15";

  const ringPct = isIdle ? 0 : Math.min(100, ((agent.stepIndex + 1) / 4) * 100);
  const r = 30;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - ringPct / 100);

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div
        className={`flex h-full flex-col justify-between rounded-2xl border px-3.5 py-2.5 transition-all duration-500 ${panelClass}`}
      >
        {/* Top Ribbon: Workspace + 4 Connected Step Capsules */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/85 min-w-0">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 shrink-0">
              <FolderGit2 className="h-3 w-3" />
            </span>
            <span className="truncate max-w-[130px]">{agent.workspace || "antigravity"}</span>
          </div>

          <div className="flex items-center gap-1">
            {PIPELINE_STEPS.map((label, idx) => {
              const reached = !isIdle && idx <= agent.stepIndex;
              const current = !isIdle && idx === agent.stepIndex;
              return (
                <span
                  key={label}
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-medium transition-all ${
                    current
                      ? isDoneEmerald
                        ? "bg-emerald-400/25 text-emerald-100 border border-emerald-300/40"
                        : isDoneTeal
                          ? "bg-teal-400/25 text-teal-100 border border-teal-300/40"
                          : "bg-cyan-400/25 text-cyan-100 border border-cyan-300/45"
                      : reached
                        ? "bg-white/10 text-white/80"
                        : "bg-white/[0.04] text-white/35"
                  }`}
                >
                  {idx + 1}. {label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Main Split: Left Orbital Timer Ring | Right Glass Diff / Command Console */}
        <div className="grid grid-cols-[auto_1fr] items-center gap-3.5 mt-1">
          {/* Left Circular Orbital Telemetry Ring */}
          <div className="flex items-center gap-3">
            <div className="relative flex h-[74px] w-[74px] items-center justify-center">
              <svg className="h-[74px] w-[74px] -rotate-90" viewBox="0 0 74 74">
                <circle
                  cx="37"
                  cy="37"
                  r={r}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="4"
                />
                <circle
                  cx="37"
                  cy="37"
                  r={r}
                  fill="none"
                  stroke={
                    isDoneEmerald ? "#34d399" : isDoneTeal ? "#2dd4bf" : "#22d3ee"
                  }
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-[15px] font-bold tabular-nums leading-none text-white">
                  {isIdle ? `${agent.jobsToday}` : formatElapsed(elapsedSecs)}
                </span>
                <span className="mt-0.5 text-[8.5px] text-white/50">
                  {isIdle ? "ish bugun" : "vaqt"}
                </span>
              </div>
            </div>
          </div>

          {/* Right Live Inspector Box */}
          <div className="min-w-0 rounded-xl bg-black/50 border border-white/[0.09] px-3 py-2 backdrop-blur-md h-[84px] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[10px] text-white/55">
              <span className="truncate">{PHASE_LABELS_DETAIL[agent.phase]}</span>
              {agent.fileName && isWorking && (
                <span className="shrink-0 rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200">
                  {agent.fileLang || "FILE"}
                </span>
              )}
            </div>

            {isWorking && agent.command ? (
              <div className="border-l-2 border-cyan-400/70 pl-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[12px] font-semibold text-white">
                  <Terminal className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                  <span className="truncate">$ {agent.command}</span>
                </div>
                <div className="mt-1 text-[10px] text-cyan-200/75 animate-pulse">
                  Terminal buyrug‘i bajarilmoqda...
                </div>
              </div>
            ) : isWorking && agent.fileName ? (
              <div className="border-l-2 border-violet-400/70 pl-2.5">
                <div className="font-mono text-[11px] font-semibold text-white truncate">
                  {agent.fileName}
                </div>
                {agent.diffRemoved || agent.diffAdded ? (
                  <div className="mt-0.5 space-y-0.5 font-mono text-[10px] leading-tight">
                    {agent.diffRemoved && (
                      <div className="truncate text-rose-300/90">- {agent.diffRemoved}</div>
                    )}
                    {agent.diffAdded && (
                      <div className="truncate text-emerald-300/95">+ {agent.diffAdded}</div>
                    )}
                  </div>
                ) : (
                  <div className="mt-1 text-[10px] text-white/55">Fayl tahlil qilinmoqda...</div>
                )}
              </div>
            ) : isDoneTeal || isDoneEmerald ? (
              <div className="flex items-start gap-2 border-l-2 border-emerald-400/70 pl-2.5">
                <CheckCircle2
                  className={`h-4 w-4 mt-0.5 shrink-0 ${
                    isDoneEmerald ? "text-emerald-300" : "text-teal-300"
                  }`}
                />
                <p className="text-[11px] leading-snug text-white/90 line-clamp-2">
                  {agent.summary || "Tayyor! Barcha o‘zgartirishlar muvaffaqiyatli yakunlandi."}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] text-white/85 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      hookStatus.installed || hookStatus.brainDetected
                        ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                        : "bg-amber-400"
                    }`}
                  />
                  <span className="truncate">
                    {hookStatus.installed
                      ? `Antigravity ulangan (${hookStatus.sessionsCount} sessiya)`
                      : hookStatus.brainDetected
                        ? `Brain kuzatuvi faol (${hookStatus.sessionsCount} sessiya)`
                        : "Hooks hali ulanmagan"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!hookStatus.installed && (
                    <button
                      type="button"
                      onClick={onInstallHooks}
                      className="rounded-lg bg-cyan-500/25 border border-cyan-400/35 px-2.5 py-1 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-500/35 transition cursor-pointer"
                    >
                      Ulash
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onRunDemo}
                    className="flex items-center gap-1 rounded-lg bg-white/12 px-2.5 py-1 text-[10px] font-medium text-white hover:bg-white/20 transition cursor-pointer"
                  >
                    <Play className="h-2.5 w-2.5 fill-current" />
                    Demo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
