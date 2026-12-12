# ADR 0001: Expo + TypeScript, phone sensors first

Date: 2026-10-22 · Status: Partly superseded by ADR 0002, 0003 and 0006

## Context

Budget is ₹0, the target is iPhone first and Android later, and the developer works in React/TypeScript. The official My Volkswagen dongle uploads to a closed cloud with no public API.

## Decision

- Expo (React Native) with TypeScript strict and Expo Router; Continuous Native Generation (no committed `ios/` or `android/`).
- Native Swift only where iOS requires it: background trip recorder, widgets, Live Activity.
- Data comes from phone sensors and manual entry now; screenshot import in Phase 2; a BLE OBD-II adapter in Phase 3. All behind one `VehicleDataSource` interface feeding a single hub.
- The official app and dongle are left untouched; its private API is out of bounds.
- Repo is local only for now.

## Consequences

- Free Apple account: weekly reinstall, and widgets depend on App Groups working on a Personal Team (V1).
- No live engine data until an adapter is bought.

## Update (2026-12)

The stack decision still holds: Expo, TypeScript strict, Expo Router and Continuous Native Generation. The data-source
plan doesn't:

- VW India's cloud became the main source ([ADR 0002](0002-hybrid-vw-cloud-source.md)).
- Phone sensors and the background trip recorder were removed ([ADR 0006](0006-no-phone-location.md)).
- Screenshot import and OBD-II were never built.
- Sources sit behind `src/sources/` (`cloud.ts`, plus `mock.ts` for demo data) and feed the hub.
- The repository is now public under the MIT license.
