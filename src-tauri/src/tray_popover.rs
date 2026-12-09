use crate::store::Store;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};

pub const POPOVER_LABEL: &str = "tray-popover";
pub const POPOVER_WIDTH: f64 = 360.0;
pub const POPOVER_HEIGHT: f64 = 480.0;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PlatformKind {
    Macos,
    Windows,
    Linux,
}

impl PlatformKind {
    pub fn current() -> Self {
        #[cfg(target_os = "macos")]
        {
            Self::Macos
        }
        #[cfg(target_os = "windows")]
        {
            Self::Windows
        }
        #[cfg(not(any(target_os = "macos", target_os = "windows")))]
        {
            Self::Linux
        }
    }
}

#[derive(Default)]
pub struct PopoverTiming {
    last_shown: Option<Instant>,
    last_hidden: Option<Instant>,
    intended_visible: bool,
    last_left_down: Option<Instant>,
}

pub fn point_in_tray_rect(
    point: (f64, f64),
    rect: Option<(f64, f64, f64, f64)>,
    margin: f64,
) -> bool {
    let Some((rx, ry, rw, rh)) = rect else {
        return true;
    };
    if rw <= 0.0 || rh <= 0.0 {
        return true;
    }
    let (px, py) = point;
    px >= rx - margin && px <= rx + rw + margin && py >= ry - margin && py <= ry + rh + margin
}

pub fn record_left_mouse_down(app: &AppHandle) {
    if let Some(st) = app.try_state::<PopoverState>() {
        if let Ok(mut timing) = st.0.lock() {
            timing.last_left_down = Some(Instant::now());
        }
    }
}

pub fn consume_valid_left_click(
    app: &AppHandle,
    point: (f64, f64),
    rect: Option<(f64, f64, f64, f64)>,
) -> bool {
    let down = app.try_state::<PopoverState>().and_then(|st| {
        st.0.lock().ok().and_then(|mut timing| timing.last_left_down.take())
    });
    let Some(down_at) = down else {
        return false;
    };
    down_at.elapsed() <= Duration::from_secs(2) && point_in_tray_rect(point, rect, 6.0)
}

pub struct PopoverState(pub Mutex<PopoverTiming>);

impl Default for PopoverState {
    fn default() -> Self {
        Self(Mutex::new(PopoverTiming::default()))
    }
}

pub fn tray_popover_enabled(app: &AppHandle) -> bool {
    app.try_state::<Store>()
        .and_then(|store| {
            store
                .0
                .lock()
                .ok()
                .and_then(|s| s.prefs.get("trayPopover").and_then(|v| v.as_bool()))
        })
        .unwrap_or(true)
}

/// Computes the physical `(x, y)` top-left window position for the tray popover.
///
/// `icon_rect` is `(x, y, width, height)` in physical pixels, `work_area` is
/// `(x, y, width, height)` in physical pixels, and `size` is `(width, height)` in
/// physical pixels.
pub fn compute_popover_position(
    platform: PlatformKind,
    icon_rect: Option<(f64, f64, f64, f64)>,
    work_area: (f64, f64, f64, f64),
    size: (f64, f64),
) -> (f64, f64) {
    let (wx, wy, ww, wh) = work_area;
    let (pw, ph) = size;
    let margin = match platform {
        PlatformKind::Macos => 6.0,
        PlatformKind::Windows | PlatformKind::Linux => 12.0,
    };

    let min_x = wx + 8.0;
    let max_x = (wx + ww - pw - 8.0).max(min_x);
    let min_y = wy + 6.0;
    let max_y = (wy + wh - ph - 8.0).max(min_y);

    let fallback_x = (wx + ww - pw - margin).clamp(min_x, max_x);

    let (raw_x, raw_y) = match (platform, icon_rect) {
        (PlatformKind::Macos, Some((ix, iy, iw, ih))) => {
            let x = ix + iw / 2.0 - pw / 2.0;
            let below = iy + ih + margin;
            let y = if below < wy { wy + margin } else { below };
            (x, y)
        }
        (PlatformKind::Macos, None) => (fallback_x, wy + margin),
        (PlatformKind::Windows, Some((ix, iy, iw, ih))) => {
            let center_x = ix + iw / 2.0 - pw / 2.0;
            let center_y = iy + ih / 2.0;
            let work_mid_y = wy + wh / 2.0;
            let work_mid_x = wx + ww / 2.0;

            if iy >= wy + wh - 4.0 || center_y > work_mid_y {
                // Bottom taskbar (most common on Windows 10/11)
                (center_x, (iy - ph - margin).min(wy + wh - ph - margin))
            } else if iy + ih <= wy + 4.0 {
                // Top taskbar
                (center_x, (iy + ih + margin).max(wy + margin))
            } else if ix + iw <= work_mid_x {
                // Left taskbar
                (ix + iw + margin, center_y - ph / 2.0)
            } else {
                // Right taskbar
                (ix - pw - margin, center_y - ph / 2.0)
            }
        }
        (PlatformKind::Windows, None) => (fallback_x, wy + wh - ph - margin),
        (PlatformKind::Linux, Some((ix, iy, iw, ih))) if iw > 0.0 || ih > 0.0 => {
            let x = ix + iw / 2.0 - pw / 2.0;
            let work_mid_y = wy + wh / 2.0;
            let y = if iy + ih / 2.0 <= work_mid_y {
                (iy + ih + margin).max(wy + margin)
            } else {
                (iy - ph - margin).min(wy + wh - ph - margin)
            };
            (x, y)
        }
        (PlatformKind::Linux, _) => (fallback_x, wy + margin),
    };

    (raw_x.clamp(min_x, max_x), raw_y.clamp(min_y, max_y))
}

fn find_target_monitor(app: &AppHandle, anchor: Option<(f64, f64, f64, f64)>) -> Option<tauri::Monitor> {
    if let Some((ax, ay, aw, ah)) = anchor {
        let cx = ax + aw / 2.0;
        let cy = ay + ah / 2.0;
        if let Ok(monitors) = app.available_monitors() {
            for m in monitors {
                let pos = m.position();
                let size = m.size();
                let mx = pos.x as f64;
                let my = pos.y as f64;
                let mw = size.width as f64;
                let mh = size.height as f64;
                if cx >= mx && cx <= mx + mw && cy >= my && cy <= my + mh {
                    return Some(m);
                }
            }
        }
    }
    app.primary_monitor().ok().flatten()
}

pub fn ensure_popover_window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(win) = app.get_webview_window(POPOVER_LABEL) {
        return Ok(win);
    }

    let win = WebviewWindowBuilder::new(
        app,
        POPOVER_LABEL,
        WebviewUrl::App("index.html?view=tray".into()),
    )
    .title("ZFontManager Quick Popover")
    .inner_size(POPOVER_WIDTH, POPOVER_HEIGHT)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .always_on_top(false)
    .skip_taskbar(true)
    .visible(false)
    .build()?;

    let handle = app.clone();
    win.on_window_event(move |event| match event {
        WindowEvent::CloseRequested { api, .. } => {
            api.prevent_close();
            hide_popover(&handle);
        }
        WindowEvent::Focused(true) => {
            let intended = handle
                .try_state::<PopoverState>()
                .and_then(|st| st.0.lock().ok().map(|t| t.intended_visible))
                .unwrap_or(false);
            if !intended {
                hide_popover(&handle);
            }
        }
        WindowEvent::Focused(false) => {
            let ignore = handle
                .try_state::<PopoverState>()
                .and_then(|st| {
                    st.0.lock()
                        .ok()
                        .and_then(|t| t.last_shown)
                        .map(|shown| shown.elapsed() < Duration::from_millis(150))
                })
                .unwrap_or(false);
            if !ignore {
                hide_popover(&handle);
            }
        }
        _ => {}
    });

    Ok(win)
}

pub fn hide_popover(app: &AppHandle) {
    if let Some(st) = app.try_state::<PopoverState>() {
        if let Ok(mut timing) = st.0.lock() {
            timing.intended_visible = false;
            timing.last_hidden = Some(Instant::now());
        }
    }
    if let Some(win) = app.get_webview_window(POPOVER_LABEL) {
        #[cfg(target_os = "macos")]
        let _ = win.set_visible_on_all_workspaces(false);
        let _ = win.set_always_on_top(false);
        let _ = win.hide();
    }
}

pub fn toggle_popover(app: &AppHandle, anchor: Option<(f64, f64, f64, f64)>) {
    let win = match ensure_popover_window(app) {
        Ok(w) => w,
        Err(_) => return,
    };

    let intended_visible = app
        .try_state::<PopoverState>()
        .and_then(|st| st.0.lock().ok().map(|t| t.intended_visible))
        .unwrap_or(false);

    if intended_visible || win.is_visible().unwrap_or(false) {
        hide_popover(app);
        return;
    }

    let recently_hidden = app
        .try_state::<PopoverState>()
        .and_then(|st| {
            st.0.lock()
                .ok()
                .and_then(|t| t.last_hidden)
                .map(|hidden| hidden.elapsed() < Duration::from_millis(250))
        })
        .unwrap_or(false);
    if recently_hidden {
        return;
    }

    if let Some(monitor) = find_target_monitor(app, anchor) {
        let scale = monitor.scale_factor();
        let wa = monitor.work_area();
        let work_area = (
            wa.position.x as f64,
            wa.position.y as f64,
            wa.size.width as f64,
            wa.size.height as f64,
        );
        let size = (POPOVER_WIDTH * scale, POPOVER_HEIGHT * scale);
        let (x, y) = compute_popover_position(PlatformKind::current(), anchor, work_area, size);
        let _ = win.set_position(tauri::PhysicalPosition::new(x.round() as i32, y.round() as i32));
    }

    if let Some(st) = app.try_state::<PopoverState>() {
        if let Ok(mut timing) = st.0.lock() {
            timing.intended_visible = true;
            timing.last_shown = Some(Instant::now());
        }
    }

    #[cfg(target_os = "macos")]
    let _ = win.set_visible_on_all_workspaces(true);
    let _ = win.set_always_on_top(true);
    let _ = win.show();
    let _ = win.set_focus();
    let _ = app.emit_to(POPOVER_LABEL, "tray-popover:shown", ());
}

pub fn update_tray_behavior(app: &AppHandle, enabled: bool) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        #[cfg(target_os = "macos")]
        let _ = tray.set_show_menu_on_left_click(!enabled);

        #[cfg(target_os = "windows")]
        let _ = tray.set_show_menu_on_left_click(false);

        if let Ok(menu) = crate::build_tray_menu(app, enabled) {
            let _ = tray.set_menu(Some(menu));
        }
    }
    if !enabled {
        hide_popover(app);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn macos_positions_below_menu_bar_and_clamps_right_edge() {
        let work = (0.0, 25.0, 1440.0, 875.0);
        let size = (360.0, 480.0);
        // Normal centered icon
        let (x, y) = compute_popover_position(
            PlatformKind::Macos,
            Some((1000.0, 0.0, 24.0, 24.0)),
            work,
            size,
        );
        assert_eq!(x, 1000.0 + 12.0 - 180.0);
        assert_eq!(y, 31.0);

        // Near right edge -> clamped inside work area
        let (rx, _) = compute_popover_position(
            PlatformKind::Macos,
            Some((1410.0, 0.0, 24.0, 24.0)),
            work,
            size,
        );
        assert_eq!(rx, 1440.0 - 360.0 - 8.0);
    }

    #[test]
    fn windows_positions_above_bottom_taskbar_and_clamps_edges() {
        let work = (0.0, 0.0, 1920.0, 1032.0);
        let size = (360.0, 480.0);
        let (x, y) = compute_popover_position(
            PlatformKind::Windows,
            Some((1750.0, 1040.0, 24.0, 32.0)),
            work,
            size,
        );
        assert_eq!(x, 1920.0 - 360.0 - 8.0);
        assert_eq!(y, 1032.0 - 480.0 - 12.0);

        // Fallback without icon rect
        let (fx, fy) = compute_popover_position(PlatformKind::Windows, None, work, size);
        assert_eq!(fx, 1920.0 - 360.0 - 12.0);
        assert_eq!(fy, 1032.0 - 480.0 - 12.0);
    }

    #[test]
    fn linux_handles_top_panel_bottom_panel_and_missing_rect() {
        let work = (0.0, 32.0, 1920.0, 1048.0);
        let size = (360.0, 480.0);

        // Top panel icon (GNOME/XFCE)
        let (tx, ty) = compute_popover_position(
            PlatformKind::Linux,
            Some((1600.0, 4.0, 24.0, 24.0)),
            work,
            size,
        );
        assert_eq!(tx, 1600.0 + 12.0 - 180.0);
        assert_eq!(ty, 44.0);

        // Bottom panel icon (KDE)
        let (_, by) = compute_popover_position(
            PlatformKind::Linux,
            Some((1600.0, 1044.0, 24.0, 24.0)),
            work,
            size,
        );
        assert_eq!(by, 1044.0 - 480.0 - 12.0);

        // Wayland AppIndicator without rect -> top-right fallback
        let (wx, wy) = compute_popover_position(PlatformKind::Linux, None, work, size);
        assert_eq!(wx, 1920.0 - 360.0 - 12.0);
        assert_eq!(wy, 32.0 + 12.0);
    }

    #[test]
    fn tray_rect_hit_test_handles_bounds_margin_and_missing_rect() {
        let rect = Some((1000.0, 0.0, 24.0, 24.0));
        assert!(point_in_tray_rect((1012.0, 12.0), rect, 6.0));
        assert!(point_in_tray_rect((995.0, 29.0), rect, 6.0));
        assert!(!point_in_tray_rect((900.0, 12.0), rect, 6.0));
        assert!(!point_in_tray_rect((1012.0, 200.0), rect, 6.0));
        assert!(point_in_tray_rect((50.0, 50.0), None, 6.0));
        assert!(point_in_tray_rect((50.0, 50.0), Some((0.0, 0.0, 0.0, 0.0)), 6.0));
    }
}
