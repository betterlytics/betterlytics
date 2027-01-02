-- Rewrites the clicks stored so far the way the backend now stores every click (backend/src/heatmap/mod.rs):
-- x in 1% steps of the layout width on the device's width, y in 16 px rows, the page height rounded up
-- to 100 px, offsets in 5% steps and the time rounded down to the hour. timestamp is in the sort and
-- partition keys, which ALTER UPDATE can't change, so the rows are copied into a new table that takes
-- the old one's place, and the old one is dropped with the exact rows.
-- Clicks that arrive during the copy land in the old table and are dropped with it. An older backend
-- still running after the swap writes exact rows, kept until retention removes them, so the backend
-- should go live right after migrations.
SET max_execution_time = 0;
SET send_progress_in_http_headers = 1;
SET http_headers_progress_interval_ms = 30000;
-- Coarse rows repeat; a block identical to an earlier one is still new clicks, not a retried insert
SET insert_deduplicate = 0;

DROP TABLE IF EXISTS analytics.heatmap_clicks_new SYNC;

CREATE TABLE IF NOT EXISTS analytics.heatmap_clicks_new (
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
PRIMARY KEY (site_id, device, url, timestamp)
-- Every column is sorted on, so rows that sort alike are identical: inside a part, row order doesn't
-- keep a page view's clicks together or in the order they were made. A part written by one backend
-- flush still holds only that flush's clicks until it is merged.
ORDER BY (site_id, device, url, timestamp, selector, page_y, page_x, offset_x, offset_y, is_fixed, document_height, viewport_width)
SETTINGS non_replicated_deduplication_window = 100;

INSERT INTO analytics.heatmap_clicks_new (
    site_id, url, device, viewport_width, document_height, page_x, page_y,
    selector, offset_x, offset_y, is_fixed, timestamp
)
SELECT
    site_id,
    url,
    device,
    multiIf(device = 'mobile', 400, device = 'tablet', 800, 1600) AS device_width,
    intDiv(document_height + 99, 100) * 100,
    toUInt32(floor(page_x * 100 / greatest(viewport_width, 1) + 0.5) * intDiv(device_width, 100)),
    intDiv(page_y, 16) * 16,
    selector,
    floor(offset_x * 20 + 0.5) / 20,
    floor(offset_y * 20 + 0.5) / 20,
    is_fixed,
    toStartOfHour(timestamp, 'UTC')
FROM analytics.heatmap_clicks;

EXCHANGE TABLES analytics.heatmap_clicks AND analytics.heatmap_clicks_new;

-- Holds the exact rows since the exchange
DROP TABLE analytics.heatmap_clicks_new SYNC;
