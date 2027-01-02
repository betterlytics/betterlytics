//! Only the selector shapes static/heatmap.js builds (selectorFor) are stored: the dashboard runs
//! querySelectorAll on every distinct stored selector, where a forged `:has()` selector can take
//! hundreds of milliseconds.

use once_cell::sync::Lazy;
use regex::Regex;

static COLLECTOR_SHAPE: Lazy<Regex> = Lazy::new(|| {
    // What CSS.escape outputs: letters, digits, '-', '_', non-ASCII, a code point escape (hex
    // digits and a space) or one escaped character
    let ident = r"(?:[A-Za-z0-9_-]|[^\x00-\x7F]|\\[0-9A-Fa-f]{1,6} |\\[^0-9A-Fa-f])+";
    let generated_id = format!(r#"(?:\[id\^="{ident}"\])?\[id\$="{ident}"\]"#);
    let classes = format!(r"(?:\.{ident}){{0,2}}(?::nth-of-type\([0-9]{{1,4}}\))?");
    let part = format!("{ident}(?:#{ident}|{generated_id}|{classes})");
    Regex::new(&format!("^{part}(?: > {part})*$")).unwrap()
});

pub(super) fn has_collector_shape(selector: &str) -> bool {
    COLLECTOR_SHAPE.is_match(selector)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Distinct selectors the collector stored from real pages on a local stack
    const STORED: [&str; 16] = [
        "header > h1",
        "button#signup-cta",
        "input#capture-address",
        "html.dark",
        "body > main",
        r"div.relative.before\:bleed-rule > section.relative.z-1 > div.voltCard-module__DdSZ_W__card.relative > div.relative.z-2 > div.mt-1\.5.flex > a.inline-flex.items-center",
        "header.sticky.top-0 > nav.relative.col-start-2 > a.transition-opacity.duration-180:nth-of-type(2)",
        r"a.inline-flex.size-8 > svg.size-\[17px\] > path",
        r"div.appWindow-module__7xUc0G__window.-mt-\(--hero-overlap\) > a.absolute.top-\[9px\]",
        r"div.bg-background.data-\[state\=open\]\:animate-in > div.flex.flex-col-reverse > button.inline-flex.items-center:nth-of-type(2)",
        r"ul.flex.w-full > li.group\/menu-item.relative:nth-of-type(2) > button.peer\/menu-button.flex",
        r"div.data-\[state\=open\]\:animate-in.data-\[state\=closed\]\:animate-out:nth-of-type(3)",
        r"div.bg-popover.text-popover-foreground > div.focus\:bg-accent.focus\:text-accent-foreground:nth-of-type(4) > div.min-w-0.flex-1 > p.truncate:nth-of-type(1)",
        "div > div.relative.flex:nth-of-type(3) > span.min-w-0.flex-1",
        r#"button[id^="radix-"][id$="-trigger-tablet"] > span.hidden.\@5xl\:inline"#,
        r"div.bg-muted\/60.border-border\/60 > div.ml-auto.flex > button.inline-flex.items-center",
    ];

    #[test]
    fn every_shape_the_collector_builds_is_accepted() {
        for selector in [
            "a",
            "body.dark",
            "header > nav > a",
            "div.card > a.link",
            "div.card.wide > a",
            "li:nth-of-type(3)",
            "ul.menu > li.item.active:nth-of-type(12) > a",
            "button#signup",
            r"div#\31 23",
            // A code point escape ends in a space, so the combinator follows two spaces
            r"div#\31  > span",
            r"div.-\31 x.\- > span",
            r"div.md\:flex.w-1\/2",
            r#"input#a\ b\"c\\d"#,
            "div.überschrift > span.名前",
            r#"button[id^="radix-"][id$="-trigger-pages"]"#,
            r#"div[id$="-content-pages"] > p"#,
        ] {
            assert!(has_collector_shape(selector), "{selector}");
        }
    }

    #[test]
    fn selectors_stored_from_real_pages_are_accepted() {
        for selector in STORED {
            assert!(has_collector_shape(selector), "{selector}");
        }
    }

    #[test]
    fn other_selectors_are_refused() {
        for selector in [
            "div:has(span)",
            "body:has(div div div)",
            ":is(div, a)",
            "div:not(.a)",
            "a::before",
            "li:nth-child(2)",
            "li:nth-of-type(2n+1)",
            "li:nth-of-type(12345)",
            "*",
            "div > *",
            "div span",
            "h1 + p",
            "h1 ~ p",
            "div, a",
            "div>a",
            "div  > a",
            "div > a ",
            r#"a[href^="https"]"#,
            r#"div[id="x"]"#,
            r#"div[id*="x"]"#,
            r#"div[id^="x"]"#,
            r#"div[id$="x]"#,
            r#"div[id$="x\"]"#,
            "div.a.b.c",
            "button#buy.primary",
            "#buy",
            r"div\",
            "",
        ] {
            assert!(!has_collector_shape(selector), "{selector}");
        }
    }
}
