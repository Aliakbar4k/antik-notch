import { useEffect, useState } from "react";
import type { BatteryInfo } from "../types";
import { getBatteryInfo, isTauri } from "../lib/tauri";

interface WebBatteryManager {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

const DEFAULT_BATTERY: BatteryInfo = {
  hasBattery: true,
  batteryPercent: 86,
  isCharging: false,
};

/**
 * Lightweight battery monitor (polls every 15s in Tauri so App never stutters or re-renders unnecessarily).
 */
export function useBattery(): BatteryInfo {
  const [battery, setBattery] = useState<BatteryInfo>(DEFAULT_BATTERY);

  useEffect(() => {
    if (isTauri()) {
      let active = true;
      const poll = async () => {
        const next = await getBatteryInfo();
        if (active && next) {
          setBattery((prev) =>
            prev.hasBattery === next.hasBattery &&
            prev.batteryPercent === next.batteryPercent &&
            prev.isCharging === next.isCharging
              ? prev
              : next
          );
        }
      };
      poll();
      const id = window.setInterval(poll, 15000);
      return () => {
        active = false;
        window.clearInterval(id);
      };
    }

    let batteryObj: WebBatteryManager | null = null;
    const syncBattery = () => {
      if (!batteryObj) return;
      setBattery({
        hasBattery: true,
        batteryPercent: Math.round(batteryObj.level * 100),
        isCharging: Boolean(batteryObj.charging),
      });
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
      if (batteryObj) {
        batteryObj.removeEventListener("levelchange", syncBattery);
        batteryObj.removeEventListener("chargingchange", syncBattery);
      }
    };
  }, []);

  return battery;
}
