//! References from `betterlytics.visitRef()`. A site passes one to its payment provider at checkout,
//! and the payment import looks up the visit behind it once the payment is read back.

use serde::Deserialize;

const PREFIX: &str = "bl_";
const MIN_RANDOM_LENGTH: usize = 16;
const MAX_LENGTH: usize = 64;

#[derive(Deserialize)]
struct Payload {
    #[serde(rename = "ref")]
    visit_ref: String,
}

/// The reference in a `visit_ref` event's properties, or None when it isn't one the tracker makes.
/// The characters are the ones payment links accept, so the same value fits everywhere.
pub fn parse_visit_ref(properties: &str) -> Option<String> {
    let Payload { visit_ref } = serde_json::from_str(properties).ok()?;
    let random = visit_ref.strip_prefix(PREFIX)?;

    let is_valid = visit_ref.len() <= MAX_LENGTH
        && random.len() >= MIN_RANDOM_LENGTH
        && random.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_');

    is_valid.then_some(visit_ref)
}

#[cfg(test)]
mod tests {
    use super::*;

    const REF: &str = "bl_0b9f6c1e-4a51-4c0e-9d53-6f1f0a9e2b77";

    #[test]
    fn accepts_what_the_tracker_makes() {
        assert_eq!(parse_visit_ref(&format!(r#"{{"ref":"{REF}"}}"#)).as_deref(), Some(REF));
        assert!(parse_visit_ref(r#"{"ref":"bl_0b9f6c1e4a514c0e9d536f1f0a9e2b77"}"#).is_some());
    }

    #[test]
    fn keeps_only_the_reference() {
        let properties = format!(r#"{{"ref":"{REF}","email":"ann@example.com"}}"#);
        assert_eq!(parse_visit_ref(&properties).as_deref(), Some(REF));
    }

    #[test]
    fn refuses_anything_else() {
        let too_long = format!(r#"{{"ref":"bl_{}"}}"#, "a".repeat(MAX_LENGTH));
        for properties in [
            "",
            "{}",
            "[]",
            r#"{"ref":null}"#,
            r#"{"ref":42}"#,
            r#"{"ref":"bl_"}"#,
            r#"{"ref":"bl_short"}"#,
            r#"{"ref":"user-1234567890123456"}"#,
            r#"{"ref":"bl_ann@example.com-000000"}"#,
            too_long.as_str(),
        ] {
            assert_eq!(parse_visit_ref(properties), None, "expected '{properties}' to be refused");
        }
    }
}
