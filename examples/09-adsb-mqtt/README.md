# 09 – ADS-B via MQTT

Shows aircraft heard by a local ADS-B **Receiver** (an ESP32 running the BalloonWare sensorpod firmware, env `waveshare-esp32-s31-zero-adsb`). Unlike [08](../08-adsb), no web API is used: the plugin subscribes to the Receiver's MQTT **Broker** and decodes the **Raw Frames** itself.

Terms in bold are defined in [CONTEXT.md](./CONTEXT.md).

**Windy mobile app only.** Caveat: the app's WebView runs at `https://app-webview.windy.com` and refuses `ws://` to anything but `localhost` (mixed content); the Receiver's Broker is plain `ws://`. Tested working via `ws://localhost:8080/mqtt` with `adb reverse` to a relay; a direct connection needs `wss://`.

## Run

```sh
npm run example09
```

Then load `https://<your-host>:9999/example09/plugin.js` in the Windy mobile app's developer mode.

## Behaviour

- **Broker**: URL field, default `ws://esp32s31-d0b866.local:8080/mqtt`, remembered. Connects when the plugin opens, disconnects when it closes; the button toggles manually. On connection loss it retries every 3 s for as long as the plugin is open.
- **Raw Frames**: subscribes to topic `ihex` (`*<hex>;` per Mode-S message). On subscribe the Receiver **Replays** recent frames per aircraft, so the map fills within moments.
- **Decoding**: `modes.ts`, `cpr.ts`, `aircraft-store.ts` and `protocol.ts` are vendored unchanged from the adsb-dongle webapp (revision in each file's header): CRC check, DF17/18 extended squitter, CPR even/odd airborne position.
- **Markers**: all aircraft with a position, not only those in view. Icon rotated to track, coloured by barometric altitude as in 08. Updated once per second. **Stale** positions (> 15 s) are dimmed; aircraft not heard for 60 s **Expire**.
- **Popup**: callsign, ICAO address, altitude (ft and m), ground speed, track, vertical rate, squawk, position age. No registration or type: ADS-B doesn't carry them.
- **Status line**: connection state · frames/s · aircraft count.
