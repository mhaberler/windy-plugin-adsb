<section class="adsb">
    <div class="adsb-row">
        <input
            class="adsb-url size-xs"
            type="text"
            spellcheck="false"
            bind:value={url}
            on:change={onUrlChange}
        />
        <div class="button button--variant-orange size-s" on:click={toggle}>
            {state === 'off' ? 'Connect' : 'Disconnect'}
        </div>
    </div>
    <div class="size-xs">{statusText}</div>
    {#if error}
        <div class="size-xs adsb-error">{error}</div>
    {/if}
</section>

<script lang="ts">
    import { map } from '@windy/map';

    import { onDestroy } from 'svelte';
    import mqtt, { type MqttClient } from 'mqtt';

    import { AircraftStore, type StoreEvent } from './aircraft-store';
    import { parseRawFrame } from './protocol';
    import type { AircraftMessage } from './protocol';
    import {
        DEFAULT_BROKER_URL,
        RAW_FRAME_TOPIC,
        STALE_S,
        altitudeColor,
        aircraftIcon,
        popupHtml,
    } from './adsb';

    const URL_KEY = 'windy-plugin-adsb-mqtt.url';
    const RECONNECT_PERIOD_MS = 3000;
    const TICK_MS = 1000;

    const loadUrl = (): string => {
        try {
            return localStorage.getItem(URL_KEY) || DEFAULT_BROKER_URL;
        } catch {
            return DEFAULT_BROKER_URL;
        }
    };

    interface Tracked {
        data: AircraftMessage;
        posAt: number; // ms timestamp of the current position, 0 = none
        dirty: boolean;
        marker?: L.Marker;
        iconKey?: string;
    }

    let url = loadUrl();
    let state: 'off' | 'connecting' | 'connected' = 'off';
    let error = '';
    let fps = 0;
    let count = 0;

    let client: MqttClient | null = null;
    let store = new AircraftStore();
    const tracked = new Map<string, Tracked>();
    let lastFrames = 0;
    let tick: ReturnType<typeof setInterval> | null = null;

    $: statusText =
        state === 'off'
            ? 'disconnected'
            : `${state} · ${fps} frames/s · ${count} aircraft`;

    const apply = (events: StoreEvent[]) => {
        const now = Date.now();
        for (const ev of events) {
            if (ev.kind === 'remove') {
                tracked.get(ev.hex)?.marker?.remove();
                tracked.delete(ev.hex);
                continue;
            }
            const d = ev.data;
            const t = tracked.get(d.hex);
            const posAt = d.seen_pos === undefined ? 0 : now - d.seen_pos * 1000;
            if (t) {
                t.data = d;
                t.posAt = posAt;
                t.dirty = true;
            } else {
                tracked.set(d.hex, { data: d, posAt, dirty: true });
            }
        }
    };

    const onFrame = (line: string) => {
        const msg = parseRawFrame(line);
        if (!msg) {
            store.recordDroppedLine();
            return;
        }
        apply(store.processFrame(msg));
    };

    // Sync markers with the store, once per tick
    const render = () => {
        const now = Date.now();
        let shown = 0;
        for (const t of tracked.values()) {
            const { data: a } = t;
            if (a.lat === undefined || a.lon === undefined) continue;
            shown++;
            const age = (now - t.posAt) / 1000;
            const color = altitudeColor(a.alt_baro);
            const track = Math.round(a.track ?? 0);
            const iconKey = `${track}|${color}`;
            if (!t.marker) {
                t.marker = new L.Marker([a.lat, a.lon], { icon: aircraftIcon(track, color) })
                    .bindPopup(popupHtml(a, age))
                    .addTo(map);
                t.iconKey = iconKey;
            } else if (t.dirty) {
                t.marker.setLatLng([a.lat, a.lon]);
                if (t.iconKey !== iconKey) {
                    t.marker.setIcon(aircraftIcon(track, color));
                    t.iconKey = iconKey;
                }
            }
            t.marker.setPopupContent(popupHtml(a, age));
            t.marker.setOpacity(age > STALE_S ? 0.4 : 1);
            t.dirty = false;
        }
        count = shown;
    };

    const onTick = () => {
        apply(store.sweep());
        render();
        const frames = store.getStats().frames_seen;
        fps = Math.round(((frames - lastFrames) * 1000) / TICK_MS);
        lastFrames = frames;
    };

    const clearAll = () => {
        tracked.forEach(t => t.marker?.remove());
        tracked.clear();
        store = new AircraftStore();
        lastFrames = 0;
        count = 0;
        fps = 0;
    };

    const connect = () => {
        disconnect();
        error = '';
        // Windy's page is https: the browser refuses ws:// except to localhost,
        // and mqtt.js swallows that SecurityError silently.
        if (location.protocol === 'https:' && /^ws:\/\/(?!localhost[:/]|127\.0\.0\.1[:/])/.test(url)) {
            error = 'ws:// blocked from https page (mixed content): use wss:// or ws://localhost';
            return;
        }
        state = 'connecting';
        const decoder = new TextDecoder();
        const c = mqtt.connect(url, {
            clientId: `windy_adsb_${Math.random().toString(16).slice(2, 10)}`,
            clean: true,
            reconnectPeriod: RECONNECT_PERIOD_MS, // retry for as long as the plugin is open
            connectTimeout: 10_000,
        });
        client = c;
        c.on('connect', () => {
            // Broker Replays recent Raw Frames on subscribe, rebuilding the picture
            c.subscribe(RAW_FRAME_TOPIC, err => {
                if (client !== c) return;
                if (err) {
                    error = `Subscribe failed: ${err.message}`;
                    return;
                }
                state = 'connected';
                error = '';
            });
        });
        c.on('reconnect', () => {
            if (client === c) state = 'connecting';
        });
        c.on('close', () => {
            if (client === c) state = 'connecting';
        });
        c.on('error', err => {
            if (client === c) error = err.message;
        });
        c.on('message', (_topic, payload) => {
            if (client !== c) return;
            const line = decoder.decode(payload).trim();
            if (line) onFrame(line);
        });
        tick = setInterval(onTick, TICK_MS);
    };

    const disconnect = () => {
        const c = client;
        client = null;
        c?.end(true);
        if (tick) clearInterval(tick);
        tick = null;
        clearAll();
        state = 'off';
    };

    const toggle = () => (state === 'off' ? connect() : disconnect());

    const onUrlChange = () => {
        url = url.trim() || DEFAULT_BROKER_URL;
        try {
            localStorage.setItem(URL_KEY, url);
        } catch {
            /* storage unavailable */
        }
        if (state !== 'off') connect();
    };

    export const onopen = () => {
        if (state === 'off') connect();
    };

    onDestroy(disconnect);
</script>

<style lang="less">
    .adsb {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .adsb-row {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .adsb-url {
        flex: 1;
        min-width: 0;
    }
    .adsb-error {
        color: #f66;
    }
    :global(.adsb-aircraft) {
        background: none;
        border: none;
    }
</style>
