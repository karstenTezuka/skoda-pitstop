# ADR 0006: No phone location, notifications as the only permission

Date: 2026-10-25 · Status: Accepted · Supersedes the drive-detection parts of the original plan (§3, M7)

## Context

The plan used the phone's location to detect drives (a geofence around the parked car wakes the app), so car alerts
could arrive while Pitstop is closed. A first version used `expo-location` with background location. The owner
decided the app must not use sensitive data such as the phone's location, "not even as fallback", and must not ask
for permissions it doesn't need.

## Decision

- Remove `expo-location`, background drive detection, its setting and the `location` background mode.
- Car positions (parking, trips, live tracking) come only from VW's servers.
- Turn off the maps' my-location button, so no map can trigger a location prompt.
- Drop the Face ID usage string (an expo-secure-store default; the app never uses biometrics) and the widget
  app-group entitlement while widgets are off.
- Notifications are the only permission the app asks for.

## Consequences

- Car alerts while the app is closed depend on iOS background refresh, which runs rarely; most show on the next
  sync. Reminders are scheduled ahead and are unaffected.
- Instant alerts would need push from a server, which this app deliberately doesn't have (ADR 0004).
- Bringing widgets back needs the app-group entitlement again (see `src/config/features.ts`).
