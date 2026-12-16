<section class="qr">
    <div class="qr-row">
        <label class="button button--variant-orange size-s">
            Take photo
            <input type="file" accept="image/*" capture="environment" on:change={onFile} hidden />
        </label>
        <label class="button size-s">
            Choose image
            <input type="file" accept="image/*" on:change={onFile} hidden />
        </label>
    </div>
    {#if status}
        <div class="size-xs">{status}</div>
    {/if}
    {#if error}
        <div class="size-xs qr-error">{error}</div>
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

    let status = '';
    let error = Detector ? '' : 'BarcodeDetector not available in this browser';
    let codes: Code[] = [];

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
        if (!file || !Detector) {
            return;
        }
        codes = [];
        error = '';
        status = 'Decoding…';
        try {
            const img = await loadImage(file);
            const found = await new Detector({ formats: ['qr_code'] }).detect(img);
            codes = found.map(c => ({ raw: c.rawValue, fields: parseFields(c.rawValue) }));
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
    .qr-code td {
        padding-right: 8px;
        text-align: left;
        vertical-align: top;
        word-break: break-all;
    }
</style>
