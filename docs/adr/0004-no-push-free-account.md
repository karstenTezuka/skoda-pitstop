# ADR 0004: Disable remote push (free-account signing)

Date: 2026-10-23 · Status: Accepted

## Context

Building to a device with a free (Personal Team) Apple account failed:

> Personal development teams do not support the Push Notifications capability.

expo-notifications adds the `aps-environment` entitlement by default, which
declares the Push capability. Pitstop only uses **local** notifications
(scheduled on-device for reminders), which need no push.

## Decision

Set `enableRemoteNotifications: false` in the expo-notifications plugin options.
This stops the `aps-environment` entitlement being added, so the app signs with
a Personal Team. Local notifications are unaffected.

## Consequences

- Reminders (local notifications) work as before.
- No remote/push notifications — not needed, and impossible on a free account anyway.
- If a paid account and server-driven push are ever added, flip this back to true.
