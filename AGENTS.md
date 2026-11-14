# qobuz-discord

- Qobuz API facts, the `.env` token and `@kud/qobuz` limits: `docs/QOBUZ_API.md`. Catalogue lookups and playlist edits: `scripts/qobuz-playlist.mjs`.
- When `WebFetch` returns 403, 404 or a login wall on an official site (festival lineup, release page), open it in the built-in browser (`preview_start` with a `url`, then `get_page_text`) before falling back to press coverage. Name the source of every list you build.
