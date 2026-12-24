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
