use axum::{
    extract::State,
    routing::{get, post},
    Json, Router,
};
use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter};

const HOOK_SCRIPT_CONTENT: &str = include_str!("../../scripts/antigravity-hook.mjs");
static HOOK_SERVER_RUNNING: AtomicBool = AtomicBool::new(false);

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

fn brain_candidate_dirs() -> Vec<PathBuf> {
    let Some(home) = dirs::home_dir() else {
        return Vec::new();
    };
    vec![
        home.join(".gemini").join("antigravity").join("brain"),
        home.join(".gemini").join("antigravity-cli").join("brain"),
        home.join(".gemini").join("antigravity-ide").join("brain"),
    ]
}

fn unquote_arg(v: &Value) -> String {
    let raw = match v {
        Value::String(s) => s.clone(),
        other => other.to_string(),
    };
    let trimmed = raw.trim();
    if trimmed.len() >= 2 && trimmed.starts_with('"') && trimmed.ends_with('"') {
        serde_json::from_str::<String>(trimmed).unwrap_or_else(|_| trimmed[1..trimmed.len() - 1].to_string())
    } else {
        trimmed.to_string()
    }
}

fn first_clean_line(s: &str, max_chars: usize) -> String {
    let line = s
        .lines()
        .map(|l| l.trim())
        .find(|l| !l.is_empty() && !l.starts_with("<USER_REQUEST>") && !l.starts_with("</USER_REQUEST>"))
        .unwrap_or("");
    let cleaned = line
        .trim_start_matches('#')
        .trim_start_matches('*')
        .trim_start_matches('>')
        .trim();
    cleaned.chars().take(max_chars).collect()
}

fn detect_lang(file_path: &str) -> String {
    let ext = Path::new(file_path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    match ext.as_str() {
        "ts" => "TS",
        "tsx" => "TSX",
        "js" => "JS",
        "jsx" => "JSX",
        "rs" => "RS",
        "py" => "PY",
        "go" => "GO",
        "css" => "CSS",
        "html" => "HTML",
        "json" => "JSON",
        "md" => "MD",
        "sql" => "SQL",
        "ps1" => "PS1",
        "sh" => "SH",
        "" => "FILE",
        other => return other.to_uppercase().chars().take(4).collect(),
    }
    .to_string()
}

fn infer_workspace_from_path(file_path: &str) -> Option<String> {
    let p = Path::new(file_path);
    let mut cur = p.parent();
    while let Some(dir) = cur {
        if let Some(name) = dir.file_name().and_then(|n| n.to_str()) {
            if !matches!(
                name,
                "src" | "components" | "hooks" | "lib" | "types" | "src-tauri" | "scripts" | "icons"
            ) {
                return Some(name.to_string());
            }
        }
        cur = dir.parent();
    }
    None
}

impl SharedAgentState {
    pub fn new(app: AppHandle) -> Self {
        let mut initial = AgentSnapshot::default();
        let (_, today_jobs) = scan_brain_summary();
        initial.jobs_today = today_jobs;
        Self {
            snapshot: Arc::new(Mutex::new(initial)),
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
            HOOK_SERVER_RUNNING.store(true, Ordering::Relaxed);
            let _ = axum::serve(listener, app).await;
            HOOK_SERVER_RUNNING.store(false, Ordering::Relaxed);
        }
    });
}

fn find_latest_transcript() -> Option<(PathBuf, u64, u64)> {
    let mut best: Option<(PathBuf, u64, u64)> = None;
    for root in brain_candidate_dirs() {
        let Ok(entries) = fs::read_dir(&root) else {
            continue;
        };
        for entry in entries.flatten() {
            let candidate = entry
                .path()
                .join(".system_generated")
                .join("logs")
                .join("transcript.jsonl");
            let Ok(meta) = fs::metadata(&candidate) else {
                continue;
            };
            let modified = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            let len = meta.len();
            let is_newer = match &best {
                None => true,
                Some((_, best_mod, best_len)) => {
                    modified > *best_mod || (modified == *best_mod && len > *best_len)
                }
            };
            if is_newer {
                best = Some((candidate, modified, len));
            }
        }
    }
    best
}

fn scan_brain_summary() -> (u32, u32) {
    let mut sessions = 0u32;
    let mut jobs_today = 0u32;
    let today_prefix = chrono::Local::now().format("%Y-%m-%d").to_string();

    for root in brain_candidate_dirs() {
        let Ok(entries) = fs::read_dir(&root) else {
            continue;
        };
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_dir() {
                continue;
            }
            let transcript = p.join(".system_generated").join("logs").join("transcript.jsonl");
            if transcript.exists() {
                sessions += 1;
                if let Ok(meta) = fs::metadata(&transcript) {
                    if let Ok(mod_time) = meta.modified() {
                        let dt: chrono::DateTime<chrono::Local> = mod_time.into();
                        if dt.format("%Y-%m-%d").to_string() == today_prefix {
                            if let Ok(content) = fs::read_to_string(&transcript) {
                                // Count completed assistant responses without tool_calls today
                                for line in content.lines() {
                                    if line.contains("\"PLANNER_RESPONSE\"")
                                        && !line.contains("\"tool_calls\"")
                                        && line.contains("\"content\"")
                                    {
                                        jobs_today = jobs_today.saturating_add(1);
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    (sessions, jobs_today)
}

/// Real-time watcher + lightweight 1s poller for ~/.gemini/antigravity*/brain/**/transcript.jsonl
/// Works immediately even for already-open Antigravity sessions or when hooks haven't reloaded yet!
pub fn start_transcript_watcher(state: SharedAgentState) {
    let last_seen = Arc::new(Mutex::new((PathBuf::new(), 0u64, 0u64)));

    // 1. Filesystem notify watcher for instant sub-100ms updates
    let state_watch = state.clone();
    let last_seen_watch = last_seen.clone();
    std::thread::spawn(move || {
        let state_cb = state_watch.clone();
        let seen_cb = last_seen_watch.clone();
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
                            process_transcript_file(&state_cb, &seen_cb, &path);
                        }
                    }
                }
            },
        ) {
            Ok(w) => w,
            Err(_) => return,
        };

        for dir in brain_candidate_dirs() {
            if dir.exists() {
                let _ = watcher.watch(&dir, RecursiveMode::Recursive);
            }
        }

        // Keep watcher alive + poll every 1.1s for brand-new conversations created after startup
        loop {
            std::thread::sleep(std::time::Duration::from_millis(1100));
            if let Some((latest_path, mod_ms, len)) = find_latest_transcript() {
                let changed = last_seen_watch
                    .lock()
                    .map(|g| g.0 != latest_path || g.1 != mod_ms || g.2 != len)
                    .unwrap_or(true);
                if changed {
                    // Only react to active sessions updated within the last 12 seconds
                    if now_ms().saturating_sub(mod_ms) < 12_000 {
                        process_transcript_file(&state_watch, &last_seen_watch, &latest_path);
                    } else if let Ok(mut g) = last_seen_watch.lock() {
                        *g = (latest_path, mod_ms, len);
                    }
                }
            }
        }
    });
}

fn process_transcript_file(
    state: &SharedAgentState,
    last_seen: &Arc<Mutex<(PathBuf, u64, u64)>>,
    path: &Path,
) {
    // Prefer direct hook event if one arrived within the last 1.2s
    if let Ok(snap) = state.snapshot.lock() {
        if snap.source == "hook" && now_ms().saturating_sub(snap.updated_at) < 1200 {
            return;
        }
    }

    let Ok(meta) = fs::metadata(path) else {
        return;
    };
    let mod_ms = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    let len = meta.len();

    if let Ok(mut g) = last_seen.lock() {
        if g.0 == path && g.1 == mod_ms && g.2 == len {
            return;
        }
        *g = (path.to_path_buf(), mod_ms, len);
    }

    let Ok(content) = fs::read_to_string(path) else {
        return;
    };

    // Inspect last meaningful JSON line in transcript.jsonl
    let Some(last_json) = content
        .lines()
        .rev()
        .filter(|l| !l.trim().is_empty())
        .find_map(|l| serde_json::from_str::<Value>(l).ok())
    else {
        return;
    };

    let step_type = last_json
        .get("type")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let model = last_json
        .get("model")
        .and_then(|v| v.as_str())
        .unwrap_or("");

    let mut changed_emit = false;
    {
        let mut snap = match state.snapshot.lock() {
            Ok(s) => s,
            Err(_) => return,
        };
        let ts = now_ms();
        if !model.is_empty() {
            snap.model_name = model.to_string();
        }
        snap.source = "watcher".to_string();
        snap.updated_at = ts;

        match step_type {
            "USER_INPUT" => {
                let raw_text = last_json
                    .get("content")
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                let prompt = first_clean_line(raw_text, 96);
                if !prompt.is_empty() {
                    snap.summary = prompt;
                }
                snap.started_at = Some(ts);
                snap.status = "working".to_string();
                snap.phase = "reading".to_string();
                snap.step_index = 0;
                snap.command.clear();
                snap.file_name.clear();
                snap.diff_removed.clear();
                snap.diff_added.clear();
                changed_emit = true;
            }
            "PLANNER_RESPONSE" => {
                let tool_calls = last_json
                    .get("tool_calls")
                    .and_then(|v| v.as_array())
                    .cloned()
                    .unwrap_or_default();

                if let Some(last_tc) = tool_calls.last() {
                    let tool_name = last_tc
                        .get("name")
                        .and_then(|v| v.as_str())
                        .unwrap_or("");
                    let args = last_tc.get("args");

                    if snap.status != "working" {
                        snap.started_at = Some(ts);
                    }
                    snap.status = "working".to_string();
                    snap.tool_name = tool_name.to_string();

                    if tool_name.contains("edit") || tool_name.contains("write") {
                        snap.phase = "editing".to_string();
                        snap.step_index = 1;
                        if let Some(p_val) = args.and_then(|a| a.get("Path").or_else(|| a.get("path"))) {
                            let full_p = unquote_arg(p_val);
                            if let Some(ws) = infer_workspace_from_path(&full_p) {
                                snap.workspace = ws;
                            }
                            snap.file_name = Path::new(&full_p)
                                .file_name()
                                .and_then(|n| n.to_str())
                                .unwrap_or(&full_p)
                                .to_string();
                            snap.file_lang = detect_lang(&full_p);
                        }
                        snap.diff_removed = args
                            .and_then(|a| a.get("Target"))
                            .map(|v| first_clean_line(&unquote_arg(v), 58))
                            .unwrap_or_default();
                        snap.diff_added = args
                            .and_then(|a| a.get("Replacement").or_else(|| a.get("Content")))
                            .map(|v| first_clean_line(&unquote_arg(v), 58))
                            .unwrap_or_default();
                        snap.command.clear();
                    } else if tool_name.contains("run_command") || tool_name.contains("terminal") {
                        let cmd = args
                            .and_then(|a| a.get("CommandLine").or_else(|| a.get("toolSummary")))
                            .map(unquote_arg)
                            .unwrap_or_else(|| tool_name.to_string());
                        let lower_cmd = cmd.to_lowercase();
                        snap.phase = if lower_cmd.contains("test")
                            || lower_cmd.contains("build")
                            || lower_cmd.contains("tsc")
                        {
                            "testing".to_string()
                        } else {
                            "running".to_string()
                        };
                        snap.step_index = 2;
                        snap.command = first_clean_line(&cmd, 68);
                        snap.file_name.clear();
                        snap.diff_removed.clear();
                        snap.diff_added.clear();
                    } else {
                        snap.phase = "reading".to_string();
                        snap.step_index = snap.step_index.min(1);
                        if let Some(p_val) = args.and_then(|a| a.get("Path").or_else(|| a.get("path"))) {
                            let full_p = unquote_arg(p_val);
                            if let Some(ws) = infer_workspace_from_path(&full_p) {
                                snap.workspace = ws;
                            }
                            snap.file_name = Path::new(&full_p)
                                .file_name()
                                .and_then(|n| n.to_str())
                                .unwrap_or(&full_p)
                                .to_string();
                            snap.file_lang = detect_lang(&full_p);
                            snap.command.clear();
                        }
                    }
                    changed_emit = true;
                } else if let Some(resp_text) = last_json.get("content").and_then(|v| v.as_str()) {
                    let clean_summary = first_clean_line(resp_text, 110);
                    if !clean_summary.is_empty() && snap.status == "working" {
                        snap.status = "done_unread".to_string();
                        snap.phase = "done".to_string();
                        snap.step_index = 3;
                        snap.summary = clean_summary;
                        snap.command.clear();
                        snap.jobs_today = snap.jobs_today.saturating_add(1);
                        changed_emit = true;
                    }
                }
            }
            "GENERIC" => {
                // Tool execution completed; keep working status fresh
                if snap.status != "working" {
                    snap.started_at = Some(ts);
                    snap.status = "working".to_string();
                    snap.phase = "reading".to_string();
                    changed_emit = true;
                }
            }
            _ => {}
        }
    }

    if changed_emit {
        state.emit_current();
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HookInstallStatus {
    pub installed: bool,
    pub brain_detected: bool,
    pub sessions_count: u32,
    pub server_running: bool,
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
    let brain_dirs = brain_candidate_dirs();
    let brain_detected = brain_dirs.iter().any(|d| d.exists());
    let (sessions_count, _) = scan_brain_summary();
    let server_running = HOOK_SERVER_RUNNING.load(Ordering::Relaxed);

    let Some((script_path, hooks_path)) = hooks_paths() else {
        return HookInstallStatus {
            installed: false,
            brain_detected,
            sessions_count,
            server_running,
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

    let installed = script_ok && hooks_ok;

    let message = match (installed, brain_detected) {
        (true, true) => format!(
            "Antigravity ulangan · Hook + Brain faol ({} ta sessiya)",
            sessions_count
        ),
        (true, false) => "Hook ulandi · Antigravity ishga tushishi kutilmoqda".to_string(),
        (false, true) => format!(
            "Brain kuzatuvchi faol ({} ta sessiya) · Hook ulash tavsiya etiladi",
            sessions_count
        ),
        (false, false) => "Antigravity hali ulanmagan".to_string(),
    };

    HookInstallStatus {
        installed,
        brain_detected,
        sessions_count,
        server_running,
        hooks_path: hooks_path.display().to_string(),
        script_path: script_path.display().to_string(),
        message,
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

    // Use forward slashes so both cmd /c and sh -c execute cleanly without escape issues
    let normalized_script = script_path.to_string_lossy().replace('\\', "/");
    let cmd = format!("node \"{}\"", normalized_script);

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

    Ok(check_hooks_installed())
}
