# ADR 0005: No driven-route on trips (start/end map only)

Date: 2026-10-23 · Status: Accepted

## Context

The official My Volkswagen app shows the route driven for each trip. We wanted the same. Investigation of the service's responses:

- VW's trips API returns **only `startLocation` and `endLocation`** per trip. There is **no** trip-route / positions / path endpoint.
- The live position exists only as a `location` field streamed over **SignalR `carStatus`** while the dongle reports during a drive. It is not stored or queryable after the fact.
- So the official app's route is **recorded live** from the stream, not fetched.

Options to reproduce it:
1. Phone GPS during drives — most accurate, but needs "Always" location and battery. Owner declined (the dongle already has the data; don't want phone location access).
2. SignalR cloud `location` — no phone permission, but only captures points while the **app is open** during a drive, giving partial/absent routes otherwise. Owner declined the partial-route tradeoff.

## Decision

No driven-route capture. Trip detail shows the start and end on the map, joined by an estimated road route (Apple Maps on iOS) or a straight line, plus a hand-off to the phone's maps app for directions.

## Consequences

- Trip maps show trip extent, not the exact path. Labelled honestly.
- If this is revisited: add the SignalR feed (owner accepts app-open-only routes) or phone GPS (owner accepts location permission). Both are additive; nothing here blocks them.
