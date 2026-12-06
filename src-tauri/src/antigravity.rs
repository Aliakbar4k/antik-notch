use axum::{extract::State, routing::{get, post}, Json, Router};
use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter};

const HOOK_SCRIPT_CONTENT: &str = include_str!("../../scripts/antigravity-hook.mjs");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HookPayload {
    #[serde(default)]
    pub event: String,
    #[serde(default)]
    pub conversation_id: String,
    #[serde(default)]
    pub workspace: String,
    #[serde(default)]
    pub cwd: String,
    #[serde(default)]
    pub model_name: String,
    #[serde(default)]
    pub last_user_input: String,
    #[serde(default)]
    pub tool_name: String,
    #[serde(default)]
    pub phase: String,
    #[serde(default)]
    pub step_index: u8,
    #[serde(default)]
    pub file_name: String,
    #[serde(default)]
    pub file_lang: String,
    #[serde(default)]
    pub diff_removed: String,
    #[serde(default)]
    pub diff_added: String,
    #[serde(default)]
    pub command: String,
    #[serde(default)]
    pub error: String,
    #[serde(default)]
    pub termination_reason: String,
    #[serde(default)]
    pub timestamp: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentSnapshot {
    /// "idle" | "working" | "done_unread" | "done_viewed" | "error"
    pub status: String,
    /// "idle" | "reading" | "editing" | "testing" | "running" | "done" | "error"
    pub phase: String,
    /// 0..=3 -> O'qish, Tahrir, Test, Tayyor
    pub step_index: u8,
    pub workspace: String,
    pub cwd: String,
    pub model_name: String,
    pub summary: String,
    pub tool_name: String,
    pub file_name: String,
    pub file_lang: String,
    pub diff_removed: String,
    pub diff_added: String,
    pub command: String,
    pub jobs_today: u32,
    pub started_at: Option<u64>,
    pub updated_at: u64,
    pub conversation_id: String,
    pub source: String,
}

impl Default for AgentSnapshot {
    fn default() -> Self {
        Self {
            status: "idle".to_string(),
            phase: "idle".to_string(),
            step_index: 0,
            workspace: "antigravity".to_string(),
            cwd: String::new(),
            model_name: "Antigravity".to_string(),
            summary: String::new(),
            tool_name: String::new(),
            file_name: String::new(),
            file_lang: String::new(),
            diff_removed: String::new(),
            diff_added: String::new(),
            command: String::new(),
            jobs_today: 0,
            started_at: None,
            updated_at: now_ms(),
            conversation_id: String::new(),
            source: "idle".to_string(),
        }
    }
}

#[derive(Clone)]
pub struct SharedAgentState {
    pub snapshot: Arc<Mutex<AgentSnapshot>>,
    pub app: AppHandle,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

impl SharedAgentState {
    pub fn new(app: AppHandle) -> Self {
        Self {
            snapshot: Arc::new(Mutex::new(AgentSnapshot::default())),
            app,
        }
    }

    pub fn emit_current(&self) {
        if let Ok(snap) = self.snapshot.lock() {
            let _ = self.app.emit("antigravity-state", snap.clone());
        }
    }

    pub fn apply_hook(&self, payload: HookPayload) {
        {
            let mut snap = match self.snapshot.lock() {
                Ok(s) => s,
                Err(_) => return,
            };

            let ts = if payload.timestamp > 0 {
                payload.timestamp
            } else {
                now_ms()
            };

            if !payload.workspace.is_empty() {
                snap.workspace = payload.workspace;
            }
            if !payload.cwd.is_empty() {
                snap.cwd = payload.cwd;
            }
            if !payload.model_name.is_empty() {
                snap.model_name = payload.model_name;
            }
            if !payload.conversation_id.is_empty() {
                snap.conversation_id = payload.conversation_id;
            }
            if !payload.last_user_input.is_empty() {
                snap.summary = payload.last_user_input;
            }
            if !payload.tool_name.is_empty() {
                snap.tool_name = payload.tool_name;
            }
            if !payload.file_name.is_empty() {
                snap.file_name = payload.file_name;
                snap.file_lang = payload.file_lang;
                snap.diff_removed = payload.diff_removed;
                snap.diff_added = payload.diff_added;
                snap.command.clear();
            }
            if !payload.command.is_empty() {
                snap.command = payload.command;
                snap.file_name.clear();
                snap.diff_removed.clear();
                snap.diff_added.clear();
            }

            snap.source = "hook".to_string();
            snap.updated_at = ts;

            match payload.event.as_str() {
                "Stop" => {
                    if payload.termination_reason == "ERROR" || !payload.error.is_empty() {
                        snap.status = "error".to_string();
                        snap.phase = "error".to_string();
                        if !payload.error.is_empty() {
                            snap.summary = payload.error;
                        }
                    } else {
                        snap.status = "done_unread".to_string();
                        snap.phase = "done".to_string();
                        snap.step_index = 3;
                        snap.jobs_today = snap.jobs_today.saturating_add(1);
                    }
                }
                _ => {
                    if snap.status != "working" {
                        snap.started_at = Some(ts);
                    }
                    snap.status = "working".to_string();
                    snap.phase = if payload.phase.is_empty() {
                        "reading".to_string()
                    } else {
                        payload.phase
                    };
                    snap.step_index = payload.step_index.max(snap.step_index).min(2);
                    if payload.event == "SessionStart" || payload.event == "PreInvocation" {
                        if snap.phase == "reading" {
                            snap.step_index = 0;
                        }
                    }
                }
            }
        }
        self.emit_current();
    }

    pub fn mark_done_viewed(&self) -> AgentSnapshot {
        let out = {
            let mut snap = self.snapshot.lock().unwrap();
            if snap.status == "done_unread" {
                snap.status = "done_viewed".to_string();
                snap.updated_at = now_ms();
            }
            snap.clone()
        };
        self.emit_current();
        out
    }

    pub fn reset_to_idle(&self) -> AgentSnapshot {
        let out = {
            let mut snap = self.snapshot.lock().unwrap();
            snap.status = "idle".to_string();
            snap.phase = "idle".to_string();
            snap.step_index = 0;
            snap.started_at = None;
            snap.updated_at = now_ms();
            snap.clone()
        };
        self.emit_current();
        out
    }
}

async fn handle_hook(
    State(state): State<SharedAgentState>,
    Json(payload): Json<HookPayload>,
) -> Json<Value> {
    state.apply_hook(payload);
    Json(json!({ "ok": true }))
}

async fn handle_health() -> Json<Value> {
    Json(json!({ "service": "antik-notch", "status": "ok" }))
}

pub fn start_hook_server(state: SharedAgentState) {
    tauri::async_runtime::spawn(async move {
        let app = Router::new()
            .route("/hook", post(handle_hook))
            .route("/health", get(handle_health))
            .with_state(state);

        if let Ok(listener) = tokio::net::TcpListener::bind("127.0.0.1:47891").await {
            let _ = axum::serve(listener, app).await;
        }
    });
}

/// Fallback watcher for ~/.gemini/antigravity*/brain/**/transcript.jsonl
pub fn start_transcript_watcher(state: SharedAgentState) {
    std::thread::spawn(move || {
        let Some(home) = dirs::home_dir() else {
            return;
        };

        let candidates = [
            home.join(".gemini").join("antigravity").join("brain"),
            home.join(".gemini").join("antigravity-cli").join("brain"),
            home.join(".gemini").join("antigravity-ide").join("brain"),
        ];

        let state_cb = state.clone();
        let mut watcher: RecommendedWatcher = match notify::recommended_watcher(
            move |res: Result<Event, notify::Error>| {
                if let Ok(event) = res {
                    for path in event.paths {
                        if path
                            .file_name()
                            .and_then(|n| n.to_str())
                            .map(|n| n == "transcript.jsonl")
                            .unwrap_or(false)
                        {
                            process_transcript_update(&state_cb, &path);
                        }
                    }
                }
            },
        ) {
            Ok(w) => w,
            Err(_) => return,
        };

        for dir in &candidates {
            if dir.exists() {
                let _ = watcher.watch(dir, RecursiveMode::Recursive);
            }
        }

        loop {
            std::thread::sleep(std::time::Duration::from_secs(30));
        }
    });
}

fn process_transcript_update(state: &SharedAgentState, path: &Path) {
    // Only act as fallback if no fresh hook arrived in the last 1.5s
    if let Ok(snap) = state.snapshot.lock() {
        if snap.source == "hook" && now_ms().saturating_sub(snap.updated_at) < 1500 {
            return;
        }
    }

    let Ok(content) = fs::read_to_string(path) else {
        return;
    };
    let Some(last_line) = content.lines().rev().find(|l| !l.trim().is_empty()) else {
        return;
    };

    let lower = last_line.to_lowercase();
    let (phase, step_index) = if lower.contains("edit_file") || lower.contains("write_file") {
        ("editing", 1)
    } else if lower.contains("run_command") {
        ("testing", 2)
    } else {
        ("reading", 0)
    };

    {
        let mut snap = match state.snapshot.lock() {
            Ok(s) => s,
            Err(_) => return,
        };
        let ts = now_ms();
        if snap.status != "working" {
            snap.started_at = Some(ts);
        }
        snap.status = "working".to_string();
        snap.phase = phase.to_string();
        snap.step_index = step_index;
        snap.source = "watcher".to_string();
        snap.updated_at = ts;
    }
    state.emit_current();
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HookInstallStatus {
    pub installed: bool,
    pub hooks_path: String,
    pub script_path: String,
    pub message: String,
}

fn hooks_paths() -> Option<(PathBuf, PathBuf)> {
    let home = dirs::home_dir()?;
    let script_path = home.join(".antik-notch").join("antigravity-hook.mjs");
    let hooks_path = home.join(".gemini").join("config").join("hooks.json");
    Some((script_path, hooks_path))
}

pub fn check_hooks_installed() -> HookInstallStatus {
    let Some((script_path, hooks_path)) = hooks_paths() else {
        return HookInstallStatus {
            installed: false,
            hooks_path: String::new(),
            script_path: String::new(),
            message: "Foydalanuvchi papkasi topilmadi".to_string(),
        };
    };

    let script_ok = script_path.exists();
    let hooks_ok = fs::read_to_string(&hooks_path)
        .ok()
        .and_then(|s| serde_json::from_str::<Value>(&s).ok())
        .map(|v| v.get("antik-notch").is_some())
        .unwrap_or(false);

    HookInstallStatus {
        installed: script_ok && hooks_ok,
        hooks_path: hooks_path.display().to_string(),
        script_path: script_path.display().to_string(),
        message: if script_ok && hooks_ok {
            "Antigravity hook'lari ulangan va faol".to_string()
        } else {
            "Antigravity hook'lari hali ulanmagan".to_string()
        },
    }
}

pub fn install_hooks() -> Result<HookInstallStatus, String> {
    let (script_path, hooks_path) =
        hooks_paths().ok_or_else(|| "Foydalanuvchi papkasi topilmadi".to_string())?;

    if let Some(parent) = script_path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    if let Some(parent) = hooks_path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    fs::write(&script_path, HOOK_SCRIPT_CONTENT).map_err(|e| e.to_string())?;

    let mut root: Value = if hooks_path.exists() {
        let existing = fs::read_to_string(&hooks_path).unwrap_or_else(|_| "{}".to_string());
        serde_json::from_str(&existing).unwrap_or_else(|_| json!({}))
    } else {
        json!({})
    };

    let cmd = format!("node \"{}\"", script_path.display());

    let antik_entry = json!({
        "enabled": true,
        "SessionStart": [{ "type": "command", "command": cmd, "timeout": 5 }],
        "PreInvocation": [{ "type": "command", "command": cmd, "timeout": 5 }],
        "PostToolUse": [{
            "matcher": "*",
            "hooks": [{ "type": "command", "command": cmd, "timeout": 5 }]
        }],
        "PostInvocation": [{ "type": "command", "command": cmd, "timeout": 5 }],
        "Stop": [{ "type": "command", "command": cmd, "timeout": 5 }]
    });

    if let Some(obj) = root.as_object_mut() {
        obj.insert("antik-notch".to_string(), antik_entry);
    }

    let formatted = serde_json::to_string_pretty(&root).map_err(|e| e.to_string())?;
    fs::write(&hooks_path, formatted).map_err(|e| e.to_string())?;

    Ok(HookInstallStatus {
        installed: true,
        hooks_path: hooks_path.display().to_string(),
        script_path: script_path.display().to_string(),
        message: "Muvaffaqiyatli ulandi! Endi Antigravity real vaqtda kuzatiladi.".to_string(),
    })
}
