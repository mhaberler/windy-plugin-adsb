<section class="qr">
    <div class="qr-row">
        {#if !iosApp}
            <label class="button button--variant-orange size-s">
                Take photo
                <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    on:change={onFile}
                    hidden
                />
            </label>
        {/if}
        <label class="button size-s">
            Choose image
            <input type="file" accept="image/*" on:change={onFile} hidden />
        </label>
    </div>
    {#if iosApp}
        <div class="size-xs">
            Take the photo with the Camera app, then choose it from the Photo Library. "Take
            Photo" in this menu crashes the Windy iOS app.
        </div>
    {/if}
    {#if status}
        <div class="size-xs">{status}</div>
    {/if}
    {#if error}
        <div class="size-xs qr-error">{error}</div>
    {/if}
    {#if preview}
        <img class="qr-preview" src={preview} alt="image given to decoder" />
    {/if}
    {#each codes as code, i}
        <div class="qr-code">
            {#if codes.length > 1}<div class="size-xs">QR {i + 1}</div>{/if}
            <pre class="size-xs">{code.raw}</pre>
            {#if code.fields.length}
                <table class="size-xs">
                    {#each code.fields as [key, value]}
                        <tr><td>{key}</td><td>{value}</td></tr>
                    {/each}
                </table>
            {/if}
        </div>
    {/each}
</section>

<script lang="ts">
    import jsQR from 'jsqr';

    interface Code {
        raw: string;
        fields: [string, string][];
    }

    // Not yet in TypeScript's DOM lib.
    interface DetectedBarcode {
        rawValue: string;
    }
    interface BarcodeDetectorCtor {
        new (opts: { formats: string[] }): {
            detect(src: ImageBitmapSource): Promise<DetectedBarcode[]>;
        };
    }
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
        .BarcodeDetector;

    // The Windy iOS app has no NSCameraUsageDescription: opening the camera kills it.
    // (iOS Safari is fine.) iPadOS reports a Mac user agent, hence the touch check.
    const iosApp =
        (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
            (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) &&
        !!(
            window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
        ).Capacitor?.isNativePlatform?.();

    // jsQR fallback (e.g. iOS WebKit): long side in px, tried in order. jsQR misses
    // codes at some scales (and usually at full photo size), so try several.
    const JSQR_SIZES = [600, 500, 800, 300, 1200, 400];
    // Largest canvas drawn at full resolution (iOS caps canvas area at ~16.7 Mpx).
    const MAX_CANVAS_PX = 4096;

    let status = '';
    let error = '';
    let codes: Code[] = [];
    let preview = ''; // data URL of the image jsQR saw, shown when nothing was found

    /**
     * Shrink by an integer factor, averaging each f×f block to grey. Unlike the
     * browser's canvas scaling this removes the moiré a monitor's pixel grid leaves
     * in a phone photo, which otherwise defeats jsQR.
     */
    const boxDownscale = (src: ImageData, f: number): ImageData => {
        const { data, width: W } = src;
        const w = Math.floor(W / f);
        const h = Math.floor(src.height / f);
        const out = new ImageData(w, h);
        const n = f * f * 3;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let sum = 0;
                for (let yy = y * f; yy < (y + 1) * f; yy++) {
                    let i = (yy * W + x * f) * 4;
                    for (let xx = 0; xx < f; xx++, i += 4) {
                        sum += data[i] + data[i + 1] + data[i + 2];
                    }
                }
                const o = (y * w + x) * 4;
                out.data[o] = out.data[o + 1] = out.data[o + 2] = sum / n;
                out.data[o + 3] = 255;
            }
        }
        return out;
    };

    /** All QR payloads in the image. BarcodeDetector if present, else jsQR (finds one). */
    const detect = async (img: HTMLImageElement): Promise<string[]> => {
        if (Detector) {
            const found = await new Detector({ formats: ['qr_code'] }).detect(img);
            return found.map(c => c.rawValue);
        }
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
            throw new Error('no 2D canvas context');
        }
        const long = Math.max(img.naturalWidth, img.naturalHeight);
        const pre = Math.min(1, MAX_CANVAS_PX / long);
        canvas.width = Math.round(img.naturalWidth * pre);
        canvas.height = Math.round(img.naturalHeight * pre);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const full = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let small = full;
        for (const size of JSQR_SIZES) {
            const f = Math.max(1, Math.round(Math.max(full.width, full.height) / size));
            small = f > 1 ? boxDownscale(full, f) : full;
            const code = jsQR(small.data, small.width, small.height);
            if (code) {
                return [code.data];
            }
        }
        canvas.width = small.width;
        canvas.height = small.height;
        ctx.putImageData(small, 0, 0);
        preview = canvas.toDataURL('image/jpeg', 0.7);
        return [];
    };

    /** JSON object, or key=value pairs separated by ; & or newlines. Else no fields. */
    const parseFields = (raw: string): [string, string][] => {
        try {
            const obj = JSON.parse(raw);
            if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
                return Object.entries(obj).map(([k, v]) => [
                    k,
                    typeof v === 'string' ? v : JSON.stringify(v),
                ]);
            }
        } catch {
            // not JSON
        }
        const parts = raw.split(/[;&\n]/).filter(p => p.trim());
        if (!parts.length || !parts.every(p => p.includes('='))) {
            return [];
        }
        return parts.map(p => {
            const i = p.indexOf('=');
            return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
        });
    };

    const loadImage = (file: File): Promise<HTMLImageElement> => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.src = url;
        return img.decode().then(
            () => {
                URL.revokeObjectURL(url);
                return img;
            },
            e => {
                URL.revokeObjectURL(url);
                throw e;
            },
        );
    };

    const onFile = async (ev: Event) => {
        const input = ev.target as HTMLInputElement;
        const file = input.files?.[0];
        input.value = ''; // allow picking the same file again
        if (!file) {
            return;
        }
        codes = [];
        error = '';
        preview = '';
        status = 'Decoding…';
        try {
            const img = await loadImage(file);
            const found = await detect(img);
            codes = found.map(raw => ({ raw, fields: parseFields(raw) }));
            status = codes.length ? '' : `No QR code found (${img.naturalWidth}×${img.naturalHeight})`;
        } catch (e) {
            status = '';
            error = `${(e as Error).name}: ${(e as Error).message}`;
        }
    };
</script>

<style lang="less">
    .qr {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .qr-row {
        display: flex;
        gap: 8px;
    }
    .qr-error {
        color: #f66;
    }
    .qr-code pre {
        margin: 0;
        white-space: pre-wrap;
        word-break: break-all;
    }
    .qr-preview {
        width: 120px;
    }
    .qr-code td {
        padding-right: 8px;
        text-align: left;
        vertical-align: top;
        word-break: break-all;
    }
</style>
