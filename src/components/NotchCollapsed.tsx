import type { AgentSnapshot, MediaState, PrayerAlert, SystemVitals } from "../types";
import { formatElapsed, formatTimerMMSS } from "../lib/uzbek";
import { AntikEyes } from "./AntikEyes";
import { BatteryBadge } from "./BatteryBadge";

interface NotchCollapsedProps {
  agent: AgentSnapshot;
  elapsedSecs: number;
  media: MediaState;
  focusRunning: boolean;
  focusRemainingSecs: number;
  prayerAlert: PrayerAlert | null;
  vitals: SystemVitals;
  onExpand: () => void;
}

export function NotchCollapsed({
  agent,
  elapsedSecs,
  media,
  focusRunning,
  focusRemainingSecs,
  prayerAlert,
  vitals,
  onExpand,
}: NotchCollapsedProps) {
  const isWorking = agent.status === "working";
  const isDoneBlue = agent.status === "done_unread";
  const isDoneGreen = agent.status === "done_viewed";

  const eyeTone = prayerAlert
    ? "prayer"
    : isWorking
      ? "working"
      : isDoneBlue
        ? "done_blue"
        : isDoneGreen
          ? "done_green"
          : "idle";

  const rimGlow = prayerAlert
    ? "from-transparent via-emerald-400/75 to-transparent"
    : isWorking
      ? "from-transparent via-cyan-400/80 to-transparent"
      : isDoneBlue
        ? "from-transparent via-teal-300/80 to-transparent"
        : isDoneGreen
          ? "from-transparent via-emerald-400/70 to-transparent"
          : "from-transparent via-cyan-300/25 to-transparent";

  return (
    <button
      type="button"
      onClick={onExpand}
      title="Antik orolcha — ustiga keling yoki Ctrl + Alt + T bosing"
      className="group relative flex h-[36px] w-full items-center justify-between px-4 text-white cursor-pointer"
    >
      {/* Signature Antik bottom hairline aurora rim */}
      <span
        className={`pointer-events-none absolute inset-x-4 bottom-0 h-[1.5px] bg-gradient-to-r ${rimGlow}`}
      />

      {/* Left live status indicator */}
      <div className="flex items-center gap-1.5 min-w-[58px]">
        {prayerAlert ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300 truncate">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {prayerAlert.prayerName}
          </span>
        ) : isWorking ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold tabular-nums text-cyan-300">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
            {formatElapsed(elapsedSecs)}
          </span>
        ) : isDoneBlue ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-300">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-300 animate-pulse" />
            Tayyor
          </span>
        ) : isDoneGreen ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Ko‘rildi
          </span>
        ) : focusRunning ? (
          <span className="text-[10px] font-semibold tabular-nums text-amber-300">
            {formatTimerMMSS(focusRemainingSecs)}
          </span>
        ) : media.isPlaying ? (
          <div className="flex items-end gap-[2px] h-3">
            <span className="eq-bar-1 w-[2px] rounded-full bg-rose-400" />
            <span className="eq-bar-2 w-[2px] rounded-full bg-indigo-400" />
            <span className="eq-bar-3 w-[2px] rounded-full bg-rose-400" />
          </div>
        ) : (
          <span className="text-[9.5px] font-semibold tracking-[0.16em] text-cyan-200/35 group-hover:text-cyan-200/75 transition-colors">
            ANTIK
          </span>
        )}
      </div>

      {/* Center: Cute blinking & cursor-glancing Antik eyes */}
      <AntikEyes
        cursorNx={vitals.cursorNx}
        cursorNy={vitals.cursorNy}
        tone={eyeTone}
        size="md"
      />

      {/* Right: Battery percentage right next to the eyes */}
      <div className="flex items-center justify-end gap-1.5 min-w-[58px]">
        {vitals.hasBattery ? (
          <BatteryBadge
            percent={vitals.batteryPercent}
            isCharging={vitals.isCharging}
            compact
          />
        ) : (
          <span className="text-[9px] text-white/30">PC</span>
        )}
      </div>
    </button>
  );
}
