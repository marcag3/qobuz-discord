# Qobuz API gotchas

Facts learned by calling the API that no config or type file confesses. Tooling: `node scripts/qobuz-playlist.mjs` (run it without arguments for usage).

## Auth and client

- Connection lives in `src/qobuz/auth.ts` and `src/qobuz/connect.ts`; the token is `QOBUZ_USER_TOKEN` in `.env`.
- `@kud/qobuz` `client.*` maps only some fields (it drops `most_popular`, for one). Reach for `transport.get("<endpoint>", params)` when a field is missing.
- `client.playlists` covers `create`, `addTracks`, `removeTracks`, `get`, `listForUser`, `update`, `remove`.

## Artist catalogue

- `artist/page` returns `top_tracks` in popularity order, with no release date. Call `track/get` per track for `album.release_date_original`.
- `artist/getReleasesList` accepts `release_type` of `all`, `album`, `live`, `compilation`, `epSingle`, `other`, `download`, `awardedRelease`, `next`. Newest singles are `epSingle` sorted by `release_date` descending. The response lists releases; call `album/get` for their track ids.
- `artist/page` can return `name` as `{ display }`, not a string.
- `top_tracks` can contain remixes, compilation entries and tracks credited to other artists, and `track/get` can 404 on one of them. Check `performer.name` and the album date before picking.

## Searching by name

- `catalog/search` returns homonyms: "Prïa" gives Prince, "Mowie" gives the Wicked cast, "tINI" gives Martina Stoessel (the DJ is "Tini Gessler"). Compare `albums_count` and the track list before trusting the first hit.
- Obscure artists may have no Qobuz page at all. Report them as missing instead of picking a lookalike.

## Playlists

- Removing tracks needs `playlist_track_id`, from `playlist/get` with `extra: "tracks"`. Track ids do not work.
- Add tracks in batches of 25 or fewer.
- Create playlists private (`isPublic: false`) unless asked otherwise.
