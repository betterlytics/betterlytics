//! Ids live in this process only: with several backends, a retry must reach the same one (route
//! `/event` by client IP) or the ids must move to a shared store.

use moka::policy::EvictionPolicy;
use moka::sync::Cache;
use once_cell::sync::Lazy;
use std::time::Duration;

/// The tracker gives up on a retry two minutes after the original send
const REMEMBER_FOR: Duration = Duration::from_secs(5 * 60);
const MAX_REMEMBERED: u64 = 500_000;
const MAX_EVENT_ID_LEN: usize = 64;

type SeenIds = Cache<(String, String), ()>;

static SEEN: Lazy<SeenIds> = Lazy::new(|| seen_ids(REMEMBER_FOR));

// LRU because moka's default policy can refuse new keys once full, and retries only need recent ids
fn seen_ids(ttl: Duration) -> SeenIds {
    Cache::builder()
        .time_to_live(ttl)
        .max_capacity(MAX_REMEMBERED)
        .eviction_policy(EvictionPolicy::lru())
        .build()
}

/// True when the site already accepted an event with this id, so this one is a retried copy;
/// otherwise remembers the id. Events without an id, from older trackers, are never duplicates.
pub fn is_duplicate(site_id: &str, event_id: Option<&str>) -> bool {
    check(&SEEN, site_id, event_id)
}

fn check(seen: &SeenIds, site_id: &str, event_id: Option<&str>) -> bool {
    match event_id {
        // or_insert_with, not or_insert: only it lets a single one of racing calls see a fresh entry
        Some(id) if !id.is_empty() && id.len() <= MAX_EVENT_ID_LEN => !seen
            .entry((site_id.to_owned(), id.to_owned()))
            .or_insert_with(|| ())
            .is_fresh(),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Barrier};

    #[test]
    fn a_retry_of_an_accepted_event_is_dropped() {
        let seen = seen_ids(REMEMBER_FOR);
        assert!(!check(&seen, "site", Some("3627712345-118273")));
        assert!(check(&seen, "site", Some("3627712345-118273")));
        assert!(check(&seen, "site", Some("3627712345-118273")));
    }

    #[test]
    fn distinct_events_are_all_kept() {
        let seen = seen_ids(REMEMBER_FOR);
        assert!(!check(&seen, "site", Some("1-1")));
        assert!(!check(&seen, "site", Some("1-2")));
        assert!(!check(&seen, "site", Some("2-1")));
    }

    #[test]
    fn ids_are_scoped_to_their_site() {
        let seen = seen_ids(REMEMBER_FOR);
        assert!(!check(&seen, "site-a", Some("1-1")));
        assert!(!check(&seen, "site-b", Some("1-1")));
    }

    #[test]
    fn events_without_a_usable_id_are_never_duplicates() {
        let seen = seen_ids(REMEMBER_FOR);
        let too_long = "1".repeat(MAX_EVENT_ID_LEN + 1);
        for id in [None, Some(""), Some(too_long.as_str())] {
            assert!(!check(&seen, "site", id));
            assert!(!check(&seen, "site", id));
        }
    }

    #[test]
    fn a_retry_racing_its_original_is_dropped() {
        let seen = Arc::new(seen_ids(REMEMBER_FOR));
        let barrier = Arc::new(Barrier::new(8));
        let threads: Vec<_> = (0..8)
            .map(|_| {
                let (seen, barrier) = (Arc::clone(&seen), Arc::clone(&barrier));
                std::thread::spawn(move || {
                    barrier.wait();
                    check(&seen, "site", Some("1-1"))
                })
            })
            .collect();
        let accepted = threads
            .into_iter()
            .map(|t| t.join().unwrap())
            .filter(|duplicate| !duplicate)
            .count();
        assert_eq!(accepted, 1);
    }

    #[test]
    fn ids_are_forgotten_after_the_window() {
        let seen = seen_ids(Duration::from_millis(50));
        assert!(!check(&seen, "site", Some("1-1")));
        std::thread::sleep(Duration::from_millis(200));
        assert!(!check(&seen, "site", Some("1-1")));
    }
}
