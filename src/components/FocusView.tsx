import { Bell, Droplets, Minus, Play, Plus, RotateCcw, Square } from "lucide-react";
import { formatTimerMMSS } from "../lib/uzbek";

interface FocusViewProps {
  durationMins: number;
  remainingSecs: number;
  isRunning: boolean;
  waterGlasses: number;
  waterReminderEnabled: boolean;
  waterReminderMins: number;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onSelectPreset: (mins: number) => void;
  onAddWater: () => void;
  onRemoveWater: () => void;
  onToggleWaterReminder: () => void;
}

const PRESETS = [15, 25, 50];

export function FocusView({
  durationMins,
  remainingSecs,
  isRunning,
  waterGlasses,
  waterReminderEnabled,
  waterReminderMins,
  onToggleTimer,
  onResetTimer,
  onSelectPreset,
  onAddWater,
  onRemoveWater,
  onToggleWaterReminder,
}: FocusViewProps) {
  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div
        className={`grid h-full grid-cols-[1.2fr_1fr] gap-3 rounded-2xl border p-3 transition-all duration-500 ${
          isRunning
            ? "antik-card-focus-active border-amber-400/35"
            : "antik-card-focus border-white/[0.08]"
        }`}
      >
        {/* Left: Pomodoro Focus Timer */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-amber-200/85">Fokus taymeri</span>
            <div className="flex items-center gap-1">
              {PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectPreset(m)}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                    durationMins === m
                      ? "bg-amber-400/30 text-white border border-amber-300/40"
                      : "bg-white/[0.06] text-white/55 hover:text-white"
                  }`}
                >
                  {m}d
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-[34px] font-bold leading-none tabular-nums tracking-tight text-white">
                {formatTimerMMSS(remainingSecs)}
              </div>
              <div className="mt-1 text-[11px] text-purple-100/70">
                {isRunning ? "Diqqatni jamlang..." : "Boshlashga tayyor"}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetTimer}
                title="Qayta boshlash"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleTimer}
                title={isRunning ? "To‘xtatish" : "Boshlash"}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-lg hover:scale-105 transition cursor-pointer"
              >
                {isRunning ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Nusa Water Reminder & Tracker */}
        <div className="flex flex-col justify-between rounded-xl bg-black/40 border border-white/[0.08] p-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-200">
              <Droplets className="h-3.5 w-3.5 text-sky-400" />
              <span>Suv ichish</span>
            </div>
            <button
              type="button"
              onClick={onToggleWaterReminder}
              title="Eslatmani yoqish / o‘chirish"
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-medium transition cursor-pointer ${
                waterReminderEnabled
                  ? "bg-sky-500/20 text-sky-200 border border-sky-400/30"
                  : "bg-white/10 text-white/45"
              }`}
            >
              <Bell className="h-2.5 w-2.5" />
              {waterReminderEnabled ? `${waterReminderMins}d` : "O‘chiq"}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-[22px] font-bold tabular-nums text-white">{waterGlasses}</span>
              <span className="ml-1 text-[11px] text-white/50">/ 8 stakan</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onRemoveWater}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/75 hover:bg-white/20 cursor-pointer"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={onAddWater}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/30 border border-sky-400/40 text-sky-100 hover:bg-sky-500/45 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-300"
              style={{ width: `${Math.min(100, (waterGlasses / 8) * 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
