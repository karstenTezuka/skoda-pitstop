# Pitstop

**An open-source companion app for Volkswagen India connected cars**, for iPhone and Android.

Sign in with your own My Volkswagen (India) account and Pitstop shows your car right now, keeps your full trip
history, tracks fuel and running costs, and reminds you before documents and service are due. Everything stays on
your phone: no backend, no Pitstop account, no analytics.

Works with Virtus, Taigun, Tiguan, T-Roc, Golf, Polo, Vento and Ameo cars that have Connect / Connect Plus.

> **Unofficial.** Pitstop isn't affiliated with, endorsed by or supported by Volkswagen. It talks to VW India's
> Connect Plus service the way the official app does, using **only your own account**. That may be against VW's terms,
> and it can stop working if VW changes its service. See [ADR 0002](docs/adr/0002-hybrid-vw-cloud-source.md).

## Highlights

- **Your car at a glance:** fuel and range, battery, coolant, odometer and where it's parked, with walking directions.
- **Driving now:** a live cluster with speed, RPM, engine load, an estimated gear and warning lights while the engine
  runs, plus live location on the map.
- **Every trip, kept:** history beyond VW's 30 days, with driver score, driving events, places, a Business/Personal
  tag and insights.
- **Logbook:** fill-ups (spotted automatically from the fuel level), expenses, km/L, cost per km and CSV export.
- **Reminders and alerts:** insurance, PUC, warranty and service reminders; geofences, time fences, speeding, low fuel
  and more.
- **Warning light guide:** what each dashboard light means and what to do.
- **Private by design:** notifications are the only permission. Pitstop never reads your phone's location.
- **Honest numbers:** every value shows its age and whether it was measured, estimated, entered or imported.

The full list is in **[docs/FEATURES.md](docs/FEATURES.md)**.

## Get started

| I want to… | Read |
| --- | --- |
| Install Pitstop on my phone | **[docs/INSTALL.md](docs/INSTALL.md)** |
| Build it or work on the code | **[docs/SETUP.md](docs/SETUP.md)** |
| Contribute a fix or a new car | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Report a security problem | [SECURITY.md](SECURITY.md) |

Quick start for developers:

```bash
git clone https://github.com/devtejot/pitstop.git && cd pitstop
npm install
cp .env.example .env.local
node scripts/fetch-vw-keys.mjs      # writes VW's client keys into .env.local
npm run ios                          # or: npm run android
```

Set `PITSTOP_BUNDLE_ID` (and `APPLE_TEAM_ID` for iPhone) in `.env.local` first; see [SETUP.md](docs/SETUP.md).

## Requirements

- A Volkswagen India car with **Connect / Connect Plus**, linked to a **My Volkswagen (India)** account.
- **iPhone:** iOS 26+, installed from a Mac with Xcode 26+ (a free Apple ID works; installs last 7 days).
- **Android:** Android 8+, installed from an APK.

Pitstop isn't on the App Store or Google Play.

## Privacy

- **Notifications are the only permission.** No location, camera, contacts or tracking, on iOS or Android.
- Pitstop never reads the phone's location. Car positions come only from Volkswagen's servers.
- Everything is stored on the phone. Trip start and end points go to the phone's own maps service for routes and place
  names; **privacy mode** turns that off and hides places and the parked spot.
- Diagnostics mask VIN, phone numbers, ids and coordinates. *Garage › Delete all car history* wipes local data.

## How it works

```
VW India Connect Plus ──► src/cloud (sign-in, telemetry, trips, events, live feed)
                              │
                              ▼
                         src/hub (stores) ──► SQLite on the phone
                              │
                              ▼
                     hooks ──► screens (Car · Trips · Logbook · Garage)
```

Pitstop syncs when you open it and when the phone allows background refresh. There's no server, so car alerts arrive
with the next sync rather than instantly; reminders are scheduled ahead and arrive on time. Design decisions are
recorded in [docs/adr/](docs/adr/).

## Built with

[Expo](https://expo.dev) SDK 58 · React Native 0.88 · TypeScript · Expo Router · SQLite · zustand · SF Symbols and
Material Symbols · small Swift and Kotlin modules.

## Credits

The VW India Connect Plus protocol was first documented by the open-source
[OpenVW](https://github.com/biswatma/openvw) project (MIT). `scripts/fetch-vw-keys.mjs` reads the client keys from it
at setup time, so no keys are stored in this repository. Car photos are loaded from Volkswagen's website at runtime
and are never part of this repository.

## License

[MIT](LICENSE). "Volkswagen", "VW" and model names are trademarks of their owners and are used only to say which
cars Pitstop works with.
