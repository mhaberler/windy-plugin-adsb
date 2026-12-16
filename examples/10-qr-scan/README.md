# 10 — QR scan

Takes a photo of a QR code, decodes it with the browser's
[`BarcodeDetector`](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector)
and shows its contents.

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
  `new BarcodeDetector({ formats: ['qr_code'] }).detect()`. All QR codes found
  in the image are listed.
- Each code is shown as raw text. If the text is a JSON object or `key=value`
  pairs separated by `;`, `&` or newlines, the pairs are also shown as a table.

## Why not a live camera preview

The Windy app does not declare Android's `CAMERA` permission, so
`getUserMedia({ video })` fails with `NotAllowedError: Permission denied`.
The file input route hands the capture to the system camera app instead,
which needs no permission from Windy.

## Platform support

`BarcodeDetector` exists in Chrome on Android, macOS and ChromeOS, and in the
Windy Android app's WebView. It is missing in Firefox, Safari (so likely the
Windy iOS app) and Chrome on Windows/Linux; the plugin then shows
"BarcodeDetector not available".

Tested in the Windy Android app (Samsung, Windy 51.2.1): "Take photo" opens
the camera app and returns the photo; "Choose image" decodes JSON and
`key=value` QR codes from JPEG and 1-bit PNG images. Decoding a real camera
photo of a QR code was not tested.
