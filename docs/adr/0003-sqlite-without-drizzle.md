# ADR 0003: expo-sqlite directly, no Drizzle ORM

Date: 2026-10-22 · Status: Accepted · Refines ADR 0001 (which named Drizzle)

## Context

The plan called for expo-sqlite + Drizzle ORM. In practice the app stores two simple tables (trips, events) plus a tiny key-value table, written by one repository module. Drizzle adds a dependency, a code-gen/migration build step, and a Metro config change, for little gain at this size.

## Decision

Use expo-sqlite's async API directly behind a thin repository (`src/db/`). Row ↔ model conversion and the trip-merge logic are pure functions with their own unit tests. Migrations are an ordered list of DDL strings keyed off `PRAGMA user_version`.

## Consequences

- One fewer runtime dependency; no build step.
- Queries are hand-written SQL. If the data model grows complex (joins, many tables), revisit Drizzle.
- The pure logic (`rows.ts`, `merge.ts`) is tested without a device; the SQLite calls themselves are exercised on-device.
