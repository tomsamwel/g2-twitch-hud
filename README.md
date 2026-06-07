# Twitch Chat HUD for Even Realities G2

Hands-free Twitch chat in your field of view, built for outdoor IRL streaming
(twitch.tv/evebonnet, rebranding to EveBear.Elsewhere). It replaces glancing at a chat phone
strapped to your chest while you are on a trail.

```
Twitch IRC (anonymous, read-only WebSocket)
        |
        v
This plugin (web app in the Even Realities app WebView)
        |  filter: ALL / PRIORITY / ALERTS
        v
Even G2 glasses display (576x288, BLE, firmware text rendering)
```

## Architecture: one render path, three targets

The same render pipeline drives all three, which is what makes it easy to develop and demo
without hardware:

1. **Browser mock** (`index.html`) for development and demo capture.
2. **Official Even Hub simulator** (`npm run sim`).
3. **Real glasses** via the Even Hub SDK bridge.

`src/twitch.js` is the anonymous IRC client, `src/render.js` builds the 576x288 text screen,
`src/main.js` wires the SDK bridge, gestures, and lifecycle.

## Quick start

```bash
npm install
npm run dev
# open http://localhost:5173/?channel=evebonnet
```

URL params: `?channel=<twitch channel>`, `?mentions=bear,eve` (comma-separated names that
trigger the @ mention flag), `?mode=ALL|PRIORITY|ALERTS` (start mode), `?demo=1` (scripted
chat replay used for the pitch clip in `demo/`, since live big-channel chat can contain
anything and is unusable for sponsor material).

## Filter modes

| Mode | Shows |
|------|-------|
| ALL | everything |
| PRIORITY | mods, broadcaster, VIPs, mentions, subs and raids |
| ALERTS | mentions and subs/raids only (heads-down mode for trails) |

Raw chat at around 200 concurrent viewers is unreadable on a glanceable HUD, so the filtered
modes are the actual product, not the firehose.

## Glasses gestures and lifecycle

- **Single tap** on the root page cycles the filter mode.
- **Double tap** exits via the system dialog (`shutDownPageContainer(1)`), per Even Hub QA.
- Pushing pauses when the app is backgrounded (`FOREGROUND_EXIT_EVENT`) and resumes on
  `FOREGROUND_ENTER_EVENT`. The WebSocket and timer tear down on `ABNORMAL_EXIT_EVENT` and
  `SYSTEM_EXIT_EVENT`.
- The channel is read from a URL param, else from on-device storage (`getLocalStorage`), else
  a sensible default, so a launch from the glasses menu never shows a blank screen. The chosen
  channel is persisted with `setLocalStorage`.

## Design constraints (from the Even Hub docs)

- 576x288 px per eye, 4-bit green greyscale, single firmware font, no font-size control
- Around 400 to 500 chars fill the screen; `textContainerUpgrade` is flicker-free, max 2,000 chars
- Updates throttled to about 1 per second to respect BLE bandwidth
- Networking: WebSockets work in the WebView; `wss://irc-ws.chat.twitch.tv` is whitelisted in
  `app.json`. Anonymous IRC needs no OAuth and raises no CORS issue (read-only, no token).

## Submission readiness

- Manifest is on the current `202601` schema and **packs cleanly** with the official CLI:
  `evenhub pack app.json dist -o twitchhud.ehpk`.
- Content is clean against the QA content rules. Networking and permissions are minimal.
- Lifecycle handlers, root double-tap exit, and first-run channel persistence are implemented.
- The only QA items that cannot be closed without a physical G2 are the locked-phone operation
  pass and the on-glasses gesture and exit verification. That is exactly the sponsorship ask.

## Known open items

- Host phone: the Even App requires Android 9.0+. The Galaxy S8 (chat phone) is exactly at
  Android 9, so it installs on paper but is a heavy app on old hardware. Field-test, or use the
  iPhone or another phone as host.
- Gesture and lifecycle handling is written to spec and verified against the SDK types, but
  untested on real hardware (no unit yet).
- EventSub (channel point redeems, follows) would need an OAuth token and the Helix API. IRC
  covers chat, subs, and raids with no auth, so it ships first.

## Docs and SDK

- https://hub.evenrealities.com/docs/getting-started/first-app
- https://hub.evenrealities.com/docs/guides/display
- https://hub.evenrealities.com/docs/guides/networking
- https://hub.evenrealities.com/docs/reference/app-submission
- SDK: `@evenrealities/even_hub_sdk` 0.0.10

## License

MIT. See `LICENSE`.
