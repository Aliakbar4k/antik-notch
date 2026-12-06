import type { PrayerTimings, UzCity } from "../types";
import { PRAYER_ORDER } from "./uzbek";

const CACHE_KEY = "antik_prayer_cache_v1";

// Offline fallback timings for Uzbekistan (adjusted reasonably if network is unavailable)
export const DEFAULT_TIMINGS: PrayerTimings = {
  Fajr: "05:48",
  Sunrise: "07:18",
  Dhuhr: "12:24",
  Asr: "15:18",
  Maghrib: "17:04",
  Isha: "18:32",
};

function cleanTime(t: string): string {
  const m = t.match(/(\d{1,2}:\d{2})/);
  return m ? m[1].padStart(5, "0") : "00:00";
}

function todayKey(cityId: string): string {
  const d = new Date();
  return `${cityId}_${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export async function fetchPrayerTimings(
  city: UzCity,
  school: 0 | 1 = 1 // 1 = Hanafi (O'zbekiston uchun standart)
): Promise<PrayerTimings> {
  const key = `${todayKey(city.id)}_s${school}`;

  try {
    const cachedRaw = localStorage.getItem(CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as { key: string; timings: PrayerTimings };
      if (parsed.key === key && parsed.timings) {
        return parsed.timings;
      }
    }
  } catch {
    // Ignore cache read error
  }

  try {
    const d = new Date();
    const dateStr = `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
    // Method 3 = Muslim World League, school=1 = Hanafi (matches Uzbekistan Muslim Board closely)
    const url = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${city.lat}&longitude=${city.lon}&method=3&school=${school}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Prayer API failed");
    const json = await res.json();
    const raw = json?.data?.timings;
    if (!raw) throw new Error("Empty timings");

    const timings: PrayerTimings = {
      Fajr: cleanTime(raw.Fajr),
      Sunrise: cleanTime(raw.Sunrise),
      Dhuhr: cleanTime(raw.Dhuhr),
      Asr: cleanTime(raw.Asr),
      Maghrib: cleanTime(raw.Maghrib),
      Isha: cleanTime(raw.Isha),
    };

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ key, timings }));
    } catch {
      // Ignore storage quota errors
    }

    return timings;
  } catch {
    return DEFAULT_TIMINGS;
  }
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export interface NextPrayerInfo {
  key: keyof PrayerTimings;
  time: string;
  minutesLeft: number;
  countdownText: string;
}

export function getNextPrayer(timings: PrayerTimings, now: Date): NextPrayerInfo {
  const nowMins = now.getHours() * 60 + now.getMinutes();

  // Only remind on actual prayers (skip Sunrise for next-prayer countdown if preferred, or include all)
  const countable: (keyof PrayerTimings)[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

  for (const key of countable) {
    const tMins = timeToMinutes(timings[key]);
    if (tMins > nowMins) {
      const diff = tMins - nowMins;
      return {
        key,
        time: timings[key],
        minutesLeft: diff,
        countdownText: formatMinutesLeft(diff),
      };
    }
  }

  // After Isha -> next is tomorrow's Fajr
  const fajrMins = timeToMinutes(timings.Fajr);
  const diff = 24 * 60 - nowMins + fajrMins;
  return {
    key: "Fajr",
    time: timings.Fajr,
    minutesLeft: diff,
    countdownText: formatMinutesLeft(diff),
  };
}

export function getCurrentPrayerKey(timings: PrayerTimings, now: Date): keyof PrayerTimings {
  const nowMins = now.getHours() * 60 + now.getMinutes();
  let current: keyof PrayerTimings = "Isha";
  for (const key of PRAYER_ORDER) {
    if (nowMins >= timeToMinutes(timings[key])) {
      current = key;
    }
  }
  return current;
}

function formatMinutesLeft(mins: number): string {
  if (mins < 60) return `${mins} daq`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} soat` : `${h}s ${m}d`;
}
