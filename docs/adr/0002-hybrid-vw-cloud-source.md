# ADR 0002: Use the VW India cloud as the primary car-data source (hybrid)

Date: 2026-10-22 · Status: Accepted · Supersedes the "no official cloud" part of ADR 0001

## Context

The first design excluded the official My Volkswagen cloud because it has no public API. Community open-source clients show that VW India's Connect Plus service can be read with the owner's phone number and an OTP; some requests are DES-wrapped with two fixed keys.

## Decision

- Add a `cloud/` source that logs into the owner's own account and reads telemetry, trips, events and vehicle profile.
- Keep phone sensors and manual entry as first-class sources so the app keeps working if the cloud breaks.
- Own account only. Gentle polling, cached tokens, no automated OTP retries.
- DES keys live in a git-ignored file, fetched at setup. Test fixtures are synthetic. Nothing that would let others access the service, or anyone's data, ships in the repo.

## Consequences

- Real engine data, fuel %, odometer, trips and parking location without buying an adapter.
- Accepted risks: may breach VW India's terms; the API or keys can change without notice; per-IP login rate limits.
- Open-source release: each user signs in to their own account; the README states the app is unofficial and may break VW's terms.

## Update (2026-12)

- Phone sensors were later removed as a source ([ADR 0006](0006-no-phone-location.md)). Manual entry (the logbook)
  stays.
- The keys are now `EXPO_PUBLIC_VW_KEY_DATA` and `EXPO_PUBLIC_VW_KEY_REQUEST`. They are written into the git-ignored
  `.env.local` by `scripts/fetch-vw-keys.mjs`, or stored as secret EAS variables for cloud builds.
- `EXPO_PUBLIC_*` values are inlined into the JavaScript bundle, so **any built app, including an APK on Releases,
  contains the keys**. They are fixed keys shared by every client of VW India's service, and they grant nothing
  without an owner's phone and OTP. Still, the repository itself never holds them.
