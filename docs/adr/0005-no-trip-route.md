# ADR 0005: No driven-route on trips (start/end map only)

Date: 2026-10-23 · Status: Accepted

## Context

The official My Volkswagen app shows the route driven for each trip. We wanted the same. Investigation of the service's responses:

- VW's trips API returns **only `startLocation` and `endLocation`** per trip. There is **no** trip-route / positions / path endpoint.
- The live position exists only as a `location` field streamed over **SignalR `carStatus`** while the dongle reports during a drive. It is not stored or queryable after the fact.
- So the official app's route is **recorded live** from the stream, not fetched.

Options to reproduce it:
1. Phone GPS during drives: the most accurate option, but it needs "Always" location permission and battery. Rejected, because the dongle already has the data and the app shouldn't need phone location ([ADR 0006](0006-no-phone-location.md)).
2. SignalR cloud `location`: needs no phone permission, but only captures points while the **app is open** during a drive, so most routes would be partial or missing. Rejected for trip history.

## Decision

No driven-route capture. Trip detail shows the start and end on the map, joined by an estimated road route (Apple Maps on iOS) or a straight line, plus a hand-off to the phone's maps app for directions.

## Consequences

- Trip maps show trip extent, not the exact path. Labelled honestly.
- If this is revisited, saving the SignalR trail per trip is the additive path; nothing here blocks it.

## Update (2026-12)

The SignalR `carStatus` feed now powers **Live location** (`src/app/(tabs)/car/track.tsx`). While the app is open
during a drive, it follows the car and draws the current drive's trail. The trail is not saved to trip history, so
this decision still holds for trips.
