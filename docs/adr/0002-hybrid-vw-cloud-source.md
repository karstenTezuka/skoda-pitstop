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
