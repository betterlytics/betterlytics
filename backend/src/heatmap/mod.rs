//! Heatmap click ingestion: the collector sends one batch of clicks per page view,
//! stored as one `analytics.heatmap_clicks` row per click. Every click is stored on a grid, x in
//! 1% steps of the layout width on its device's width, y in 16 px rows, offsets in 5% steps and
//! the time to the hour, so batches from older scripts are stored like the current one's.

pub mod capture;
mod selector;

use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};

use axum::{
    extract::{State, rejection::BytesRejection},
    http::StatusCode,
};
use bytes::Bytes;
use chrono::{DateTime, DurationRound, Utc};
use serde::Deserialize;
use tokio::sync::mpsc::{Sender, error::TrySendError};
use tracing::warn;
use url::Url;

use crate::bot_detection;
use crate::client_request::ClientRequest;
use crate::db::HeatmapClickRow;
use crate::metrics::MetricsCollector;
use crate::processing::EventProcessor;
use crate::site_config::SiteConfigCache;
use crate::url_utils::extract_domain_and_path_from_url;
use crate::validation::validate_site_policies;

pub const MAX_BATCH_BYTES: usize = 64 * 1024;
const MAX_CLICKS_PER_BATCH: usize = 200;
const MAX_SELECTOR_CHARS: usize = 500;
const MAX_SITE_ID_CHARS: usize = 100;
const MAX_URL_CHARS: usize = 2048;
const MAX_SCREEN_RESOLUTION_CHARS: usize = 32;
pub(crate) const MAX_VIEWPORT_WIDTH: u32 = 16_384;
pub(crate) const MAX_DOCUMENT_HEIGHT: u32 = 1_000_000;
const MAX_CLICK_AGE_MS: f64 = 24.0 * 60.0 * 60.0 * 1000.0;
const ROW_PX: u32 = 16;
const PAGE_HEIGHT_STEP_PX: u32 = 100;
const OFFSET_STEPS: f64 = 20.0;

pub struct HeatmapCtx {
    pub processor: Arc<EventProcessor>,
    pub metrics: Option<Arc<MetricsCollector>>,
    pub site_cfg_cache: Arc<SiteConfigCache>,
    pub click_tx: Sender<HeatmapClickRow>,
}

#[derive(Deserialize)]
struct ClickBatch {
    site_id: String,
    url: String,
    /// Sent by older scripts only; read by bot detection, never stored
    #[serde(default)]
    screen_resolution: String,
    /// Width click positions are measured against: the device's width from current scripts, the
    /// layout width without the scrollbar from older ones
    viewport_width: u32,
    /// Window width with the scrollbar, which older scripts send to bucket the device by
    #[serde(default)]
    window_width: Option<u32>,
    /// Wider than the viewport on horizontally scrolled pages, where page_x runs past it
    #[serde(default)]
    document_width: Option<u32>,
    document_height: u32,
    clicks: Vec<RawClick>,
}

impl ClickBatch {
    fn page_width(&self) -> u32 {
        self.document_width.unwrap_or(0).max(self.viewport_width)
    }
}

#[derive(Deserialize)]
struct RawClick {
    page_x: f64,
    page_y: f64,
    selector: String,
    /// Position inside the element as fractions of its width and height
    offset_x: f64,
    offset_y: f64,
    /// Element is position: fixed or sticky
    #[serde(default)]
    fixed: bool,
    /// How long before the batch was sent the click happened, from older scripts; avoids trusting
    /// the client clock
    #[serde(default)]
    ms_ago: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum RefuseReason {
    Invalid,
    TooLarge,
    Blocked,
    RateLimited,
}

impl RefuseReason {
    fn as_str(self) -> &'static str {
        match self {
            Self::Invalid => "invalid",
            Self::TooLarge => "too_large",
            Self::Blocked => "blocked",
            Self::RateLimited => "rate_limited",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum DropReason {
    Selector,
    Position,
    Offset,
}

impl DropReason {
    fn as_str(self) -> &'static str {
        match self {
            Self::Selector => "selector",
            Self::Position => "position",
            Self::Offset => "offset",
        }
    }
}

struct Refusal {
    reason: RefuseReason,
    status: StatusCode,
    message: String,
}

impl Refusal {
    fn new(reason: RefuseReason, status: StatusCode, message: impl Into<String>) -> Self {
        Self { reason, status, message: message.into() }
    }

    fn invalid(message: impl Into<String>) -> Self {
        Self::new(RefuseReason::Invalid, StatusCode::BAD_REQUEST, message)
    }
}

/// Takes raw bytes rather than `Json` so the collector can send a text body, which
/// sendBeacon and keepalive fetch deliver without a CORS preflight
pub async fn upload_clicks(
    State(ctx): State<Arc<HeatmapCtx>>,
    client: ClientRequest,
    body: Result<Bytes, BytesRejection>,
) -> Result<StatusCode, (StatusCode, String)> {
    let received_at = Utc::now();
    let result = match body {
        Ok(body) => store_clicks(&ctx, &client, &body, received_at).await,
        Err(e) => {
            let reason = if e.status() == StatusCode::PAYLOAD_TOO_LARGE {
                RefuseReason::TooLarge
            } else {
                RefuseReason::Invalid
            };
            Err(Refusal::new(reason, e.status(), e.body_text()))
        }
    };
    match result {
        Ok(()) => Ok(StatusCode::NO_CONTENT),
        Err(r) => {
            if let Some(m) = &ctx.metrics {
                m.increment_heatmap_batches_refused(r.reason.as_str());
            }
            Err((r.status, r.message))
        }
    }
}

async fn store_clicks(
    ctx: &HeatmapCtx,
    client: &ClientRequest,
    body: &[u8],
    received_at: DateTime<Utc>,
) -> Result<(), Refusal> {
    let batch: ClickBatch = serde_json::from_slice(body).map_err(|_| Refusal::invalid("invalid click batch"))?;
    if batch.clicks.len() > MAX_CLICKS_PER_BATCH {
        return Err(Refusal::new(RefuseReason::TooLarge, StatusCode::PAYLOAD_TOO_LARGE, "too many clicks"));
    }
    validate_batch(&batch)?;

    validate_site_policies(&ctx.site_cfg_cache, &batch.site_id, &batch.url, &client.ip)
        .await
        .map_err(|e| Refusal::new(RefuseReason::Blocked, StatusCode::FORBIDDEN, e.to_string()))?;

    if ctx.processor.check_header_request(
        "heatmap",
        &batch.site_id,
        &client.ip,
        &client.user_agent,
        &client.sec_ch_ua,
        &batch.url,
        &batch.screen_resolution,
        client.prefetch,
    ) {
        return Err(Refusal::new(RefuseReason::Blocked, StatusCode::FORBIDDEN, "rejected"));
    }

    if bot_detection::velocity::check_heatmap(&batch.site_id, &client.ip) {
        warn!(site_id = %batch.site_id, "rejected heatmap batch: velocity limit exceeded");
        return Err(Refusal::new(RefuseReason::RateLimited, StatusCode::TOO_MANY_REQUESTS, "rate limited"));
    }
    bot_detection::velocity::record_heatmap(&batch.site_id, &client.ip, batch.clicks.len());

    let (_, path) = extract_domain_and_path_from_url(&batch.url);
    let device = device_from_viewport(bucket_width(batch.viewport_width, batch.window_width));
    let width = device_width(device);
    let page_width = batch.page_width();
    let document_height = grid_page_height(batch.document_height);
    let mut rows = Vec::with_capacity(batch.clicks.len());
    for click in &batch.clicks {
        if let Err(reason) = validate_click(click, page_width, batch.document_height) {
            if let Some(m) = &ctx.metrics {
                m.increment_heatmap_clicks_dropped(reason.as_str(), 1);
            }
            continue;
        }
        rows.push(HeatmapClickRow {
            site_id: batch.site_id.clone(),
            url: path.clone(),
            device: device.to_string(),
            viewport_width: width,
            document_height,
            page_x: grid_x(click.page_x, batch.viewport_width, width),
            page_y: grid_y(click.page_y),
            selector: click.selector.clone(),
            offset_x: grid_offset(click.offset_x),
            offset_y: grid_offset(click.offset_y),
            is_fixed: click.fixed,
            timestamp: click_hour(received_at, click.ms_ago),
        });
    }

    enqueue(ctx, rows);
    Ok(())
}

/// Logs one in every 1000 dropped batches so a sustained overflow cannot flood the log;
/// the dropped_total metric carries the exact click count.
static DROP_LOG_SAMPLE: AtomicU64 = AtomicU64::new(0);

fn enqueue(ctx: &HeatmapCtx, rows: Vec<HeatmapClickRow>) {
    let total = rows.len() as u64;
    let mut accepted = 0u64;
    let mut failure = None;
    for row in rows {
        match ctx.click_tx.try_send(row) {
            Ok(()) => accepted += 1,
            Err(TrySendError::Full(_)) => {
                failure = Some("channel_full");
                break;
            }
            Err(TrySendError::Closed(_)) => {
                failure = Some("channel_closed");
                break;
            }
        }
    }
    if let Some(m) = &ctx.metrics {
        m.increment_heatmap_clicks_accepted(accepted);
        if let Some(reason) = failure {
            m.increment_events_dropped(reason, "analytics.heatmap_clicks", total - accepted);
        }
    }
    if let Some(reason) = failure {
        let batch_drops = DROP_LOG_SAMPLE.fetch_add(1, Ordering::Relaxed);
        if batch_drops.is_multiple_of(1000) {
            warn!(
                reason,
                dropped = total - accepted,
                sampled_drop_number = batch_drops + 1,
                "Heatmap channel unavailable, dropping clicks"
            );
        }
    }
}

fn validate_batch(batch: &ClickBatch) -> Result<(), Refusal> {
    if batch.site_id.is_empty() || batch.site_id.len() > MAX_SITE_ID_CHARS || has_control_chars(&batch.site_id) {
        return Err(Refusal::invalid("invalid site_id"));
    }
    if batch.url.is_empty()
        || batch.url.len() > MAX_URL_CHARS
        || has_control_chars(&batch.url)
        || Url::parse(&batch.url).is_err()
    {
        return Err(Refusal::invalid("invalid url"));
    }
    if batch.screen_resolution.len() > MAX_SCREEN_RESOLUTION_CHARS || has_control_chars(&batch.screen_resolution) {
        return Err(Refusal::invalid("invalid screen_resolution"));
    }
    if !(1..=MAX_VIEWPORT_WIDTH).contains(&batch.viewport_width) {
        return Err(Refusal::invalid("invalid viewport_width"));
    }
    if batch.document_width.is_some_and(|width| !(1..=MAX_VIEWPORT_WIDTH).contains(&width)) {
        return Err(Refusal::invalid("invalid document_width"));
    }
    if !(1..=MAX_DOCUMENT_HEIGHT).contains(&batch.document_height) {
        return Err(Refusal::invalid("invalid document_height"));
    }
    Ok(())
}

/// A bad click is dropped on its own; the rest of its batch is still stored
fn validate_click(click: &RawClick, page_width: u32, document_height: u32) -> Result<(), DropReason> {
    if click.selector.is_empty()
        || click.selector.chars().count() > MAX_SELECTOR_CHARS
        || has_control_chars(&click.selector)
        || !selector::has_collector_shape(&click.selector)
    {
        return Err(DropReason::Selector);
    }
    let within = |value: f64, max: u32| value.is_finite() && (0.0..=f64::from(max)).contains(&value);
    if !within(click.page_x, page_width) || !within(click.page_y, document_height) {
        return Err(DropReason::Position);
    }
    let fraction = |value: f64| value.is_finite() && (0.0..=1.0).contains(&value);
    if !fraction(click.offset_x) || !fraction(click.offset_y) {
        return Err(DropReason::Offset);
    }
    Ok(())
}

/// The width devices are bucketed by. CSS breakpoints count the scrollbar, so it is the window
/// width when one was sent (never below the layout width), else viewport_width, which current
/// heatmap scripts send as their device's width and the oldest as the layout width.
pub(crate) fn bucket_width(viewport_width: u32, window_width: Option<u32>) -> u32 {
    window_width
        .filter(|w| (viewport_width..=MAX_VIEWPORT_WIDTH).contains(w))
        .unwrap_or(viewport_width)
}

/// The `device.rs` buckets with laptop and desktop merged, applied to the viewport,
/// since the page layout follows the viewport rather than the screen
pub(crate) fn device_from_viewport(viewport_width: u32) -> &'static str {
    match viewport_width {
        0..=575 => "mobile",
        576..=991 => "tablet",
        _ => "desktop",
    }
}

/// The width a device's clicks are stored against, which heatmap.js also sends in place of the
/// visitor's widths. Each sits inside its device's range, so older backends bucket batches from
/// current scripts alike, and 1% of each is a whole pixel.
fn device_width(device: &str) -> u16 {
    match device {
        "mobile" => 400,
        "tablet" => 800,
        _ => 1600,
    }
}

/// x as a share of the width it was measured against, in 1% steps of the device's width; past
/// 100% on pages that scroll sideways
fn grid_x(page_x: f64, measured_against: u32, width: u16) -> u32 {
    let percent = (page_x * 100.0 / f64::from(measured_against)).round() as u32;
    percent * u32::from(width / 100)
}

fn grid_y(page_y: f64) -> u32 {
    (page_y / f64::from(ROW_PX)).floor() as u32 * ROW_PX
}

/// Rounded up, so a click's row never lies below the page
fn grid_page_height(document_height: u32) -> u32 {
    document_height.div_ceil(PAGE_HEIGHT_STEP_PX) * PAGE_HEIGHT_STEP_PX
}

fn grid_offset(offset: f64) -> f32 {
    ((offset * OFFSET_STEPS).round() / OFFSET_STEPS) as f32
}

fn click_hour(received_at: DateTime<Utc>, ms_ago: f64) -> DateTime<Utc> {
    let ms_ago = if ms_ago.is_finite() { ms_ago.clamp(0.0, MAX_CLICK_AGE_MS) } else { 0.0 };
    let clicked_at = received_at - chrono::Duration::milliseconds(ms_ago as i64);
    clicked_at.duration_trunc(chrono::Duration::hours(1)).unwrap_or(clicked_at)
}

fn has_control_chars(input: &str) -> bool {
    input.chars().any(char::is_control)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::geoip::GeoIpService;
    use crate::postgres::PostgresError;
    use crate::processing::{BotEvent, ProcessedEvent};
    use crate::site_config::repository::SiteConfigRecord;
    use crate::site_config::{RefreshConfig, SiteConfigDataSource};
    use serde_json::json;
    use tokio::sync::mpsc;

    const SITE: &str = "heatmap-handler-site";
    const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
    const CH_UA: &str = r#""Google Chrome";v="141", "Not?A_Brand";v="8", "Chromium";v="141""#;

    struct OneSite;

    #[async_trait::async_trait]
    impl SiteConfigDataSource for OneSite {
        async fn fetch_all_configs(&self) -> Result<Vec<SiteConfigRecord>, PostgresError> {
            Ok(vec![SiteConfigRecord {
                site_id: SITE.to_string(),
                domain: "example.com".to_string(),
                blacklisted_ips: Vec::new(),
                enforce_domain: true,
                updated_at: Utc::now(),
            }])
        }

        async fn fetch_configs_updated_since(&self, _: DateTime<Utc>) -> Result<Vec<SiteConfigRecord>, PostgresError> {
            Ok(Vec::new())
        }
    }

    struct Harness {
        ctx: HeatmapCtx,
        clicks: mpsc::Receiver<HeatmapClickRow>,
        _events: mpsc::Receiver<ProcessedEvent>,
        _bots: mpsc::Receiver<BotEvent>,
    }

    impl Harness {
        async fn new() -> Self {
            let (event_tx, events) = mpsc::channel(16);
            let (bot_tx, bots) = mpsc::channel(16);
            let (click_tx, clicks) = mpsc::channel(4096);
            let processor = EventProcessor::new(GeoIpService::disabled(), None, event_tx, bot_tx, None, false, false);
            let site_cfg_cache = SiteConfigCache::initialize(Arc::new(OneSite), RefreshConfig::default(), None)
                .await
                .unwrap();
            let ctx = HeatmapCtx { processor: Arc::new(processor), metrics: None, site_cfg_cache, click_tx };
            Self { ctx, clicks, _events: events, _bots: bots }
        }

        async fn send(&self, ip: &str, user_agent: &str, sec_ch_ua: &str, body: &[u8]) -> Result<(), StatusCode> {
            let client = ClientRequest {
                ip: ip.to_string(),
                user_agent: user_agent.to_string(),
                sec_ch_ua: sec_ch_ua.to_string(),
                prefetch: false,
            };
            store_clicks(&self.ctx, &client, body, Utc::now()).await.map_err(|r| r.status)
        }

        async fn send_clicks(&self, ip: &str, clicks: usize) -> Result<(), StatusCode> {
            self.send(ip, UA, CH_UA, &batch_body(clicks)).await
        }

        fn stored(&mut self) -> Vec<HeatmapClickRow> {
            std::iter::from_fn(|| self.clicks.try_recv().ok()).collect()
        }
    }

    /// A batch as heatmap.js sends it now, already on the grid
    fn batch_body(clicks: usize) -> Vec<u8> {
        let clicks: Vec<_> = (0..clicks)
            .map(|i| json!({"page_x": 160, "page_y": 32, "selector": format!("button#c{i}"), "offset_x": 0.5, "offset_y": 0.45}))
            .collect();
        serde_json::to_vec(&json!({
            "site_id": SITE, "url": "https://example.com/pricing?q=1#top",
            "viewport_width": 1600, "document_height": 3000, "clicks": clicks,
        }))
        .unwrap()
    }

    fn click(page_x: f64, page_y: f64, selector: &str, offset: (f64, f64)) -> RawClick {
        RawClick {
            page_x,
            page_y,
            selector: selector.to_string(),
            offset_x: offset.0,
            offset_y: offset.1,
            fixed: false,
            ms_ago: 0.0,
        }
    }

    fn batch(viewport_width: u32, document_height: u32) -> ClickBatch {
        ClickBatch {
            site_id: "site".to_string(),
            url: "https://example.com/pricing".to_string(),
            screen_resolution: "1920x1080".to_string(),
            viewport_width,
            window_width: None,
            document_width: None,
            document_height,
            clicks: Vec::new(),
        }
    }

    #[test]
    fn device_buckets_follow_the_viewport_width() {
        assert_eq!(device_from_viewport(1), "mobile");
        assert_eq!(device_from_viewport(575), "mobile");
        assert_eq!(device_from_viewport(576), "tablet");
        assert_eq!(device_from_viewport(991), "tablet");
        assert_eq!(device_from_viewport(992), "desktop");
        assert_eq!(device_from_viewport(2560), "desktop");
    }

    #[test]
    fn devices_bucket_on_the_window_width_when_sent() {
        assert_eq!(device_from_viewport(bucket_width(983, Some(1000))), "desktop");
        assert_eq!(device_from_viewport(bucket_width(983, None)), "tablet");
        assert_eq!(bucket_width(983, Some(900)), 983);
        assert_eq!(bucket_width(983, Some(MAX_VIEWPORT_WIDTH + 1)), 983);
    }

    #[test]
    fn device_widths_sit_inside_their_device_with_one_percent_a_whole_pixel() {
        for device in ["mobile", "tablet", "desktop"] {
            let width = device_width(device);
            assert_eq!(device_from_viewport(u32::from(width)), device);
            assert_eq!(width % 100, 0, "{device}");
        }
    }

    #[test]
    fn positions_are_stored_on_the_grid() {
        assert_eq!(grid_x(640.0, 1280, 1600), 800);
        assert_eq!(grid_x(647.0, 1280, 1600), 816);
        assert_eq!(grid_x(0.0, 1280, 1600), 0);
        assert_eq!(grid_x(1280.0, 1280, 1600), 1600);
        assert_eq!(grid_x(2560.0, 1280, 1600), 3200);
        assert_eq!(grid_x(195.0, 390, 400), 200);
        assert_eq!(grid_x(384.0, 768, 800), 400);
        assert_eq!(grid_x(116.0, 400, 400), 116);

        assert_eq!(grid_y(0.0), 0);
        assert_eq!(grid_y(15.0), 0);
        assert_eq!(grid_y(1237.0), 1232);
        assert_eq!(grid_y(1232.0), 1232);

        assert_eq!(grid_page_height(1), 100);
        assert_eq!(grid_page_height(3000), 3000);
        assert_eq!(grid_page_height(3001), 3100);
        assert_eq!(grid_page_height(MAX_DOCUMENT_HEIGHT), MAX_DOCUMENT_HEIGHT);

        assert_eq!(grid_offset(0.4321), 0.45);
        assert_eq!(grid_offset(0.024), 0.0);
        assert_eq!(grid_offset(0.025), 0.05);
        assert_eq!(grid_offset(0.15), 0.15);
        assert_eq!(grid_offset(1.0), 1.0);
    }

    #[test]
    fn clicks_inside_the_page_are_kept() {
        assert_eq!(validate_click(&click(10.0, 20.0, "button#buy", (0.5, 0.5)), 1280, 4000), Ok(()));
        assert_eq!(validate_click(&click(0.0, 0.0, "a", (0.0, 0.0)), 1280, 4000), Ok(()));
        assert_eq!(validate_click(&click(1280.0, 4000.0, "a", (1.0, 1.0)), 1280, 4000), Ok(()));
    }

    #[test]
    fn clicks_outside_the_reported_page_are_dropped() {
        assert_eq!(validate_click(&click(1280.5, 20.0, "a", (0.5, 0.5)), 1280, 4000), Err(DropReason::Position));
        assert_eq!(validate_click(&click(10.0, 4001.0, "a", (0.5, 0.5)), 1280, 4000), Err(DropReason::Position));
        assert_eq!(validate_click(&click(-1.0, 20.0, "a", (0.5, 0.5)), 1280, 4000), Err(DropReason::Position));
        assert_eq!(validate_click(&click(f64::NAN, 20.0, "a", (0.5, 0.5)), 1280, 4000), Err(DropReason::Position));
    }

    #[test]
    fn clicks_past_the_viewport_are_kept_on_a_wider_document() {
        let mut b = batch(1280, 4000);
        assert_eq!(b.page_width(), 1280);
        b.document_width = Some(800);
        assert_eq!(b.page_width(), 1280);
        b.document_width = Some(3000);
        assert_eq!(b.page_width(), 3000);
        assert_eq!(validate_click(&click(2900.0, 20.0, "a", (0.5, 0.5)), b.page_width(), 4000), Ok(()));
        assert_eq!(
            validate_click(&click(3000.5, 20.0, "a", (0.5, 0.5)), b.page_width(), 4000),
            Err(DropReason::Position)
        );
    }

    #[test]
    fn offsets_outside_zero_to_one_are_dropped() {
        assert_eq!(validate_click(&click(1.0, 1.0, "a", (1.01, 0.5)), 1280, 4000), Err(DropReason::Offset));
        assert_eq!(validate_click(&click(1.0, 1.0, "a", (0.5, -0.01)), 1280, 4000), Err(DropReason::Offset));
    }

    #[test]
    fn selectors_are_capped_and_cleaned() {
        let max = "a".repeat(MAX_SELECTOR_CHARS);
        assert_eq!(validate_click(&click(1.0, 1.0, &max, (0.5, 0.5)), 1280, 4000), Ok(()));
        let multibyte = "é".repeat(MAX_SELECTOR_CHARS);
        assert_eq!(validate_click(&click(1.0, 1.0, &multibyte, (0.5, 0.5)), 1280, 4000), Ok(()));
        let long = "a".repeat(MAX_SELECTOR_CHARS + 1);
        assert_eq!(validate_click(&click(1.0, 1.0, &long, (0.5, 0.5)), 1280, 4000), Err(DropReason::Selector));
        assert_eq!(validate_click(&click(1.0, 1.0, "", (0.5, 0.5)), 1280, 4000), Err(DropReason::Selector));
        assert_eq!(validate_click(&click(1.0, 1.0, "a\nb", (0.5, 0.5)), 1280, 4000), Err(DropReason::Selector));
    }

    #[test]
    fn selectors_the_collector_never_builds_are_dropped() {
        assert_eq!(validate_click(&click(1.0, 1.0, "div:has(span)", (0.5, 0.5)), 1280, 4000), Err(DropReason::Selector));
        assert_eq!(validate_click(&click(1.0, 1.0, "#buy", (0.5, 0.5)), 1280, 4000), Err(DropReason::Selector));
    }

    #[test]
    fn batch_page_size_must_be_sane() {
        assert!(validate_batch(&batch(1280, 4000)).is_ok());
        assert!(validate_batch(&batch(0, 4000)).is_err());
        assert!(validate_batch(&batch(MAX_VIEWPORT_WIDTH + 1, 4000)).is_err());
        assert!(validate_batch(&batch(1280, 0)).is_err());
        assert!(validate_batch(&batch(1280, MAX_DOCUMENT_HEIGHT + 1)).is_err());
        for (width, ok) in [(3000, true), (MAX_VIEWPORT_WIDTH, true), (0, false), (MAX_VIEWPORT_WIDTH + 1, false)] {
            let mut b = batch(1280, 4000);
            b.document_width = Some(width);
            assert_eq!(validate_batch(&b).is_ok(), ok, "document_width {width}");
        }
    }

    #[test]
    fn batch_url_and_site_must_be_valid() {
        let mut b = batch(1280, 4000);
        b.url = "not a url".to_string();
        assert!(validate_batch(&b).is_err());
        let mut b = batch(1280, 4000);
        b.site_id = "site\u{0}".to_string();
        assert!(validate_batch(&b).is_err());
        let mut b = batch(1280, 4000);
        b.site_id = String::new();
        assert!(validate_batch(&b).is_err());
    }

    #[test]
    fn click_times_are_rounded_down_to_the_hour() {
        let at = |time: &str| DateTime::parse_from_rfc3339(time).unwrap().with_timezone(&Utc);
        let received = at("2026-12-06T14:00:30.250Z");
        assert_eq!(click_hour(received, 0.0), at("2026-12-06T14:00:00Z"));
        assert_eq!(click_hour(received, 31_000.0), at("2026-12-06T13:00:00Z"));
        assert_eq!(click_hour(received, -50.0), at("2026-12-06T14:00:00Z"));
        assert_eq!(click_hour(received, f64::INFINITY), at("2026-12-06T14:00:00Z"));
        assert_eq!(click_hour(received, 1e15), at("2026-12-05T14:00:00Z"));
    }

    #[test]
    fn batch_contract_parses_from_collector_json() {
        let json = r##"{"site_id":"abc","url":"https://example.com/a?q=1#top","viewport_width":1600,"document_height":3100,
            "clicks":[{"page_x":800,"page_y":1232,"selector":"#buy","offset_x":0.25,"offset_y":0.75,"fixed":true}]}"##;
        let b: ClickBatch = serde_json::from_str(json).unwrap();
        assert_eq!(
            (b.screen_resolution.as_str(), b.viewport_width, b.window_width, b.document_width, b.document_height),
            ("", 1600, None, None, 3100)
        );
        let c = &b.clicks[0];
        assert!(c.fixed);
        assert_eq!((c.page_x, c.page_y, c.ms_ago), (800.0, 1232.0, 0.0));

        let wide = json.replace(r#""document_height""#, r#""document_width":3200,"document_height""#);
        let b: ClickBatch = serde_json::from_str(&wide).unwrap();
        assert_eq!(b.document_width, Some(3200));
    }

    #[tokio::test]
    async fn clicks_are_stored_without_a_pageview() {
        let mut h = Harness::new().await;
        assert_eq!(h.send_clicks("81.4.101.10", 2).await, Ok(()));
        let rows = h.stored();
        let selectors: Vec<_> = rows.iter().map(|r| r.selector.as_str()).collect();
        assert_eq!(selectors, ["button#c0", "button#c1"]);
        for row in &rows {
            assert_eq!((row.url.as_str(), row.device.as_str()), ("/pricing", "desktop"));
        }
    }

    #[tokio::test]
    async fn current_script_batches_are_stored_as_sent_with_the_time_to_the_hour() {
        let mut h = Harness::new().await;
        let ip = "81.4.106.10";
        for (width, device) in [(400u16, "mobile"), (800, "tablet"), (1600, "desktop")] {
            let page_x = u32::from(width / 100) * 37;
            let body = json!({
                "site_id": SITE, "url": "https://example.com/pricing", "viewport_width": width, "document_height": 3100,
                "clicks": [{"page_x": page_x, "page_y": 1232, "selector": "button#buy", "offset_x": 0.45, "offset_y": 0.05, "fixed": true}],
            });
            assert_eq!(h.send(ip, UA, CH_UA, &serde_json::to_vec(&body).unwrap()).await, Ok(()));
            let rows = h.stored();
            let r = &rows[0];
            assert_eq!((rows.len(), r.device.as_str(), r.viewport_width, r.document_height), (1, device, width, 3100));
            assert_eq!((r.page_x, r.page_y, r.offset_x, r.offset_y, r.is_fixed), (page_x, 1232, 0.45, 0.05, true));
            assert_eq!(r.timestamp.timestamp() % 3600, 0);
        }

        let mut wide: serde_json::Value = serde_json::from_slice(&batch_body(1)).unwrap();
        wide["document_width"] = json!(3200);
        wide["clicks"][0]["page_x"] = json!(3200);
        assert_eq!(h.send(ip, UA, CH_UA, &serde_json::to_vec(&wide).unwrap()).await, Ok(()));
        assert_eq!(h.stored()[0].page_x, 3200);
    }

    #[tokio::test]
    async fn older_script_batches_are_stored_on_the_grid() {
        let mut h = Harness::new().await;
        let body = json!({
            "site_id": SITE, "url": "https://example.com/pricing", "screen_resolution": "1920x1080",
            "viewport_width": 1265, "window_width": 1280, "document_width": 2530, "document_height": 3001,
            "clicks": [
                {"page_x": 633, "page_y": 1237, "selector": "button#buy", "offset_x": 0.4321, "offset_y": 0.9876, "fixed": true, "ms_ago": 1500},
                {"page_x": 2530, "page_y": 15, "selector": "html", "offset_x": 0.0, "offset_y": 0.0, "ms_ago": 0},
            ],
        });
        assert_eq!(h.send("81.4.107.10", UA, CH_UA, &serde_json::to_vec(&body).unwrap()).await, Ok(()));
        let rows = h.stored();
        let stored: Vec<_> = rows
            .iter()
            .map(|r| (r.viewport_width, r.document_height, r.page_x, r.page_y, r.offset_x, r.offset_y))
            .collect();
        assert_eq!(stored, [(1600, 3100, 800, 1232, 0.45, 1.0), (1600, 3100, 3200, 0, 0.0, 0.0)]);
        assert!(rows.iter().all(|r| r.device == "desktop" && r.timestamp.timestamp() % 3600 == 0));
    }

    #[tokio::test]
    async fn the_device_follows_the_window_width_and_positions_the_layout_width() {
        let mut h = Harness::new().await;
        let ip = "81.4.104.10";
        let body = |window_width: Option<u32>| {
            let mut batch = json!({
                "site_id": SITE, "url": "https://example.com/pricing", "screen_resolution": "1920x1080",
                "viewport_width": 983, "document_height": 3000,
                "clicks": [{"page_x": 492, "page_y": 20, "selector": "button#buy", "offset_x": 0.5, "offset_y": 0.5}],
            });
            if let Some(width) = window_width {
                batch["window_width"] = json!(width);
            }
            serde_json::to_vec(&batch).unwrap()
        };

        assert_eq!(h.send(ip, UA, CH_UA, &body(Some(1000))).await, Ok(()));
        assert_eq!(h.send(ip, UA, CH_UA, &body(None)).await, Ok(()));
        let rows = h.stored();
        let stored: Vec<_> = rows.iter().map(|r| (r.device.as_str(), r.viewport_width, r.page_x)).collect();
        assert_eq!(stored, [("desktop", 1600, 800), ("tablet", 800, 400)]);
    }

    #[tokio::test]
    async fn bot_detection_needs_no_screen_and_still_checks_one_from_older_scripts() {
        let mut h = Harness::new().await;
        let ip = "81.4.108.10";
        let mut headless_size: serde_json::Value = serde_json::from_slice(&batch_body(1)).unwrap();
        headless_size["screen_resolution"] = json!("800x600");
        let headless_size = serde_json::to_vec(&headless_size).unwrap();
        assert_eq!(h.send(ip, UA, "", &headless_size).await, Err(StatusCode::FORBIDDEN));
        assert_eq!(h.send(ip, UA, "", &batch_body(1)).await, Ok(()));
        assert_eq!(h.stored().len(), 1);
    }

    #[tokio::test]
    async fn oversized_malformed_foreign_and_bot_batches_are_refused() {
        let mut h = Harness::new().await;
        let ip = "81.4.102.10";
        assert_eq!(h.send_clicks(ip, MAX_CLICKS_PER_BATCH + 1).await, Err(StatusCode::PAYLOAD_TOO_LARGE));
        assert_eq!(h.send(ip, UA, CH_UA, b"not json").await, Err(StatusCode::BAD_REQUEST));

        let mut foreign: serde_json::Value = serde_json::from_slice(&batch_body(1)).unwrap();
        foreign["url"] = json!("https://elsewhere.com/pricing");
        let foreign = serde_json::to_vec(&foreign).unwrap();
        assert_eq!(h.send(ip, UA, CH_UA, &foreign).await, Err(StatusCode::FORBIDDEN));

        let headless = UA.replace("Chrome/", "HeadlessChrome/");
        assert_eq!(h.send(ip, &headless, CH_UA, &batch_body(1)).await, Err(StatusCode::FORBIDDEN));
        assert!(h.stored().is_empty());
    }

    #[tokio::test]
    async fn a_network_past_its_click_limit_is_refused() {
        let mut h = Harness::new().await;
        let ip = "81.4.103.10";
        for _ in 0..10 {
            assert_eq!(h.send_clicks(ip, 200).await, Ok(()));
        }
        assert_eq!(h.send_clicks(ip, 1).await, Err(StatusCode::TOO_MANY_REQUESTS));
        assert_eq!(h.stored().len(), 2_000);

        let other = "81.4.105.10";
        assert_eq!(h.send_clicks(other, 1).await, Ok(()));
        assert_eq!(h.stored().len(), 1);
    }
}
