import type { AircraftMessage } from './protocol';

export const DEFAULT_BROKER_URL = 'ws://esp32s31-d0b866.local:8080/mqtt';
export const RAW_FRAME_TOPIC = 'ihex';
/** Position older than this (s) is Stale: marker dimmed */
export const STALE_S = 15;

// Altitude color ramp (ft), same as example 08
const STOPS: [number, [number, number, number]][] = [
    [0, [255, 140, 0]],
    [4000, [255, 220, 0]],
    [8000, [40, 170, 60]],
    [20000, [0, 210, 230]],
    [30000, [40, 90, 255]],
    [40000, [170, 60, 230]],
];

export const altitudeColor = (alt: number | undefined): string => {
    if (alt === undefined) {
        return 'rgb(150,150,150)';
    }
    if (alt <= STOPS[0][0]) {
        return `rgb(${STOPS[0][1].join(',')})`;
    }
    for (let i = 1; i < STOPS.length; i++) {
        const [a1, c1] = STOPS[i];
        if (alt <= a1) {
            const [a0, c0] = STOPS[i - 1];
            const f = (alt - a0) / (a1 - a0);
            const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * f));
            return `rgb(${c.join(',')})`;
        }
    }
    return `rgb(${STOPS[STOPS.length - 1][1].join(',')})`;
};

const ICON_PX = 36;

export const aircraftIcon = (track: number, color: string): L.DivIcon =>
    L.divIcon({
        className: 'adsb-aircraft',
        html: `<svg width="${ICON_PX}" height="${ICON_PX}" viewBox="0 0 24 24" style="transform:rotate(${track}deg)">
            <path d="M12 2 L13.5 9 L22 13 L22 15 L13.5 12.5 L13 19 L16 21 L16 22.5 L12 21.5 L8 22.5 L8 21 L11 19 L10.5 12.5 L2 15 L2 13 L10.5 9 Z"
                fill="${color}" stroke="#000" stroke-width="0.8"/>
        </svg>`,
        iconSize: [ICON_PX, ICON_PX],
        iconAnchor: [ICON_PX / 2, ICON_PX / 2],
    });

const fmt = (v: number | undefined, unit: string, digits = 0) =>
    v === undefined ? '–' : `${v.toFixed(digits)} ${unit}`;

/** seenPos: current position age in s */
export const popupHtml = (a: AircraftMessage, seenPos: number): string => {
    const alt =
        a.alt_baro === undefined ? '–' : `${a.alt_baro} ft / ${Math.round(a.alt_baro * 0.3048)} m`;
    return `<b>${a.flight?.trim() || a.hex}</b> <span style="opacity:.6">${a.hex}</span><br/>
        Alt: ${alt}<br/>
        GS: ${fmt(a.gs, 'kt')} · Track: ${fmt(a.track, '°')}<br/>
        V/S: ${fmt(a.baro_rate ?? a.geom_rate, 'fpm')}<br/>
        Squawk: ${a.squawk ?? '–'}<br/>
        Age: ${fmt(seenPos, 's', 1)}`;
};
