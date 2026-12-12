# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for security problems. Report them privately through GitHub:
[**Report a vulnerability**](https://github.com/devtejot/pitstop/security/advisories/new).

Include what you found, how to reproduce it and what it affects. Don't include anyone's real car data. You'll get a
reply within a week.

## Scope

In scope:

- how Pitstop stores the VW session and car data on the phone
- anything that could expose a user's account, car location or history
- data sent anywhere other than VW's service and the phone's own maps service
- the build configuration and scripts in this repository

Out of scope:

- Volkswagen's own servers and apps; report those to Volkswagen
- problems that need a phone that's already unlocked and compromised

## How Pitstop handles data

- The VW session is kept in the iOS Keychain / Android Keystore through expo-secure-store.
- Car data is stored on the phone in SQLite and never sent to a Pitstop server; there isn't one.
- No analytics or tracking libraries are included.
- VW's client keys are fetched at setup time and never committed.
