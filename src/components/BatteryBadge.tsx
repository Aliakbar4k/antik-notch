interface BatteryBadgeProps {
  percent: number;
  isCharging: boolean;
  compact?: boolean;
}

export function BatteryBadge({ percent, isCharging, compact = false }: BatteryBadgeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const isLow = clamped <= 20 && !isCharging;
  const isMid = clamped > 20 && clamped <= 45 && !isCharging;

  const pillTone = isCharging
    ? "bg-emerald-500/15 border-emerald-400/35 shadow-[0_0_10px_rgba(16,185,129,0.22)]"
    : isLow
      ? "bg-rose-500/18 border-rose-400/40 shadow-[0_0_10px_rgba(244,63,94,0.28)]"
      : isMid
        ? "bg-amber-500/14 border-amber-400/30"
        : "bg-white/[0.07] border-white/[0.12]";

  const fillGradient = isCharging
    ? "from-emerald-400 via-teal-300 to-emerald-300"
    : isLow
      ? "from-rose-500 to-orange-400 animate-pulse"
      : isMid
        ? "from-amber-400 to-yellow-300"
        : "from-cyan-300 via-teal-200 to-white";

  const textColor = isCharging
    ? "text-emerald-200"
    : isLow
      ? "text-rose-200"
      : isMid
        ? "text-amber-200"
        : "text-white/85";

  const bodyW = compact ? 18 : 20;
  const bodyH = compact ? 10 : 11;
  const fillWidthPct = Math.max(12, clamped);

  return (
    <div
      title={isCharging ? `Quvvatlanmoqda · ${clamped}%` : `Batareya quvvati · ${clamped}%`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-1.5 py-[2px] select-none transition-all duration-300 ${pillTone}`}
    >
      {/* Glossy sculpted battery icon */}
      <div className="relative flex items-center">
        <div
          style={{ width: `${bodyW}px`, height: `${bodyH}px` }}
          className={`relative overflow-hidden rounded-[3.5px] border p-[1.5px] bg-black/55 ${
            isCharging
              ? "border-emerald-300/65"
              : isLow
                ? "border-rose-300/70"
                : "border-white/35"
          }`}
        >
          {/* Proportional glowing gradient fill */}
          <div
            className={`h-full rounded-[2px] bg-gradient-to-r transition-all duration-500 ${fillGradient}`}
            style={{ width: `${fillWidthPct}%` }}
          />

          {/* Top glass specular highlight */}
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/25 to-transparent" />

          {/* Crisp charging lightning bolt */}
          {isCharging && (
            <svg
              viewBox="0 0 12 14"
              className="pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_2px_rgba(0,0,0,0.95)]"
              fill="none"
            >
              <path
                d="M7.2 0.8L1.8 7.6H5.7L4.8 13.2L10.2 6.4H6.3L7.2 0.8Z"
                fill="#ffffff"
              />
            </svg>
          )}
        </div>

        {/* Rounded positive battery cap */}
        <span
          className={`ml-[1.5px] block h-[4.5px] w-[2px] rounded-r-full ${
            isCharging ? "bg-emerald-300/70" : isLow ? "bg-rose-300/70" : "bg-white/45"
          }`}
        />
      </div>

      {/* Crisp tabular percentage */}
      <span
        className={`font-semibold tabular-nums leading-none tracking-tight ${
          compact ? "text-[9.5px]" : "text-[10.5px]"
        } ${textColor}`}
      >
        {clamped}%
      </span>
    </div>
  );
}
