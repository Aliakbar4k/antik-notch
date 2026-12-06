import type { AgentPhase, PrayerTimings, UzCity } from "../types";

const UZ_WEEKDAYS = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];
const UZ_MONTHS = [
  "Yan",
  "Fev",
  "Mar",
  "Apr",
  "May",
  "Iyun",
  "Iyul",
  "Avg",
  "Sen",
  "Okt",
  "Noy",
  "Dek",
];

export function formatUzDate(date: Date): string {
  const wd = UZ_WEEKDAYS[date.getDay()];
  const day = date.getDate();
  const mon = UZ_MONTHS[date.getMonth()];
  const yr = date.getFullYear();
  return `${wd} ${day} ${mon} ${yr}`;
}

export function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatTimerMMSS(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export const PHASE_LABELS_SHORT: Record<AgentPhase, string> = {
  idle: "Kutmoqda",
  reading: "O‘qimoqda",
  editing: "Tahrirlamoqda",
  testing: "Test qilmoqda",
  running: "Bajarilmoqda",
  done: "Tayyor",
  error: "Xatolik",
};

export const PHASE_LABELS_DETAIL: Record<AgentPhase, string> = {
  idle: "Topshiriq kutilmoqda",
  reading: "Loyiha tahlil qilinmoqda · 1/4 qadam",
  editing: "O‘zgartirish kiritilmoqda · 2/4 qadam",
  testing: "Testlar tekshirilmoqda · 3/4 qadam",
  running: "Buyruq bajarilmoqda · 3/4 qadam",
  done: "Tayyor · barcha qadamlar",
  error: "Jarayonda xatolik yuz berdi",
};

export const PIPELINE_STEPS = ["O‘qish", "Tahrir", "Test", "Tayyor"] as const;

export const PRAYER_LABELS: Record<keyof PrayerTimings, string> = {
  Fajr: "Bomdod",
  Sunrise: "Quyosh",
  Dhuhr: "Peshin",
  Asr: "Asr",
  Maghrib: "Shom",
  Isha: "Xufton",
};

export const PRAYER_ORDER: (keyof PrayerTimings)[] = [
  "Fajr",
  "Sunrise",
  "Dhuhr",
  "Asr",
  "Maghrib",
  "Isha",
];

export const UZBEKISTAN_CITIES: UzCity[] = [
  { id: "tashkent", name: "Toshkent", lat: 41.2995, lon: 69.2401 },
  { id: "samarkand", name: "Samarqand", lat: 39.6542, lon: 66.9597 },
  { id: "bukhara", name: "Buxoro", lat: 39.7747, lon: 64.4286 },
  { id: "andijan", name: "Andijon", lat: 40.7821, lon: 72.3442 },
  { id: "namangan", name: "Namangan", lat: 40.9983, lon: 71.6726 },
  { id: "fergana", name: "Farg‘ona", lat: 40.3842, lon: 71.7843 },
  { id: "nukus", name: "Nukus", lat: 42.4619, lon: 59.6166 },
  { id: "qarshi", name: "Qarshi", lat: 38.8606, lon: 65.7891 },
  { id: "urgench", name: "Urganch", lat: 41.5504, lon: 60.6315 },
  { id: "navoi", name: "Navoiy", lat: 40.1039, lon: 65.3688 },
  { id: "jizzakh", name: "Jizzax", lat: 40.1158, lon: 67.8422 },
  { id: "termez", name: "Termiz", lat: 37.2242, lon: 67.2783 },
  { id: "gulistan", name: "Guliston", lat: 40.4897, lon: 68.7842 },
];

export function playGentleChime(kind: "prayer" | "focus" | "water" | "done" = "done"): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes =
      kind === "prayer"
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === "focus"
          ? [587.33, 880]
          : kind === "water"
            ? [659.25, 783.99]
            : [440, 554.37, 659.25];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // Ignore audio errors if autoplay blocked
  }
}
