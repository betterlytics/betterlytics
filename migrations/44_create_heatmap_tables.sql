-- One row per heatmap click, not tied to a visitor or session. No TTL: like
-- events, clicks are deleted by the per-dashboard retention purge.
CREATE TABLE IF NOT EXISTS analytics.heatmap_clicks (
    site_id LowCardinality(String),
    url String,
    device LowCardinality(String),
    viewport_width UInt16,
    document_height UInt32,
    page_x UInt32,
    page_y UInt32,
    selector String,
    offset_x Float32,
    offset_y Float32,
    is_fixed Bool,
    timestamp DateTime
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (site_id, device, url, timestamp)
SETTINGS non_replicated_deduplication_window = 100;

-- One row per heatmap capture snapshot when REPLAY_STORAGE=clickhouse; metadata lives in
-- Postgres. Expires with the replays rather than by data retention: the post-migration script
-- rewrites the TTL from REPLAY_RETENTION_DAYS like the replay tables.
CREATE TABLE IF NOT EXISTS analytics.heatmap_captures (
    site_id LowCardinality(String),
    capture_id String,
    size_bytes UInt64,
    data String CODEC(ZSTD(3)),
    date Date DEFAULT today()
) ENGINE = MergeTree
PARTITION BY toYYYYMM(date)
ORDER BY (site_id, capture_id)
TTL date + INTERVAL 2 MONTH DELETE;
