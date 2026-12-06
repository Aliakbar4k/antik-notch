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

    let (position_secs, duration_secs) = session
        .GetTimelineProperties()
        .map(|tl| {
            let pos = tl.Position().map(|d| (d.Duration.max(0) / 10_000_000) as u64).unwrap_or(0);
            let dur = tl.EndTime().map(|d| (d.Duration.max(0) / 10_000_000) as u64).unwrap_or(0);
            (pos, dur)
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
