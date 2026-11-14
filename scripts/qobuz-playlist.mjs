#!/usr/bin/env node
// Dev utility: browse the Qobuz catalogue and manage playlists on the account behind QOBUZ_USER_TOKEN.
// Gotchas behind each call: docs/QOBUZ_API.md. Run from the repo root.
import "dotenv/config"
import { connect, createMemoryStore, createQobuzClient, createTransport } from "@kud/qobuz"

const USAGE = `Usage: node scripts/qobuz-playlist.mjs <command> [args]

  search <name>                         artist candidates (id, name, album count)
  tracks <artistId> [count=10]          top tracks in popularity order + release date,
                                        then the newest singles
  create <name> [description]           new private playlist, prints its id
  add <playlistId> <trackId...>         append tracks (batched by 25)
  show <playlistId>                     tracks with their playlist_track_id
  remove <playlistId> <playlistTrackId...>   remove by playlist_track_id, not track id`

const token = process.env.QOBUZ_USER_TOKEN
if (!token) fail("QOBUZ_USER_TOKEN is not set (see .env.example)")

const store = createMemoryStore()
await connect({ token, appId: process.env.QOBUZ_APP_ID || undefined, store })
const creds = await store.load()
const transport = createTransport({ appId: creds.appId, token })
const client = await createQobuzClient({ store })

const [command, ...args] = process.argv.slice(2)

switch (command) {
  case "search": {
    const res = await transport.get("catalog/search", { query: required(args[0], "name"), limit: 8 })
    for (const a of res.artists?.items ?? []) console.log(`${a.id}\t${a.name}\t${a.albums_count} albums`)
    break
  }
  case "tracks": {
    const artistId = required(args[0], "artistId")
    const count = Number(args[1] ?? 10)
    const page = await transport.get("artist/page", { artist_id: artistId })
    console.log(`# ${page.name?.display ?? page.name} - top tracks (popularity order)`)
    for (const [i, t] of (page.top_tracks ?? []).slice(0, count).entries()) {
      const d = await transport.get("track/get", { track_id: t.id }).catch(() => undefined)
      if (!d) { console.log(`#${i + 1}\t${t.id}\tunavailable`); continue }
      console.log(`#${i + 1}\t${t.id}\t${d.title}${d.version ? ` (${d.version})` : ""}\t${d.performer?.name}\t${d.album?.title}\t${d.album?.release_date_original}`)
    }
    console.log("# newest singles")
    const releases = await transport.get("artist/getReleasesList", {
      artist_id: artistId, release_type: "epSingle", sort: "release_date", order: "desc", limit: 5, offset: 0,
    })
    for (const r of releases.items ?? []) {
      const album = await transport.get("album/get", { album_id: r.id })
      const ids = (album.tracks?.items ?? []).map((t) => `${t.id}:${t.title}`).join("; ")
      console.log(`${r.dates?.original ?? ""}\t${r.title}\t${ids}`)
    }
    break
  }
  case "create": {
    const pl = await client.playlists.create({ name: required(args[0], "name"), description: args[1], isPublic: false })
    console.log(`${pl.id}\t${client.deepLink.playlist(pl.id)}`)
    break
  }
  case "add": {
    const playlistId = Number(required(args[0], "playlistId"))
    const ids = args.slice(1).map(Number)
    if (ids.length === 0 || ids.some(Number.isNaN)) fail("add needs numeric track ids")
    for (let i = 0; i < ids.length; i += 25) await client.playlists.addTracks(playlistId, ids.slice(i, i + 25))
    console.log(`added ${ids.length} tracks`)
    break
  }
  case "show": {
    const raw = await transport.get("playlist/get", { playlist_id: required(args[0], "playlistId"), extra: "tracks", limit: 500, offset: 0 })
    console.log(`# ${raw.name} (${raw.tracks_count} tracks)`)
    for (const t of raw.tracks?.items ?? []) console.log(`${t.playlist_track_id}\t${t.id}\t${t.performer?.name}\t${t.title}`)
    break
  }
  case "remove": {
    const playlistId = Number(required(args[0], "playlistId"))
    const ids = args.slice(1).map(Number)
    if (ids.length === 0 || ids.some(Number.isNaN)) fail("remove needs numeric playlist_track_ids (see `show`)")
    await client.playlists.removeTracks(playlistId, ids)
    console.log(`removed ${ids.length} tracks`)
    break
  }
  default:
    fail(USAGE)
}

function required(value, name) {
  if (!value) fail(`Missing <${name}>\n\n${USAGE}`)
  return value
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
