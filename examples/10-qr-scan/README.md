# 10 — QR scan

Takes a photo of a QR code, decodes it with the browser's
[`BarcodeDetector`](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector)
(or [jsQR](https://github.com/cozmo/jsQR) where that is missing) and shows its
contents.

```sh
npm run example10
```

## How it works

- **Take photo**: `<input type="file" accept="image/*" capture="environment">`.
  In the Windy Android app this opens the system camera app; after the shot the
  photo comes back to the plugin as a file.
- **Choose image**: same input without `capture`, opens the photo picker
  (e.g. for a screenshot of a QR code).
- The file is loaded into an `<img>` and passed to
  `new BarcodeDetector({ formats: ['qr_code'] }).detect()`, which lists every
  QR code in the image.
- Without `BarcodeDetector` (e.g. iOS) the image is drawn to a canvas at full
  size and shrunk in JS by averaging pixel blocks, then decoded with jsQR,
  which finds one code. Several target sizes are tried (600, 500, 800, 300,
  1200, 400 px, about 20 ms each), because jsQR finds a code at some scales and
  misses it at others. If none works, a thumbnail of the image jsQR saw is shown.
  The browser's own canvas scaling is not used: it keeps the moiré from a
  monitor's pixel grid in phone photos of screens, and jsQR then fails at every
  size.
- Each code is shown as raw text. If the text is a JSON object or `key=value`
  pairs separated by `;`, `&` or newlines, the pairs are also shown as a table.

## Why not a live camera preview

The Windy app does not declare Android's `CAMERA` permission, so
`getUserMedia({ video })` fails with `NotAllowedError: Permission denied`.
The file input route hands the capture to the system camera app instead,
which needs no permission from Windy.

## Windy iOS app: no camera

The Windy iOS app's Info.plist has no `NSCameraUsageDescription`, so iOS kills
the app (TCC crash, `SIGABRT`) as soon as anything opens the camera, including
`capture` file inputs and "Take Photo" in the iOS file menu. The plugin hides
"Take photo" when it runs in a native iOS app (`Capacitor.isNativePlatform()`)
and asks to choose the photo from the Photo Library instead; Apple's photo
picker needs no permission. In iOS Safari "Take photo" works.

## Platform support

`BarcodeDetector` exists in Chrome on Android, macOS and ChromeOS, and in the
Windy Android app's WebView. It is missing in Firefox, Safari, the Windy iOS
app and Chrome on Windows/Linux; there the jsQR fallback is used.

Tested:

- Windy Android app (Samsung, Windy 51.2.1), `BarcodeDetector`: "Take photo"
  opens the camera app and returns the photo; "Choose image" decodes JSON and
  `key=value` QR codes from JPEG and 1-bit PNG images. A real camera photo of a
  QR code was not tested here.
- iOS Safari (iPhone 16 Pro Max), jsQR: "Take photo" decodes a real QR photo.
- Windy iOS app (51.5), jsQR: "Take photo" is hidden; a 3024×4032 camera photo
  of a QR code on a monitor, chosen from the Photo Library, decodes.

Developer mode in the Windy iOS app: `https://www.windy.com/developer-mode`
must open in the app, not in Safari (tap the link from another app, e.g. Notes,
or use Safari's "open in Windy app" banner). The plugin must be served over HTTPS that the phone can reach (e.g. a
tunnel), since `localhost` on the dev machine is not reachable from iOS.
