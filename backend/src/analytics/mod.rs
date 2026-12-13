use serde::{Deserialize, Serialize};
use nanoid::nanoid;

mod fingerprint;
mod device;
pub use fingerprint::*;
pub use device::*;

/// Raw tracking data received from the client
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct RawTrackingEvent {
    /// Site identifier
    pub site_id: String,
    /// Name of event
    pub event_name: String,
    /// Is event custom
    pub is_custom_event: bool,
    /// String encoded custom JSON properties
    pub properties: String,
    /// Page URL
    pub url: String,
    /// Referrer URL
    pub referrer: Option<String>,
    /// User agent
    pub user_agent: String,
    /// Screen resolution
    pub screen_resolution: String,
    /// Client timestamp, honored only in development (seeding tools backdate events)
    #[serde(default)]
    pub timestamp: Option<u64>,
    /// Outbound link URL (only for outbound_link events)
    pub outbound_link_url: Option<String>,
    /// Core Web Vitals metrics (only for cwv events)
    pub cwv_cls: Option<f32>,
    pub cwv_lcp: Option<f32>,
    pub cwv_inp: Option<f32>,
    pub cwv_fcp: Option<f32>,
    pub cwv_ttfb: Option<f32>,
    /// Scroll depth metrics (only for scroll depth events)
    pub scroll_depth_percentage: Option<f32>,
    pub scroll_depth_pixels: Option<f32>,
    /// JS error exception payload
    pub error_exceptions: Option<String>,
    /// Global properties - user-defined metadata attached to all events
    #[serde(default)]
    pub global_properties: Option<serde_json::Value>,
    /// Client-side automation signal (navigator.webdriver and similar)
    #[serde(default)]
    pub automation: bool,
    /// Duration for engagement events
    pub page_duration_seconds: Option<u32>,
    /// Random per-event id; the tracker's retry of a failed send repeats it. Older trackers send none
    #[serde(default)]
    pub event_id: Option<String>,
}

/// The main analytics event type that includes server-side data
#[derive(Debug, Clone)]
pub struct AnalyticsEvent {
    /// Raw tracking data from the client
    pub raw: RawTrackingEvent,
    /// Client IP address
    pub ip_address: String,
    /// User-Agent HTTP header of the tracking request (as opposed to the
    /// client-supplied `raw.user_agent` from navigator.userAgent)
    pub header_user_agent: String,
    /// sec-ch-ua header ("" when the client sent none)
    pub sec_ch_ua: String,
    /// Request carried a browser speculative-loading header
    pub prefetch: bool,
}

impl AnalyticsEvent {
    pub fn new(
        raw: RawTrackingEvent,
        ip_address: String,
        header_user_agent: String,
        sec_ch_ua: String,
        prefetch: bool,
    ) -> Self {
        Self {
            raw,
            ip_address,
            header_user_agent,
            sec_ch_ua,
            prefetch,
        }
    }
}

/// Generate a unique site ID
pub fn generate_site_id() -> String {
    nanoid!(12)
} 