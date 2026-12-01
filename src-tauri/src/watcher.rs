use crate::parser;
use notify::{Event, RecursiveMode, Watcher};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::Emitter;

pub struct WatchHandle(pub Mutex<Option<notify::RecommendedWatcher>>);

static MUTE_UNTIL_MS: AtomicU64 = AtomicU64::new(0);

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn mute_for(duration: Duration) {
    let until = now_ms().saturating_add(duration.as_millis() as u64);
    MUTE_UNTIL_MS.fetch_max(until, Ordering::Relaxed);
}

pub fn start(app: tauri::AppHandle, dirs: Vec<PathBuf>) -> Result<notify::RecommendedWatcher, String> {
    let mut watcher = notify::recommended_watcher(move |res: Result<Event, notify::Error>| {
        let Ok(event) = res else { return };
        if now_ms() < MUTE_UNTIL_MS.load(Ordering::Relaxed) {
            return;
        }

        let mutating = event.kind.is_create()
            || event.kind.is_modify()
            || event.kind.is_remove()
            || matches!(event.kind, notify::EventKind::Any);
        let relevant = event.paths.iter().any(|p| {
            let is_hidden = p
                .file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with('.'));
            !is_hidden && (parser::is_font_file(p) || p.is_dir() || p.extension().is_none())
        });
        if mutating && relevant {
            let _ = app.emit("fonts:changed", ());
        }
    })
    .map_err(|e| e.to_string())?;

    for dir in dirs {
        if dir.is_dir() {
            let _ = watcher.watch(&dir, RecursiveMode::Recursive);
        }
    }
    Ok(watcher)
}
