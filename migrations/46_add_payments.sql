-- Revenue: payments imported from Stripe, Polar and other providers, each credited to the visit that paid.

-- visit_ref is a reference made by betterlytics.visitRef(), kept in custom_event_json as {"ref":"bl_..."}.
-- usage_daily_mv only counts the event types it lists, so it never counts towards a plan.
ALTER TABLE analytics.events
    MODIFY COLUMN event_type Enum8(
        'pageview' = 1,
        'custom' = 2,
        'outbound_link' = 3,
        'cwv' = 4,
        'scroll_depth' = 5,
        'client_error' = 6,
        'engagement' = 7,
        'visit_ref' = 8
    );

-- One row per payment, refund or dispute. Importing one again replaces its row, so always read with FINAL.
-- Not kept in analytics.events: a payment made weeks after its visit would stretch that visit by weeks.
CREATE TABLE IF NOT EXISTS analytics.payments (
    site_id LowCardinality(String),
    connection_id String,                        -- PaymentConnection in Postgres. Without one, rows are deleted
    provider LowCardinality(String),             -- text, so a new provider needs no migration
    entry_id String,                             -- the provider's id for the payment, refund or dispute
    kind Enum8('payment' = 1, 'refund' = 2, 'dispute' = 3),
    occurred_at DateTime,
    amount Decimal(18, 4),                       -- what was charged, tax included. Refunds are negative
    currency LowCardinality(String),
    billing Enum8('one_time' = 1, 'subscription_start' = 2, 'renewal' = 3, 'plan_change' = 4),
    is_first Bool,                               -- the customer's first payment, or money returned on it
    payment_id String,                           -- on refunds and disputes: the payment they return
    customer_id String,
    subscription_id String,
    product_ids Array(String),                   -- filtered when reading, so a new choice also covers the past
    product_names Array(String),                 -- as far as the provider tells, empty strings otherwise
    visit_ref String,                            -- kept to look up again when its event arrives late
    matched_by Enum8('none' = 0, 'paying_visit' = 1, 'earlier_visit' = 2, 'subscription' = 3, 'customer' = 4, 'original_payment' = 5),
    unmatched_reason LowCardinality(String),     -- empty when it was matched
    session_id UInt64,                           -- the visit that gets the credit, 0 when there is none
    session_created_at DateTime,
    -- Copied from that visit, so reports need no join and outlive the visit's own data
    entry_page String,
    referrer_source LowCardinality(String),
    referrer_source_canonical LowCardinality(String),
    referrer_source_name String,
    referrer_url String,
    utm_source String,
    utm_medium String,
    utm_campaign String,
    utm_term String,
    utm_content String,
    device_type LowCardinality(String),
    browser LowCardinality(String),
    os LowCardinality(String),
    country_code LowCardinality(String),
    subdivision_code LowCardinality(String),
    city LowCardinality(String),
    version UInt64,
    -- The same classification as on analytics.sessions
    referrer_source_effective String ALIAS
        coalesce(
            nullIf(dictGetOrDefault('analytics.referrer_source_categories_dict', 'medium', referrer_source_canonical, ''), ''),
            nullIf(dictGetOrDefault('analytics.referrer_source_categories_dict', 'medium', domainWithoutWWW(concat('http://', referrer_url)), ''), ''),
            nullIf(dictGetOrDefault('analytics.referrer_source_categories_dict', 'medium', referrer_source_name, ''), ''),
            referrer_source
        )
) ENGINE = ReplacingMergeTree(version)
ORDER BY (site_id, connection_id, entry_id);

-- The checkout behind each subscription and customer, which is how a renewal finds its visit. Filled when the
-- checkout completes: a free trial's first payment comes weeks later, with no earlier payment to copy from.
CREATE TABLE IF NOT EXISTS analytics.payment_sources (
    site_id LowCardinality(String),
    connection_id String,
    id_type Enum8('subscription' = 1, 'customer' = 2),
    provider_id String,                          -- the provider's id for the subscription or customer
    used_at DateTime,                            -- its latest payment, or the checkout. Retention counts from here
    first_payment_id String,                     -- customers only: empty until they pay, 'before_import' if it wasn't seen
    visit_ref String,                            -- of the checkout, kept for the same reason as on payments
    unmatched_reason LowCardinality(String),     -- why the checkout matched no visit, empty when it did
    session_id UInt64,
    session_created_at DateTime,
    entry_page String,
    referrer_source LowCardinality(String),
    referrer_source_canonical LowCardinality(String),
    referrer_source_name String,
    referrer_url String,
    utm_source String,
    utm_medium String,
    utm_campaign String,
    utm_term String,
    utm_content String,
    device_type LowCardinality(String),
    browser LowCardinality(String),
    os LowCardinality(String),
    country_code LowCardinality(String),
    subdivision_code LowCardinality(String),
    city LowCardinality(String),
    version UInt64                               -- time of the checkout, so reading an old one again changes nothing
) ENGINE = ReplacingMergeTree(version)
ORDER BY (site_id, connection_id, id_type, provider_id);

-- European Central Bank reference rates, one row per currency and working day. Payments are converted when they
-- are read, at the last rate before their day: that rate never changes, so past totals never move either.
CREATE TABLE IF NOT EXISTS analytics.exchange_rates (
    date Date,
    currency LowCardinality(String),
    per_euro Float64
) ENGINE = ReplacingMergeTree
ORDER BY (currency, date);
