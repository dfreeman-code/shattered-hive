# Evergarden Sound Studio — Phase 1

A DM-only native soundboard opened from the **Sound Studio** button in the DM header. The header remains available on the Session Command Center, Adventure Runner, and Music & Ambience pages; opening or closing the dialog does not navigate or save a scene draft.

## Use

1. Open Sound Studio.
2. Choose audio files you own or are licensed to use, choose Music, Ambience or Effects, record the source/creator/license, and confirm permission. The app does not verify licenses. Keep attribution and source records separately where your license requires them.
3. Press Add to soundboard, then Play. Music and ambience loop by default; effects can overlap. Use the individual loop/stop/remove controls and mixer sliders.
4. Close the panel to keep playing while running the game. Use Stop all native sounds to silence every native sound immediately.
5. Spotify shortcuts are derived read-only from the existing cue records. Paste exact playlist URLs in Music & Ambience using its existing editor. Sound Studio opens links manually in a separate tab/app; it has no Spotify SDK, API, embedded streaming, playback control, automation, synchronization, account access, or Spotify audio mixing.

## Scope and boundaries

- No new dependencies or subscriptions.
- Browser-local Web Audio buffers only. No soundtrack or effects are bundled in Phase 1, and no protected music is downloaded. Import files each session; reload or navigation away from the document clears/stops audio. The browser may suspend audio in the background, especially on iPhone; tap Play to resume.
- Native mixer only controls this device. No HDMI routing changes, remote iPhone-to-DM control, autoplay, scene triggers, persistent library or cross-device sound synchronization in this phase. Spotify volume and Stop remain in Spotify.
- Source/license is required but is a user declaration, not automated rights clearance.
- No campaign data keys, schema, save calls, map changes, player display changes, player data, story, cloud sync, preparation data or migrations.
- Existing manual Spotify cues stay unchanged. New shortcut panel accepts only HTTPS open.spotify.com track, album or playlist URLs (otherwise uses a search from the existing cue text).
- Up to 16 clips, 30 MB compressed per file, 128 MB decoded total and 32 simultaneous voices.

## Test
`node tests/sound-studio.smoke.cjs` against a locally served candidate. The test uses intentionally silent PCM and isolated Chromium browser contexts, blocks every external request and checks actual Web Audio node playback/gain/loop state, permission validation, invalid files, independent volumes, layered playback, stop/remove, responsive desktop/mobile widths, manual Spotify links, reload/silence, and that campaign state and localStorage are unchanged by audio work. Existing PR-triggered regression workflows remain in place.

## Phase 2 — built-in Evergarden library

Built-in audio now appears in the Sound Studio dialog. Filter by category or search by name, then select Play/Stop. Native ambience loops by default; other effects are one-shots that can overlap. Stop all cancels active sounds and pending asynchronous playback. The existing custom file import and Spotify shortcuts remain unchanged.

The library includes 51 original generated nonmusical sound effects and ambience assets (10 environment/weather, 8 insects/creatures, 10 combat, 8 magic, 8 exploration and 7 Christmas Caper). The source material was generated with OpenAI Sound; each asset was cut from generated effect reels or individual recordings, level-adjusted, and exported as MP3. Two silent source segments were replaced by individually generated recordings. No downloaded music, external streaming, Spotify mixing, or third-party recorded assets are included. See the catalog's source fields. The private generation continuations are not included in the repository. The 10 ambience loops are short (approximately 6–8 seconds); actual perceived loop and sound character should be reviewed in-game.

The app fetches only the catalog when opened, then decodes individual sounds on demand. No autoplay, no persisted campaign data, no changes to character records, cloud synchronization, maps, or narrative prep. Decoded audio stays in device memory until reload, subject to the existing memory cap. Missing assets fail visibly without preventing manual imports or Spotify link use. Playback is not synchronized to scenes in this phase. The sound library works on the DM computer without iPhone remote control.

Quality checks: all 51 exports decode, are non-silent, have finite samples, and have unique manifest paths. Browser tests cover full catalog, category/search, real MP3 playback, loop/overlap, late-load cancellation, missing files and existing Phase 1 workflows. Subjective audio audition and physical speaker output still require manual testing.

### Starfall Gathering Bell
The gathering script says a bell sounds from the great tree as all six heroes see one another. In Sound Studio, choose Christmas Caper or search for **Starfall Gathering Bell**. Trigger the single seven-second toll manually at that narration beat; it does not loop by default. This is distinct from Distant sleigh bells and does not alter or automatically advance any scene. The later mysterious bell below the roots remains a separate narrative cue.

## Phase 3 — device-local custom library

Custom imports now save the authorized source file, name, channel, duration, license note, loop and favorite in a separate IndexedDB database (`shattered-hive-sound-studio-v1`). Save/remove feedback is based on transaction completion; when a new import cannot be written, it remains visibly session-only and the source should be kept. Failed edits or deletions retain the prior saved record. The library loads only on opening Sound Studio, decodes restored audio only when requested, and never plays automatically.

Use **Edit name / channel** on a custom clip, the Favorite buttons, and the respective Favorites only filters. Favorites appear first. Mixer levels and built-in favorites/loop preferences are recorded using individually scoped localStorage keys beginning `shattered-hive-audio-v1:`. These preferences and the audio database are separate from the campaign schema, JSON export and cloud sync; they do not travel between devices or browser profiles. Keep original source files, since clearing site data or browser eviction can remove the custom library. No storage permission prompt, automatic uploads, or Spotify connection. Previous session-only files must be imported again. Use one DM tab for editing the library; other open tabs do not live-refresh changes.

Limits remain 16 custom clips, 30 MB each, 128 MB raw custom total and 128 MB decoded total, plus 32 simultaneous voices. Browser QA covers persistence, metadata, favorites, mixer, deletion, blocked storage, write failures, no auto playback, built-ins and unchanged campaign state. Physical playback remains a manual check.

## Phase 4 — scene-integrated sound controls

Adventure Runner and Session Command Center expose a compact manual scene soundboard for the selected six character introductions, The Six Heroes Gather, and all ten Christmas Caper scenes. Suggestions refer to the existing generated nonmusical assets by stable filename; the Gathering Bell appears at the gathering narration beat. A collapsed optional combat/spell group provides manual combat effects. These choices do not rewrite scripts, record events, or synchronize audio. Unknown/re-named heroes get generic introduction suggestions until a specific match is available.

The scene board shares the original native mixer, voice counts, preferences and stop-all with Sound Studio. The catalog loads on first viewing scene controls, but audio files load only after a Play click. Playing sounds continue across navigation; pending scene-originated playback is cancelled if its scene UI is replaced before loading completes. No automatic sound starts or scene-transition playback. Stop all stops native audio only. Spotify remains an external manual shortcut and is never controlled or synchronized here. Audio files and preferences remain device-local, and all actual story choices and preparation records stay unchanged. Existing user loop settings are respected, including the bell (one-shot by default).

Run `node tests/scene-sounds.smoke.cjs` against an isolated candidate; desktop/mobile checks exercise 17 selections, gathering, overlap, shared controls, no autoplay, storage isolation, late cancellation, missing catalog and missing asset. Physical speaker listening and subjective cue fit remain a DM review task.
