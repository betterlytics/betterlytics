# Changelog items

A PR that changes something users will notice adds one item: `items/<id>.json`, the id in lowercase words joined by
hyphens. The public changelog and What's new read these files, so an item goes live with the deploy that ships its
PR. A PR users won't notice gets the `no-changelog` label instead; a CI check asks for one or the other.

```json
{
  "type": "improved",
  "en": { "title": "Short title", "body": "A sentence or two on what changed for the user." },
  "da": { "title": "…", "body": "…" },
  "nb": { "title": "…", "body": "…" },
  "it": { "title": "…", "body": "…" }
}
```

- `type` is `new`, `improved` or `fixed`. New features render larger on the page.
- `title` is at most 80 characters, `body` at most 320.
- A bigger feature may add `details`, up to six paragraphs, and an `image`:
  `{ "src": "/changelog/<id>/<file>", "width": 1600, "height": 900 }`, with the file in `public/changelog/<id>/`
  and an `imageAlt` in every language.
- There is no date field. Each item is dated the day its PR merged, from git history: in development directly, and
  for image builds through `scripts/changelog-dates.mjs`. Don't rename an item after it has merged, or it gets a
  new date.

Keep the copy lean: what changed for the user, without plan mechanics or limits, legal-doc updates, internal details
or fixes nobody would notice, and never self-hosting. Danish, Norwegian and Italian should read like natural speech,
not a translation.

`locales/` holds the release entries from before items, kept as history.
