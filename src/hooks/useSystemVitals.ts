import { useEffect, useState } from "react";
import type { SystemVitals } from "../types";
import { getSystemVitals, isTauri } from "../lib/tauri";

interface WebBatteryManager {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

const DEFAULT_VITALS: SystemVitals = {
  cursorNx: 0,
  cursorNy: 0.2,
  hasBattery: true,
  batteryPercent: 86,
  isCharging: false,
};

/**
 * Provides live desktop cursor coordinates (normalized relative to top-center notch)
 * and real Windows battery percentage + charging state.
 * Works natively via Win32 in Tauri and gracefully via mousemove + Web Battery API in browser.
 */
export function useSystemVitals(): SystemVitals {
  const [vitals, setVitals] = useState<SystemVitals>(DEFAULT_VITALS);

  useEffect(() => {
    const inTauri = isTauri();

    if (inTauri) {
      let active = true;
      const poll = async () => {
        const next = await getSystemVitals();
        if (active && next) {
          setVitals(next);
        }
      };
      poll();
      // Poll ~12 times/sec for silky cursor glancing + live battery updates
      const id = window.setInterval(poll, 85);
      return () => {
        active = false;
        window.clearInterval(id);
      };
    }

    // Browser preview mode: real mouse tracking + navigator.getBattery()
    const onMouseMove = (e: MouseEvent) => {
      const sw = Math.max(1, window.innerWidth);
      const sh = Math.max(1, window.innerHeight);
      const cursorNx = Math.max(-1, Math.min(1, (e.clientX / sw) * 2 - 1));
      const cursorNy = Math.max(0, Math.min(1, e.clientY / sh));
      setVitals((prev) => ({ ...prev, cursorNx, cursorNy }));
    };
    window.addEventListener("mousemove", onMouseMove, { passive: true });

    let batteryObj: WebBatteryManager | null = null;
    const syncBattery = () => {
      if (!batteryObj) return;
      setVitals((prev) => ({
        ...prev,
        hasBattery: true,
        batteryPercent: Math.round(batteryObj!.level * 100),
        isCharging: Boolean(batteryObj!.charging),
      }));
    };

    const nav = navigator as Navigator & { getBattery?: () => Promise<WebBatteryManager> };
    if (typeof nav.getBattery === "function") {
      nav
        .getBattery()
        .then((b) => {
          batteryObj = b;
          syncBattery();
          b.addEventListener("levelchange", syncBattery);
          b.addEventListener("chargingchange", syncBattery);
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      if (batteryObj) {
        batteryObj.removeEventListener("levelchange", syncBattery);
        batteryObj.removeEventListener("chargingchange", syncBattery);
      }
    };
  }, []);

  return vitals;
}
