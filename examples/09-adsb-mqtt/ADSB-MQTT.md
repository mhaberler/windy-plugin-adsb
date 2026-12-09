# ADS-B via MQTT in the Windy mobile app: findings

Status as of 2026-12-09. Device: Android phone (SM-S928B), Windy app 51.2.1. Receiver: sensorpod `waveshare-esp32-s31-zero-adsb` at `esp32s31-d0b866.local` (10.100.100.21).

## What works

- The plugin decodes Raw Frames from topic `ihex` using the vendored adsb-dongle decoder.
  - Run against the live Broker for 8 s: 89 frames, 0 CRC failures, 15 aircraft, 5 with positions.
- Inside the Windy app it works end to end over `ws://localhost:8080/mqtt`. The test path was:
  - phone `localhost:8080`
  - → `adb reverse`
  - → a TCP relay on the Mac
  - → ESP32 port 8080.
- Results from that test:
  - Connected, 4–12 frames/s, 8 aircraft near Graz and Zagreb.
  - Icons rotated to track and coloured by altitude.
  - The popup showed callsign, altitude, ground speed, track, vertical rate, squawk and age (e.g. UAE13U, 37000 ft, 534 kt, squawk 6427).
- To load a dev plugin in the app:
  - Open the deep link `https://www.windy.com/developer-mode`.
  - Enter `http://localhost:9999/example09/plugin.js` and serve it over `adb reverse tcp:9999`.
  - "Reload plugin" corrupts the URL (it becomes `https://http://…`).
  - The app keeps the old module in memory. Force-stop the app before reinstalling.

## What does not work

The Windy WebView page is `https://app-webview.windy.com`. Only encrypted connections, or connections to `localhost`, get through.

| Path | Result |
|---|---|
| `ws://esp32s31-d0b866.local:8080/mqtt` | `SecurityError: An insecure WebSocket connection may not be initiated from a page loaded over HTTPS`. mqtt.js swallows it and stays on "connecting", so the plugin now checks the URL itself and shows the error. |
| MQTT over TCP, port 1883 | Impossible. A WebView has no raw TCP socket API, and none of the app's Capacitor plugins provides one. |
| `CapacitorHttp` → `http://…/api/aircraft` | Plugin present (native HTTP, no mixed-content check), but Android refuses: "Cleartext HTTP traffic to esp32s31-d0b866.local not permitted". |
| `ws://localhost:…` | Allowed. |

The phone itself resolves `.local` names and reaches the Receiver. Networking is not the problem; the browser security rules are.

### Why other Capacitor apps can use `ws://` (e.g. Montgolfiere)

Two settings in the host app's native build make the difference. A plugin cannot set them; only the app that hosts the WebView can.

| Setting (`capacitor.config.ts`) | Effect | Montgolfiere | Windy |
|---|---|---|---|
| `android.allowMixedContent: true` | The WebView always allows mixed content: an https page may open `ws://` to LAN hosts | set | not set |
| `server.cleartext: true` | Sets `android:usesCleartextTraffic="true"`, lifting Android's ban on unencrypted traffic, including native HTTP | set | not set (hence "Cleartext HTTP traffic … not permitted") |

Montgolfiere's page is also https (Capacitor's default origin `https://localhost`); `allowMixedContent` is what lets its `ws://` through. Its `server.allowNavigation` entries for `ws://` hosts don't matter here: they govern page navigation, not WebSocket connections. Windy serves its page from the remote origin `https://app-webview.windy.com` with neither setting, so only `wss://` or `ws://localhost` connect.

Capacitor plugins exposed by the Windy app: App, InAppReview, Geolocation, AppsFlyerPlugin, BillingPlugin, LocalNotifications, WebView, Preferences, WindyMediaPlugin, HostPlugin, HmsGeolocation, Device, SocialLogin, WindyWidgetPlugin, WindyLocalNotificationPlugin, WindyCompassPlugin, PushNotifications, WindyServicesPlugin, SystemBars, WindyNotificationLocationPlugin, Haptics, CapacitorCookies, Share, CapacitorHttp, Browser.

## Options to reach the Receiver directly (open decision)

1. **wss on the ESP32.** Needs a certificate the phone trusts. A self-signed cert fails, and a `.local` name can't get a public certificate. That means a real DNS name, Let's Encrypt via a DNS-01 challenge, renewal every 90 days, and TLS memory on the ESP32.
2. **Cloud relay.** The sensorpod runs in MQTT client mode and publishes to a wss broker with a real certificate; the plugin subscribes there. Needs internet on both the Receiver and the phone.
3. **Phone-local relay.** An app on the phone (e.g. the adsb-dongle app) serves `ws://localhost` and bridges to the Receiver. Works offline, but needs native code and only runs while that app is alive.
4. **Status quo.** The plugin works only through a localhost relay; documented as a limitation.

Recommendation: option 2 if internet is available in the field, otherwise option 3.
