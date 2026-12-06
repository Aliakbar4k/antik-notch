use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemVitals {
    /// Horizontal cursor offset normalized to -1.0 (far left) .. +1.0 (far right) from top-center notch
    pub cursor_nx: f32,
    /// Vertical cursor offset normalized to 0.0 (top edge) .. +1.0 (bottom edge)
    pub cursor_ny: f32,
    pub has_battery: bool,
    pub battery_percent: u8,
    pub is_charging: bool,
}

impl Default for SystemVitals {
    fn default() -> Self {
        Self {
            cursor_nx: 0.0,
            cursor_ny: 0.0,
            has_battery: false,
            battery_percent: 100,
            is_charging: false,
        }
    }
}

#[cfg(target_os = "windows")]
pub fn read_system_vitals() -> SystemVitals {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    use windows::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN,
    };

    let mut vitals = SystemVitals::default();

    unsafe {
        let mut pt = POINT::default();
        if GetCursorPos(&mut pt).is_ok() {
            let sw = GetSystemMetrics(SM_CXSCREEN).max(1) as f32;
            let sh = GetSystemMetrics(SM_CYSCREEN).max(1) as f32;
            let nx = ((pt.x as f32 / sw) * 2.0 - 1.0).clamp(-1.0, 1.0);
            let ny = (pt.y as f32 / sh).clamp(0.0, 1.0);
            vitals.cursor_nx = nx;
            vitals.cursor_ny = ny;
        }

        let mut power = SYSTEM_POWER_STATUS::default();
        if GetSystemPowerStatus(&mut power).is_ok() {
            // 128 = No system battery, 255 = Unknown status
            let no_battery = (power.BatteryFlag & 128) != 0 || power.BatteryLifePercent == 255;
            if !no_battery {
                vitals.has_battery = true;
                vitals.battery_percent = power.BatteryLifePercent.min(100);
                vitals.is_charging = power.ACLineStatus == 1;
            }
        }
    }

    vitals
}

#[cfg(not(target_os = "windows"))]
pub fn read_system_vitals() -> SystemVitals {
    SystemVitals::default()
}
