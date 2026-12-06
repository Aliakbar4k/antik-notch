import { Bell, BellOff, MapPin, MoonStar } from "lucide-react";
import type { PrayerTimings, UzCity } from "../types";
import type { NextPrayerInfo } from "../lib/prayerApi";
import { PRAYER_LABELS, PRAYER_ORDER, UZBEKISTAN_CITIES } from "../lib/uzbek";

interface PrayerViewProps {
  city: UzCity;
  timings: PrayerTimings;
  nextPrayer: NextPrayerInfo;
  currentPrayerKey: keyof PrayerTimings;
  remindersEnabled: boolean;
  remindMinutesBefore: number;
  onChangeCity: (cityId: string) => void;
  onToggleReminders: () => void;
  onTestAlert: () => void;
}

export function PrayerView({
  city,
  timings,
  nextPrayer,
  currentPrayerKey,
  remindersEnabled,
  remindMinutesBefore,
  onChangeCity,
  onToggleReminders,
  onTestAlert,
}: PrayerViewProps) {
  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div className="flex h-full flex-col justify-between rounded-2xl border border-teal-400/25 antik-card-prayer px-3.5 py-2.5">
        {/* Header row: Next prayer countdown + city select + reminder toggle */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
              <MoonStar className="h-3.5 w-3.5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                <span>Keyingi: {PRAYER_LABELS[nextPrayer.key]}</span>
                <span className="rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
                  {nextPrayer.countdownText} qoldi
                </span>
              </div>
              <div className="text-[10px] text-white/55">
                Hanafiy mazhabi · {remindMinutesBefore} daq oldin va kirganda eslatadi
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-lg bg-black/45 border border-white/10 px-2 py-1 text-[10.5px] text-white/85">
              <MapPin className="h-3 w-3 text-emerald-300 shrink-0" />
              <select
                value={city.id}
                onChange={(e) => onChangeCity(e.target.value)}
                className="bg-transparent text-white outline-none cursor-pointer"
              >
                {UZBEKISTAN_CITIES.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0d0d12] text-white">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onToggleReminders}
              title={remindersEnabled ? "Eslatmani o‘chirish" : "Eslatmani yoqish"}
              className={`flex h-7 w-7 items-center justify-center rounded-lg border transition cursor-pointer ${
                remindersEnabled
                  ? "bg-emerald-500/25 border-emerald-400/35 text-emerald-200"
                  : "bg-white/5 border-white/10 text-white/40"
              }`}
            >
              {remindersEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={onTestAlert}
              className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-medium text-white/80 hover:bg-white/20 transition cursor-pointer"
              title="Eslatma ko‘rinishini sinab ko‘rish"
            >
              Sinash
            </button>
          </div>
        </div>

        {/* 6 Prayer Times Cards */}
        <div className="grid grid-cols-6 gap-1.5">
          {PRAYER_ORDER.map((key) => {
            const isNext = nextPrayer.key === key;
            const isCurrent = currentPrayerKey === key && !isNext;
            return (
              <div
                key={key}
                className={`flex flex-col items-center justify-center rounded-xl border py-2 px-1 transition ${
                  isNext
                    ? "bg-emerald-500/25 border-emerald-300/50 shadow-[0_0_16px_rgba(16,185,129,0.28)]"
                    : isCurrent
                      ? "bg-white/[0.08] border-white/15"
                      : "bg-black/35 border-white/[0.06]"
                }`}
              >
                <span
                  className={`text-[10px] font-medium ${
                    isNext ? "text-emerald-200" : "text-white/55"
                  }`}
                >
                  {PRAYER_LABELS[key]}
                </span>
                <span
                  className={`mt-0.5 text-[13px] font-bold tabular-nums ${
                    isNext ? "text-white" : "text-white/85"
                  }`}
                >
                  {timings[key]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
