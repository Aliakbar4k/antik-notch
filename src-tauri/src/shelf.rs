use serde::Serialize;
use std::{fs, path::Path, process::Command};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShelfFileInfo {
    pub path: String,
    pub name: String,
    pub extension: String,
    pub size_bytes: u64,
    pub is_dir: bool,
}

pub fn inspect_files(paths: Vec<String>) -> Vec<ShelfFileInfo> {
    paths
        .into_iter()
        .filter_map(|p| {
            let path = Path::new(&p);
            let meta = fs::metadata(path).ok()?;
            let name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(&p)
                .to_string();
            let extension = path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase();
            Some(ShelfFileInfo {
                path: p,
                name,
                extension,
                size_bytes: meta.len(),
                is_dir: meta.is_dir(),
            })
        })
        .collect()
}

pub fn open_in_default_app(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        if !Path::new(path).exists() {
            return Err("Fayl topilmadi".to_string());
        }
        Command::new("cmd")
            .args(["/C", "start", "", path])
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = path;
        Ok(())
    }
}

pub fn reveal_file_in_explorer(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        if !Path::new(path).exists() {
            return Err("Fayl topilmadi".to_string());
        }
        Command::new("explorer")
            .args(["/select,", path])
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = path;
        Ok(())
    }
}

/// Puts the real Windows file onto the system clipboard as CF_HDROP,
/// so the user can press Ctrl+V in Explorer, Desktop, Telegram, Chrome, or anywhere!
#[cfg(target_os = "windows")]
pub fn copy_file_to_clipboard(path: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::Win32::Foundation::{HANDLE, HWND};
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};
    use windows::Win32::UI::Shell::DROPFILES;

    const CF_HDROP: u32 = 15;

    if !Path::new(path).exists() {
        return Err("Fayl topilmadi".to_string());
    }

    // Double-null-terminated UTF-16 path list
    let mut wide: Vec<u16> = OsStr::new(path).encode_wide().collect();
    wide.push(0);
    wide.push(0);

    let header_size = std::mem::size_of::<DROPFILES>();
    let total_bytes = header_size + wide.len() * 2;

    unsafe {
        let hmem = GlobalAlloc(GMEM_MOVEABLE, total_bytes).map_err(|e| e.to_string())?;
        let ptr = GlobalLock(hmem) as *mut u8;
        if ptr.is_null() {
            return Err("GlobalLock xatoligi".to_string());
        }

        let drop_header = DROPFILES {
            pFiles: header_size as u32,
            pt: Default::default(),
            fNC: false.into(),
            fWide: true.into(),
        };
        std::ptr::copy_nonoverlapping(
            &drop_header as *const DROPFILES as *const u8,
            ptr,
            header_size,
        );
        std::ptr::copy_nonoverlapping(
            wide.as_ptr() as *const u8,
            ptr.add(header_size),
            wide.len() * 2,
        );
        let _ = GlobalUnlock(hmem);

        OpenClipboard(HWND::default()).map_err(|e| e.to_string())?;
        let _ = EmptyClipboard();
        let res = SetClipboardData(CF_HDROP, HANDLE(hmem.0));
        let _ = CloseClipboard();
        res.map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[cfg(not(target_os = "windows"))]
pub fn copy_file_to_clipboard(_path: &str) -> Result<(), String> {
    Ok(())
}

/// Opens a native Windows multi-file picker dialog and returns real absolute paths
#[cfg(target_os = "windows")]
pub fn pick_files_dialog() -> Vec<ShelfFileInfo> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let ps = r#"
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Multiselect = $true
$dlg.Title = 'Antik — Fayl javoniga fayl tanlang'
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  $dlg.FileNames | ForEach-Object { Write-Output $_ }
}
"#;

    let Ok(output) = Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", ps])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    else {
        return Vec::new();
    };

    let text = String::from_utf8_lossy(&output.stdout);
    let paths: Vec<String> = text
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect();

    inspect_files(paths)
}

#[cfg(not(target_os = "windows"))]
pub fn pick_files_dialog() -> Vec<ShelfFileInfo> {
    Vec::new()
}
