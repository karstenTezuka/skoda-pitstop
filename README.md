# Pitstop

**An open-source companion app for Volkswagen India connected cars**, for iPhone and Android.

Sign in with your own My Volkswagen (India) account. Pitstop then shows your car right now and keeps your full trip
history. It also tracks fuel and running costs and reminds you before documents and service are due. Everything stays
on your phone: there's no backend, no Pitstop account and no analytics.

It works with Virtus, Taigun, Tiguan, T-Roc, Golf, Polo, Vento and Ameo cars that have Connect / Connect Plus.

> **Unofficial.** Pitstop isn't affiliated with, endorsed by or supported by Volkswagen. It talks to VW India's
> Connect Plus service the way the official app does, using **only your own account**. That may be against VW's terms,
> and the app can stop working if VW changes its service. See [ADR 0002](docs/adr/0002-hybrid-vw-cloud-source.md).

<table>
  <tr>
    <td align="center"><img src="docs/images/car.jpg" width="240" alt="Car tab: fuel ring with range, odometer, battery, engine and temperature cards"><br><b>Car</b></td>
    <td align="center"><img src="docs/images/cluster.jpg" width="240" alt="Driving now: speed, RPM dial, load, coolant, range and warning lights"><br><b>Driving now</b></td>
    <td align="center"><img src="docs/images/live.jpg" width="240" alt="Live location map following the car with speed and distance"><br><b>Live location</b></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/trips.jpg" width="240" alt="Trips tab: this week, economy, fuel cost, driving score and idling"><br><b>Trips</b></td>
    <td align="center"><img src="docs/images/trip.jpg" width="240" alt="Trip detail: distance, driver score, Personal or Business tag and route map"><br><b>Trip detail</b></td>
    <td align="center"><img src="docs/images/insights.jpg" width="240" alt="Insights: this week against last week, commute and mileage trend"><br><b>Insights</b></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/logbook.jpg" width="240" alt="Logbook: monthly cost, cost per km, economy and expenses"><br><b>Logbook</b></td>
    <td align="center"><img src="docs/images/garage.jpg" width="240" alt="Garage: car details, document and service reminders"><br><b>Garage</b></td>
    <td align="center"><img src="docs/images/warnings.jpg" width="240" alt="Warning light guide with search and severity filter"><br><b>Warning lights</b></td>
  </tr>
</table>

<sub>Screenshots use the built-in demo data on an iPhone in dark mode. Light mode and Android are supported too.</sub>

## What it does

| | |
| --- | --- |
| **Your car at a glance** | Fuel ring with range, odometer, 12 V battery, coolant, engine fault status and where the car is parked. Each value shows how old it is. |
| **Driving now** | While the engine runs: speed, an RPM dial with your engine's redline, engine load, an estimated gear, coolant, range and warning lights. It can be opened full screen. |
| **Live location** | Follows the car on the map over VW's live feed and draws the current drive. Walking directions to the car are one tap away. |
| **Every trip** | Distance, time, places, fuel used, driver score and driving events for each trip. A Business/Personal tag helps with reimbursement. Trips are kept on the phone after VW's 30 days. |
| **Insights** | This week or month against the last one, your commute, mileage trend, fuel price paid, when you drive, frequent routes and monthly distance. |
| **Logbook** | Fill-ups (Pitstop spots refuels from the fuel level and offers to log them) and expenses. Shows km/L, cost per km, monthly and yearly totals. |
| **Reminders and alerts** | Insurance, PUC, warranty and service reminders. Alerts for tow, impact, low fuel and low battery, plus speeding, geofences and time fences. |
| **Warning light guide** | What each dashboard light means and what to do. Lights that are on now are shown first. |
| **Private by design** | Pitstop never reads the phone's location. Privacy mode hides places and the registration. |

The full screen-by-screen list is in **[docs/FEATURES.md](docs/FEATURES.md)**.

## Get started

| I want to… | Read |
| --- | --- |
| **Install Pitstop on my phone** | **[docs/INSTALL.md](docs/INSTALL.md)**: step by step for Android and iPhone |
| Build it or work on the code | [docs/SETUP.md](docs/SETUP.md) |
| See everything it does | [docs/FEATURES.md](docs/FEATURES.md) |
| Contribute a fix or support for a new car | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Report a security problem | [SECURITY.md](SECURITY.md) |

### Install in short

1. **Android:** download the APK from [Releases](https://github.com/devtejot/pitstop/releases), or build your own in
   the cloud with a free Expo account ([how](docs/INSTALL.md#android)).
2. **iPhone:** connect it to a Mac with Xcode and run one command; a free Apple ID works
   ([how](docs/INSTALL.md#iphone)).
3. **Open Pitstop** and sign in with the phone number on your My Volkswagen account and the code VW texts you.
4. **Allow notifications**, then check the tank size, fuel price and last service in **Garage**.

Pitstop isn't on the App Store or Google Play.

### For developers

```bash
git clone https://github.com/devtejot/pitstop.git && cd pitstop
npm install
cp .env.example .env.local           # then set PITSTOP_BUNDLE_ID (and APPLE_TEAM_ID for iPhone)
node scripts/fetch-vw-keys.mjs       # writes VW's client keys into .env.local
npm run ios                          # or: npm run android
```

Development builds can show **demo data** (*Garage › Demo data*), so you can try every screen without a VW account.
See [SETUP.md](docs/SETUP.md).

## Requirements

- A Volkswagen India car with **Connect / Connect Plus**, linked to a **My Volkswagen (India)** account.
- **iPhone:** built and tested on iOS 26 and installed from a Mac with Xcode 26+. A free Apple ID works, but the
  install lasts 7 days.
- **Android:** Android 7.0 (API 24) or later.

## Privacy

- **No location permission.** Pitstop never reads the phone's location; car positions come only from Volkswagen's
  servers. It asks for notifications, and only after you sign in.
- No backend, no Pitstop account, no analytics, no ads. Data is stored on the phone, with the VW session in the
  Keychain / Keystore.
- Trip start and end points go to the phone's own maps service to get road routes and place names. **Privacy mode**
  hides places, maps and the registration.
- Cloud diagnostics mask the VIN, phone numbers, ids and coordinates. *Garage › Delete all car history* removes
  trips, events and the car profile, and *Sign out* ends the VW session.

## How it works

```
VW India Connect Plus ──► src/cloud  (sign-in, telemetry, trips, events, live feed)
                              │
                              ▼
                         src/sources ──► src/hub (stores) ──► SQLite on the phone
                                              │
                                              ▼
                                   hooks ──► screens (Car · Trips · Logbook · Garage)
```

Pitstop syncs when you open it and whenever the phone allows background refresh. There's no server, so car alerts
arrive with the next sync rather than instantly. Reminders are scheduled ahead and arrive on time. Design decisions
are recorded in [docs/adr/](docs/adr/).

## Built with

[Expo](https://expo.dev) SDK 58 · React Native 0.88 · TypeScript · Expo Router · expo-sqlite · zustand · expo-maps ·
SF Symbols and Material Symbols · small Swift and Kotlin modules.

## VW keys and assets

VW India's Connect Plus service expects two fixed client keys from every app that talks to it. They aren't stored in
this repository: `scripts/fetch-vw-keys.mjs` downloads them at setup time into your git-ignored `.env.local` (see
[SETUP.md](docs/SETUP.md#2-configure)). Car photos load from Volkswagen's website at runtime. They aren't stored in
this repository or shown in these screenshots.

## License

[MIT](LICENSE). "Volkswagen", "VW" and model names are trademarks of their owners and are used only to say which
cars Pitstop works with.
