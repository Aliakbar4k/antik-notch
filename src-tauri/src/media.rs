use serde::Serialize;

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub has_session: bool,
    pub is_playing: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub position_secs: u64,
    pub duration_secs: u64,
    pub thumbnail: Option<String>,
    pub source_app: String,
}

/// Converts current UTC time to Windows UniversalTime (100ns ticks since 1601-01-01 UTC)
#[cfg(target_os = "windows")]
fn now_windows_ticks() -> i64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    // Difference between 1601-01-01 and 1970-01-01 in 100ns ticks
    const EPOCH_DIFF_TICKS: i64 = 116_444_736_000_000_000;
    let unix_nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos() as i64)
        .unwrap_or(0);
    (unix_nanos / 100) + EPOCH_DIFF_TICKS
}

#[cfg(target_os = "windows")]
pub fn query_media_state() -> MediaState {
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };
    use windows::Storage::Streams::DataReader;

    let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync() else {
        return MediaState::default();
    };
    let Ok(manager) = op.get() else {
        return MediaState::default();
    };
    let Ok(session) = manager.GetCurrentSession() else {
        return MediaState::default();
    };

    let source_app = session
        .SourceAppUserModelId()
        .map(|s| s.to_string())
        .unwrap_or_default();

    let is_playing = session
        .GetPlaybackInfo()
        .and_then(|info| info.PlaybackStatus())
        .map(|st| st == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
        .unwrap_or(false);

    // Accurate Windows SMTC timeline calculation:
    // Windows only updates `Position` on play/pause/seek, so while playing we add
    // `(now - LastUpdatedTime)` to `Position` and subtract `StartTime`.
    let (position_secs, duration_secs) = session
        .GetTimelineProperties()
        .map(|tl| {
            let start_ticks = tl.StartTime().map(|d| d.Duration).unwrap_or(0);
            let end_ticks = tl.EndTime().map(|d| d.Duration).unwrap_or(0);
            let raw_pos_ticks = tl.Position().map(|d| d.Duration).unwrap_or(0);
            let last_updated = tl.LastUpdatedTime().map(|dt| dt.UniversalTime).unwrap_or(0);

            let dur_ticks = (end_ticks - start_ticks).max(0);
            let mut rel_pos_ticks = (raw_pos_ticks - start_ticks).max(0);

            if is_playing && last_updated > 0 {
                let elapsed = (now_windows_ticks() - last_updated).max(0);
                // Guard against bogus huge elapsed values (> 6 hours) from stale players
                if elapsed < 6 * 3600 * 10_000_000 {
                    rel_pos_ticks = rel_pos_ticks.saturating_add(elapsed);
                }
            }

            if dur_ticks > 0 {
                rel_pos_ticks = rel_pos_ticks.min(dur_ticks);
            }

            (
                (rel_pos_ticks / 10_000_000) as u64,
                (dur_ticks / 10_000_000) as u64,
            )
        })
        .unwrap_or((0, 0));

    let Ok(props_op) = session.TryGetMediaPropertiesAsync() else {
        return MediaState {
            has_session: true,
            is_playing,
            source_app,
            position_secs,
            duration_secs,
            ..Default::default()
        };
    };
    let Ok(props) = props_op.get() else {
        return MediaState::default();
    };

    let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
    let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
    let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();

    let thumbnail = props.Thumbnail().ok().and_then(|thumb_ref| {
        let stream = thumb_ref.OpenReadAsync().ok()?.get().ok()?;
        let size = stream.Size().ok()? as u32;
        if size == 0 || size > 2_000_000 {
            return None;
        }
        let reader = DataReader::CreateDataReader(&stream).ok()?;
        reader.LoadAsync(size).ok()?.get().ok()?;
        let mut buf = vec![0u8; size as usize];
        reader.ReadBytes(&mut buf).ok()?;
        Some(format!("data:image/png;base64,{}", STANDARD.encode(&buf)))
    });

    MediaState {
        has_session: !title.is_empty() || !artist.is_empty(),
        is_playing,
        title,
        artist,
        album,
        position_secs,
        duration_secs,
        thumbnail,
        source_app,
    }
}

#[cfg(not(target_os = "windows"))]
pub fn query_media_state() -> MediaState {
    MediaState::default()
}

#[cfg(target_os = "windows")]
pub fn control_media(action: &str) -> Result<bool, String> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

    let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
        .map_err(|e| e.to_string())?
        .get()
        .map_err(|e| e.to_string())?;

    let session = manager.GetCurrentSession().map_err(|e| e.to_string())?;

    let ok = match action {
        "toggle" => session
            .TryTogglePlayPauseAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        "next" => session
            .TrySkipNextAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        "prev" => session
            .TrySkipPreviousAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        _ => false,
    };

    Ok(ok)
}

#[cfg(not(target_os = "windows"))]
pub fn control_media(_action: &str) -> Result<bool, String> {
    Ok(false)
}
