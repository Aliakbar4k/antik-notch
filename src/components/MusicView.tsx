import { Music2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import type { LyricLine, MediaState } from "../types";
import { formatTimerMMSS } from "../lib/uzbek";

interface MusicViewProps {
  media: MediaState;
  lyrics: LyricLine[];
  lyricsLoading: boolean;
  activeLyricIndex: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function MusicView({
  media,
  lyrics,
  lyricsLoading,
  activeLyricIndex,
  onTogglePlay,
  onPrev,
  onNext,
}: MusicViewProps) {
  const progress =
    media.durationSecs > 0
      ? Math.min(100, (media.positionSecs / media.durationSecs) * 100)
      : 0;

  const visibleLyrics =
    lyrics.length > 0
      ? lyrics.slice(Math.max(0, activeLyricIndex - 1), Math.max(3, activeLyricIndex + 2))
      : [];

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div
        className={`grid h-full grid-cols-[1.15fr_1fr] gap-3 rounded-2xl border p-3 transition-all duration-500 ${
          media.isPlaying
            ? "antik-card-music-active border-rose-400/30"
            : "antik-card-music border-white/[0.08]"
        }`}
      >
        {/* Left: Cover, track info, progress, controls */}
        <div className="flex flex-col justify-between min-w-0">
          <div className="flex items-center gap-2.5">
            {media.thumbnail ? (
              <img
                src={media.thumbnail}
                alt={media.title}
                className="h-11 w-11 rounded-xl object-cover shadow-md ring-1 ring-white/15 shrink-0"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 border border-rose-300/25 text-rose-200">
                <Music2 className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-[14px] font-bold text-white">
                {media.hasSession && media.title ? media.title : "Musiqa ijro etilmayapti"}
              </div>
              <div className="truncate text-[11px] text-white/60">
                {media.hasSession && media.artist
                  ? media.artist
                  : "Spotify, YouTube yoki brauzerda yoqing"}
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div>
            <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-rose-300 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[9px] tabular-nums text-white/45">
              <span>{formatTimerMMSS(media.positionSecs)}</span>
              <span>{media.durationSecs > 0 ? formatTimerMMSS(media.durationSecs) : "--:--"}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onPrev}
              className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition cursor-pointer"
              title="Oldingi"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black shadow hover:scale-105 transition cursor-pointer"
              title={media.isPlaying ? "Pauza" : "Ijro etish"}
            >
              {media.isPlaying ? (
                <Pause className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition cursor-pointer"
              title="Keyingi"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>
        </div>

        {/* Right: Synced Lyrics (Nusa feature) */}
        <div className="flex flex-col justify-between rounded-xl bg-black/40 border border-white/[0.08] px-3 py-2 overflow-hidden">
          <div className="flex items-center justify-between text-[10px] text-rose-200/75 font-medium">
            <span>Qo‘shiq matni</span>
            {media.isPlaying && <span className="text-[9px] text-rose-300/80">Sinxron</span>}
          </div>

          <div className="flex-1 flex flex-col justify-center gap-1.5 overflow-hidden py-1">
            {lyricsLoading ? (
              <div className="text-[11px] text-white/45 animate-pulse">Matn qidirilmoqda...</div>
            ) : visibleLyrics.length > 0 ? (
              visibleLyrics.map((line, i) => {
                const realIdx = Math.max(0, activeLyricIndex - 1) + i;
                const isCurrent = realIdx === activeLyricIndex;
                return (
                  <p
                    key={`${line.timeSecs}-${i}`}
                    className={`truncate transition-all duration-300 ${
                      isCurrent
                        ? "text-[12px] font-semibold text-white"
                        : "text-[10.5px] text-white/40"
                    }`}
                  >
                    {line.text}
                  </p>
                );
              })
            ) : (
              <div className="text-[10.5px] text-white/40 leading-snug">
                Sinxron matn topilmadi. Musiqa qo‘yilganda avtomatik yuklanadi.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
