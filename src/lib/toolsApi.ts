import type { UzCity, WeatherInfo } from "../types";

export type SourceLang = "auto" | "uz" | "en" | "ru";
export type TargetLang = "uz" | "en" | "ru";

export interface TranslationResult {
  text: string;
  detectedLang?: string;
  provider?: string;
  error?: string;
}

const WEATHER_CODES_UZ: Record<number, string> = {
  0: "Ochiq osmon",
  1: "Asosan ochiq",
  2: "Qisman bulutli",
  3: "Bulutli",
  45: "Tuman",
  48: "Qirovli tuman",
  51: "Yengil yomg‘ir",
  53: "O‘rtacha yomg‘ir",
  55: "Kuchli mayda yomg‘ir",
  61: "Yomg‘ir",
  63: "O‘rtacha yomg‘ir",
  65: "Kuchli yomg‘ir",
  71: "Yengil qor",
  73: "Qor",
  75: "Kuchli qor",
  80: "Jala",
  95: "Momaqaldiroq",
};

export async function fetchCityWeather(city: UzCity): Promise<WeatherInfo | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const cur = data?.current;
    if (!cur) return null;
    const code = Number(cur.weather_code ?? 0);
    return {
      temperature: Math.round(Number(cur.temperature_2m ?? 0)),
      apparentTemp: Math.round(Number(cur.apparent_temperature ?? 0)),
      windSpeed: Math.round(Number(cur.wind_speed_10m ?? 0)),
      weatherCode: code,
      description: WEATHER_CODES_UZ[code] || "O‘zgaruvchan ob-havo",
      city: city.name,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 5500): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

/**
 * Multi-provider resilient translator optimized for Uzbek (UZ <-> EN <-> RU):
 * 1. Google Translate GTX (best Uzbek accuracy + auto-detect)
 * 2. Lingva Translate fallback
 * 3. MyMemory fallback (ignoring rate-limit warning strings)
 */
export async function translateText(
  text: string,
  from: SourceLang,
  to: TargetLang
): Promise<TranslationResult> {
  const clean = text.trim();
  if (!clean) return { text: "" };
  if (from !== "auto" && from === to) return { text: clean };

  // 1. Primary: Google Translate GTX endpoint (CORS-friendly, fast, accurate Uzbek)
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetchWithTimeout(url, 5000);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = data[0]
          .map((seg: unknown) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
          .join("")
          .trim();
        if (joined) {
          const detectedLang = typeof data[2] === "string" ? data[2] : undefined;
          return { text: joined, detectedLang, provider: "google" };
        }
      }
    }
  } catch {
    // Fall through to secondary provider
  }

  // 2. Fallback: Lingva
  try {
    const src = from === "auto" ? "auto" : from;
    const url = `https://lingva.ml/api/v1/${src}/${to}/${encodeURIComponent(clean)}`;
    const res = await fetchWithTimeout(url, 5000);
    if (res.ok) {
      const data = await res.json();
      if (typeof data?.translation === "string" && data.translation.trim()) {
        return { text: data.translation.trim(), provider: "lingva" };
      }
    }
  } catch {
    // Fall through to tertiary provider
  }

  // 3. Fallback: MyMemory (only if explicit source language or fallback to en)
  try {
    const src = from === "auto" ? (to === "uz" ? "en" : "uz") : from;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${src}|${to}`;
    const res = await fetchWithTimeout(url, 5000);
    if (res.ok) {
      const data = await res.json();
      const out = String(data?.responseData?.translatedText || "").trim();
      if (out && !out.toUpperCase().includes("MYMEMORY WARNING")) {
        return { text: out, provider: "mymemory" };
      }
    }
  } catch {
    // All providers failed
  }

  return {
    text: "",
    error: "Tarjima xizmatiga ulanib bo‘lmadi. Internetni tekshiring.",
  };
}
