# Skoda Pitstop

An unofficial iPhone companion app for **Skoda India** connected cars (MySkoda / MySkoda Plus).
It signs in with your own MySkoda mobile number and SMS code, then shows your car's data on your phone.
There is no backend and no analytics: everything stays on the phone, and the session lives in the iOS Keychain.

> **Unofficial.** Not made by, affiliated with, or endorsed by Škoda Auto, Volkswagen AG or Škoda Auto
> Volkswagen India. It talks to the same services the official apps use, with only your own account. That may be
> against their terms, and it can stop working whenever those services change.

## What it shows

| Area | Details |
| --- | --- |
| Car | Fuel and range, odometer, 12 V battery, engine fault status, coolant, doors, outside temperature and AC, signal |
| Trips | Every trip with distance, duration, driver score, fuel used and cost, place names, and the GPS route the car recorded |
| Alerts | Sudden braking and acceleration, sharp turns, idling, speeding with speed vs limit, low fuel and battery, door left open, theft and impact flags |
| Parking | Last parked spot with walking directions, and parking history |
| Logbook | Fill-ups and expenses, km/l, cost per km |
| Garage | Insurance, PUC, warranty, service and connected-services plan reminders; Personal/Business trip tags synced with MySkoda |

## Which cars

Skoda India cars on MySkoda Connected. Two kinds of car connection are supported:

- **Factory eSIM** (newer cars such as the 2026–27 Slavia): car data comes from Skoda's own in-built telematics service.
- **Plug-in OBD dongle**: car data comes from the Cerence telematics service.

The app works out which one your car uses after sign-in. Tested on an eSIM Slavia 1.0 TSI AT.

## Build and run

You need a Mac with Xcode 26 or later, Node 22 and CocoaPods.

```bash
npm install
cp .env.example .env.local           # then set PITSTOP_BUNDLE_ID to your own id
node scripts/fetch-vw-keys.mjs       # writes the service's client keys into .env.local (never committed)
npm run ios                          # iOS Simulator
npm run ios -- --device              # your iPhone, connected by cable
```

With a free Apple ID, an app installed on a phone lasts 7 days; run the device command again to refresh it.
Development builds include demo data (*Garage › Demo data*), so every screen can be tried without an account.

Known gap: the live push feed for eSIM cars is not connected yet, so data refreshes when the app opens rather than
second by second while driving.

## Credits and licence

MIT licensed; see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).

This is a fork of [Pitstop](https://github.com/devtejot/pitstop) (MIT), the Volkswagen India companion app for
iPhone and Android. The Skoda brand code and parts of the Cerence sign-in were informed by
[CarPulse](https://github.com/CaptainT33mo/skoda-vw-app) (MIT), which builds on
[OpenVW](https://github.com/biswatma/openvw) (MIT).
