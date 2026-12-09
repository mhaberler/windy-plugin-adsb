# ADS-B over MQTT Overlay

Windy mobile-app plugin that shows aircraft heard by a nearby ADS-B receiver, decoding the receiver's Raw Frames itself.

## Language

**Aircraft**:
One transponder-equipped flying or taxiing vehicle, identified by its ICAO 24-bit address (`hex`).
_Avoid_: Plane, flight, target

**Callsign**:
The flight identifier the aircraft broadcasts (e.g. `AFR32XQ`); may be absent.
_Avoid_: Flight number, flight

**Receiver**:
The ESP32 device with an ADS-B radio that hears aircraft and hosts the Broker.
_Avoid_: Dongle, sensor, pod

**Broker**:
The MQTT-over-WebSocket server running on the Receiver, which the plugin subscribes to.
_Avoid_: Server, feed

**Raw Frame**:
One undecoded Mode-S message as heard by the Receiver, as the text `*<hex>;`; the only input the plugin uses.
_Avoid_: ihex record, message, packet, line

**Replay**:
The Receiver re-sending its most recent Raw Frames per Aircraft to a newly subscribed client, so the client's picture is complete within moments of connecting.
_Avoid_: Dump, snapshot

**Stale**:
An Aircraft whose last position is older than ~15 seconds; still shown, but dimmed.
_Avoid_: Paused, old, lost

**Expiry**:
Removal of an Aircraft not heard from for 60 seconds.
_Avoid_: Timeout, tombstone, eviction
