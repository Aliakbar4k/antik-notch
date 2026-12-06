import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRightLeft, Check, CloudSun, Copy, Languages, Wind, X } from "lucide-react";
import type { UzCity, WeatherInfo } from "../types";
import {
  fetchCityWeather,
  translateText,
  type SourceLang,
  type TargetLang,
} from "../lib/toolsApi";

interface ToolsViewProps {
  city: UzCity;
}

export function ToolsView({ city }: ToolsViewProps) {
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [fromLang, setFromLang] = useState<SourceLang>("auto");
  const [toLang, setToLang] = useState<TargetLang>("uz");
  const [inputText, setInputText] = useState("");
  const [translated, setTranslated] = useState("");
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [copied, setCopied] = useState(false);

  const reqIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    fetchCityWeather(city).then((w) => {
      if (!cancelled) setWeather(w);
    });
    return () => {
      cancelled = true;
    };
  }, [city]);

  const runTranslate = useCallback(
    async (text: string, src: SourceLang, dst: TargetLang) => {
      const trimmed = text.trim();
      if (!trimmed) {
        setTranslated("");
        setDetectedLang(null);
        setErrorMsg(null);
        setTranslating(false);
        return;
      }

      const myReq = ++reqIdRef.current;
      setTranslating(true);
      setErrorMsg(null);

      try {
        const res = await translateText(trimmed, src, dst);
        if (myReq !== reqIdRef.current) return;
        if (res.error) {
          setErrorMsg(res.error);
          setTranslated("");
        } else {
          setTranslated(res.text);
          setDetectedLang(res.detectedLang || null);
        }
      } finally {
        if (myReq === reqIdRef.current) {
          setTranslating(false);
        }
      }
    },
    []
  );

  // Live auto-translate with smooth 450ms debounce while typing
  useEffect(() => {
    if (!inputText.trim()) {
      setTranslated("");
      setDetectedLang(null);
      setErrorMsg(null);
      return;
    }
    const id = window.setTimeout(() => {
      runTranslate(inputText, fromLang, toLang);
    }, 450);
    return () => window.clearTimeout(id);
  }, [inputText, fromLang, toLang, runTranslate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runTranslate(inputText, fromLang, toLang);
  };

  const swapLangs = () => {
    const resolvedFrom: TargetLang =
      fromLang === "auto"
        ? detectedLang === "uz" || detectedLang === "en" || detectedLang === "ru"
          ? detectedLang
          : toLang === "uz"
            ? "en"
            : "uz"
        : fromLang;

    setFromLang(toLang);
    setToLang(resolvedFrom);
    if (translated) {
      setInputText(translated);
    }
  };

  const handleCopy = async () => {
    if (!translated) return;
    try {
      await navigator.clipboard.writeText(translated);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div className="grid h-full grid-cols-[0.82fr_1.38fr] gap-2.5">
        {/* Left: Live Weather */}
        <div className="flex flex-col justify-between rounded-2xl border border-cyan-400/20 bg-gradient-to-b from-cyan-500/15 to-[#090d16] p-3">
          <div className="flex items-center justify-between text-[11px] text-cyan-200/85">
            <span className="font-medium truncate">{city.name}</span>
            <CloudSun className="h-4 w-4 text-amber-300 shrink-0" />
          </div>

          {weather ? (
            <div>
              <div className="text-[30px] font-bold leading-none tabular-nums text-white">
                {weather.temperature}°C
              </div>
              <div className="mt-1 truncate text-[11px] text-white/75">{weather.description}</div>
              <div className="mt-1 flex items-center gap-1 text-[9.5px] text-white/45">
                <Wind className="h-3 w-3" />
                <span>
                  {weather.windSpeed} km/s · His: {weather.apparentTemp}°
                </span>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-white/45 animate-pulse">Ob-havo yuklanmoqda...</div>
          )}
        </div>

        {/* Right: Upgraded Quick Translator */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0b0e16] p-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/85">
              <Languages className="h-3.5 w-3.5 text-cyan-300" />
              <span>Tarjimon</span>
              {fromLang === "auto" && detectedLang && (
                <span className="rounded bg-cyan-500/15 px-1 py-0.5 font-mono text-[8.5px] uppercase text-cyan-200">
                  {detectedLang}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 text-[10px]">
              <select
                value={fromLang}
                onChange={(e) => setFromLang(e.target.value as SourceLang)}
                className="rounded-md bg-white/10 px-1.5 py-0.5 text-white outline-none cursor-pointer"
              >
                <option value="auto" className="bg-[#0d0d12]">
                  Avto
                </option>
                <option value="uz" className="bg-[#0d0d12]">
                  UZ
                </option>
                <option value="en" className="bg-[#0d0d12]">
                  EN
                </option>
                <option value="ru" className="bg-[#0d0d12]">
                  RU
                </option>
              </select>
              <button
                type="button"
                onClick={swapLangs}
                className="rounded p-0.5 text-white/55 hover:bg-white/10 hover:text-white cursor-pointer"
                title="Tillarni almashtirish"
              >
                <ArrowRightLeft className="h-3 w-3" />
              </button>
              <select
                value={toLang}
                onChange={(e) => setToLang(e.target.value as TargetLang)}
                className="rounded-md bg-white/10 px-1.5 py-0.5 text-white outline-none cursor-pointer"
              >
                <option value="uz" className="bg-[#0d0d12]">
                  UZ
                </option>
                <option value="en" className="bg-[#0d0d12]">
                  EN
                </option>
                <option value="ru" className="bg-[#0d0d12]">
                  RU
                </option>
              </select>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="relative flex items-center gap-1.5 mt-1">
            <div className="relative flex-1">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Matn yozing — avtomatik tarjima qilinadi..."
                className="w-full rounded-lg bg-white/[0.06] border border-white/[0.09] pl-2.5 pr-6 py-1 text-[11px] text-white placeholder-white/35 outline-none focus:border-cyan-400/50"
              />
              {inputText && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText("");
                    setTranslated("");
                    setErrorMsg(null);
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white cursor-pointer"
                  title="Tozalash"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={translating}
              className="rounded-lg bg-cyan-500/25 border border-cyan-400/35 px-2.5 py-1 text-[10.5px] font-medium text-cyan-100 hover:bg-cyan-500/40 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {translating ? "..." : "Tarjima"}
            </button>
          </form>

          <div className="relative mt-1.5 flex items-start justify-between gap-2 min-h-[38px] max-h-[44px] rounded-lg bg-black/50 border border-white/[0.07] px-2.5 py-1.5 text-[11px] overflow-y-auto thin-scroll">
            <div className="flex-1 leading-snug">
              {translating ? (
                <span className="text-cyan-200/70 animate-pulse">Tarjima qilinmoqda...</span>
              ) : errorMsg ? (
                <span className="text-rose-300 text-[10.5px]">{errorMsg}</span>
              ) : translated ? (
                <span className="text-white/95 select-text">{translated}</span>
              ) : (
                <span className="text-white/35">Tarjima natijasi shu yerda chiqadi...</span>
              )}
            </div>

            {translated && !translating && (
              <button
                type="button"
                onClick={handleCopy}
                title="Nusxalash"
                className="shrink-0 rounded p-1 text-white/50 hover:bg-white/10 hover:text-white transition cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
