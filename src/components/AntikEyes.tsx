import { useEffect, useRef, useState } from "react";

interface AntikEyesProps {
  cursorNx: number;
  cursorNy: number;
  tone?: "idle" | "working" | "done_blue" | "done_green" | "prayer";
  size?: "sm" | "md";
}

/**
 * Playful glowing twin eyes for Antik Notch:
 * - Natural randomized single & occasional double blinks
 * - Periodically glances toward the user's cursor (and perks up when cursor moves near the notch),
 *   then drifts gently back to center so it feels alive without staring nonstop.
 */
export function AntikEyes({
  cursorNx,
  cursorNy,
  tone = "idle",
  size = "md",
}: AntikEyesProps) {
  const [glancing, setGlancing] = useState(false);
  const [blinking, setBlinking] = useState(false);

  const cursorRef = useRef({ nx: cursorNx, ny: cursorNy });
  const lastMoveRef = useRef({ nx: cursorNx, ny: cursorNy, at: Date.now() });
  const glanceTimeoutRef = useRef<number | null>(null);

  // Track latest cursor position & trigger playful glance when cursor darts or approaches top
  useEffect(() => {
    const prev = cursorRef.current;
    const delta = Math.hypot(cursorNx - prev.nx, cursorNy - prev.ny);
    cursorRef.current = { nx: cursorNx, ny: cursorNy };

    const now = Date.now();
    const nearNotch = cursorNy < 0.16 && Math.abs(cursorNx) < 0.45;
    const suddenMove = delta > 0.22 && now - lastMoveRef.current.at > 1800;

    if (nearNotch || suddenMove) {
      lastMoveRef.current = { nx: cursorNx, ny: cursorNy, at: now };
      setGlancing(true);
      if (glanceTimeoutRef.current) window.clearTimeout(glanceTimeoutRef.current);
      glanceTimeoutRef.current = window.setTimeout(() => {
        setGlancing(false);
      }, nearNotch ? 2100 : 1700);
    }
  }, [cursorNx, cursorNy]);

  // Occasional ambient glance toward wherever the cursor currently rests
  useEffect(() => {
    let scheduleId: number | null = null;
    let endId: number | null = null;

    const scheduleNextGlance = () => {
      const waitMs = 3400 + Math.random() * 4200; // Every ~3.4s - 7.6s
      scheduleId = window.setTimeout(() => {
        setGlancing(true);
        const holdMs = 1500 + Math.random() * 1400; // Look for ~1.5s - 2.9s
        endId = window.setTimeout(() => {
          setGlancing(false);
          scheduleNextGlance();
        }, holdMs);
      }, waitMs);
    };

    scheduleNextGlance();
    return () => {
      if (scheduleId) window.clearTimeout(scheduleId);
      if (endId) window.clearTimeout(endId);
      if (glanceTimeoutRef.current) window.clearTimeout(glanceTimeoutRef.current);
    };
  }, []);

  // Natural randomized blink scheduler (single + occasional cute double blink)
  useEffect(() => {
    let timerId: number | null = null;
    let t1: number | null = null;
    let t2: number | null = null;
    let t3: number | null = null;

    const scheduleBlink = () => {
      const waitMs = 2800 + Math.random() * 3600;
      timerId = window.setTimeout(() => {
        setBlinking(true);
        const isDouble = Math.random() < 0.22;
        t1 = window.setTimeout(() => {
          setBlinking(false);
          if (isDouble) {
            t2 = window.setTimeout(() => {
              setBlinking(true);
              t3 = window.setTimeout(() => {
                setBlinking(false);
                scheduleBlink();
              }, 115);
            }, 125);
          } else {
            scheduleBlink();
          }
        }, 125);
      }, waitMs);
    };

    scheduleBlink();
    return () => {
      if (timerId) window.clearTimeout(timerId);
      if (t1) window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
      if (t3) window.clearTimeout(t3);
    };
  }, []);

  const maxX = size === "md" ? 5.5 : 3.2;
  const maxY = size === "md" ? 2.6 : 1.6;
  const offsetX = glancing ? cursorNx * maxX : 0;
  const offsetY = glancing ? (cursorNy - 0.15) * maxY : 0;

  const colorClass =
    tone === "prayer"
      ? "bg-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.95)]"
      : tone === "working"
        ? "bg-cyan-300 shadow-[0_0_11px_rgba(34,211,238,0.95)]"
        : tone === "done_blue"
          ? "bg-teal-300 shadow-[0_0_11px_rgba(45,212,191,0.95)]"
          : tone === "done_green"
            ? "bg-emerald-300 shadow-[0_0_10px_rgba(74,222,128,0.95)]"
            : "bg-[#dffef7] shadow-[0_0_9px_rgba(153,246,228,0.78)]";

  const dims = size === "md" ? "h-[9.5px] w-[7px]" : "h-[6.5px] w-[5px]";
  const gap = size === "md" ? "gap-2.5" : "gap-1";

  // Slight perspective scaling on the eye closer to the glance direction
  const leftScaleX = glancing ? 1 + (cursorNx < 0 ? 0.08 : -0.05) : 1;
  const rightScaleX = glancing ? 1 + (cursorNx > 0 ? 0.08 : -0.05) : 1;
  const scaleY = blinking ? 0.12 : 1;

  return (
    <div
      className={`flex items-center ${gap}`}
      style={{
        transform: `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0)`,
        transition: "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <span
        className={`block rounded-full transition-colors duration-500 ${dims} ${colorClass}`}
        style={{
          transform: `scale(${leftScaleX}, ${scaleY})`,
          transition: "transform 120ms ease-out",
        }}
      />
      <span
        className={`block rounded-full transition-colors duration-500 ${dims} ${colorClass}`}
        style={{
          transform: `scale(${rightScaleX}, ${scaleY})`,
          transition: "transform 120ms ease-out",
        }}
      />
    </div>
  );
}
