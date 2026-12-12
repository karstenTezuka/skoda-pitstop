# Features

A screen-by-screen reference for everything Pitstop does. For installing, see [INSTALL.md](INSTALL.md); for building
from source, see [SETUP.md](SETUP.md).

Pitstop has four tabs (**Car**, **Trips**, **Logbook**, **Garage**) plus a sign-in screen and a few full-screen views.
Every number shows how old it is and how it was obtained:

| Marker | Meaning |
| --- | --- |
| *(none)* | **Measured**: reported by the car through Volkswagen's service |
| `est.` | **Estimated**: worked out by Pitstop (for example the gear, or a trip's fuel cost) |
| `entered` | **Entered**: typed in by you (fill-ups, tank size, fuel price) |
| `imported` | **Imported**: taken from your VW account (insurance, PUC and warranty dates) |

## Sign-in

- Pitstop opens on its sign-in screen. Nothing about your car is shown until you sign in.
- Sign in with the phone number on your **My Volkswagen (India)** account and the one-time code VW texts you.
- Pitstop picks up your car, its model, variant and colour from the account. If you sign in with a different car,
  the previous car's history is cleared.
- The session is kept on the phone (in the iOS Keychain / Android Keystore). If it expires, Pitstop returns to the
  sign-in screen; your history stays.
- Pitstop never retries a code on its own and backs off when VW asks it to.
- While the first data loads there's a loading screen; if loading fails there's a *Try again* button.

## Car

The home tab: your car right now.

- **Car picture**: Volkswagen's photo of your model and colour, loaded from VW's website where VW publishes one.
- **Fuel**: level, range and how old the reading is.
- **Battery**: 12 V battery voltage and health.
- **Temperature**: engine coolant temperature.
- **Odometer**.
- **Parked**: where the car is parked, with *Walking directions to the car* and *View in Maps*.
- **Parking history**: every place you've parked, with notes you can add.
- **Driving now** (while the engine is running): speed, an RPM dial with your engine's redline, engine load, an
  estimated gear (manual cars with known ratios), coolant, range, drive time, trip distance, odometer, battery voltage
  and dashboard warning lights. Tap to open it full screen.
- **Live location**: follows the car on the map over VW's live feed while the app is open, and draws the trail of the
  current drive.
- **Warning lights**: lights currently on, plus a searchable guide to dashboard warning lights (filter by *Critical*,
  *Caution* or *Normal*), each with what it means and what to do.
- **Longest trip, last 30 days** and **Coming up** (the next reminders).

## Trips

- **Trip history**, kept on the phone beyond VW's own 30-day window.
- Each trip shows distance, driving time, start and end places, fuel used, odometer, a **driver score** and its
  **driving events**: speeding, hard braking, sudden acceleration and sharp turns.
- **Map**: on iPhone, an estimated road route between start and end (Apple Maps); on Android, a straight line. VW only
  stores where a trip starts and ends.
- **Business / Personal** tag on each trip, for reimbursement.
- **Insights**: this week and this month compared with the same stretch before, economy, speed, idling, when you
  drive, your regular commute, monthly distance and mileage trend.
- **Alerts**: one feed of VW's events and Pitstop's own.

## Logbook

- **Fill-ups**: litres, price and odometer. Pitstop notices refuels from the fuel level and offers to log them
  (*Filled up?*).
- **Expenses**: tolls, parking, washes, service and anything else.
- **Fuel cost**, **economy** (km/L) and **this year's** totals, plus the fuel price you've actually paid over time.
- **Cost per km** and monthly and yearly cost.
- **CSV export** for spreadsheets.

## Garage

- **Your car**: model, variant, engine and details from your VW account.
- **Documents**: insurance, PUC and warranty dates (imported from your VW account), with reminders before they're due.
- **Service**: last service, service interval and *Mark service done*.
- **Tank size** and **fuel price**, used for range and cost estimates.
- **Alert notifications**: choose which alerts notify you, set the speed limit for speeding alerts, and send a test
  notification.
- **Geofences & time alerts**: circles of 1–50 km that alert when the car enters or leaves, and time windows that alert
  when the car is used outside them.
- **Privacy mode**: stops sending trip points to the phone's maps service and hides places and the parked spot.
- **Export trips (CSV)**, with Business/Personal tags, places and estimated fuel cost, and **Export logbook (CSV)**.
- **Delete all car history** from the phone.
- **My Volkswagen**: connection status, **Cloud diagnostics** (what Pitstop last received from VW, with VIN, phone
  numbers, ids and coordinates masked) and **Sign out**.

## Notifications

Notifications are Pitstop's only permission, and it asks only after you sign in.

| Group | Alerts |
| --- | --- |
| Security | Tow, impact, tracking device removed, geofence, time fence, route deviation |
| Car health | Low fuel, low battery, maintenance due, insurance due |
| Driving | Speeding over your limit, hard braking, sudden acceleration, sharp turn, long idling |
| Trips | Engine on, engine off |

- Car alerts show where and when, group together, and have buttons such as *Show on map* and *That was me*.
- Document and service reminders are scheduled ahead, so they arrive even when the app is closed.
- Car alerts arrive when Pitstop syncs: when you open it, and when the phone allows background refresh. There's no
  server, so there are no instant push alerts.

## Privacy

- No location, camera, contacts or tracking permission on iOS or Android. Pitstop never reads the phone's location;
  car positions come only from Volkswagen's servers.
- No backend, no Pitstop account, no analytics, no ads.
- Data is stored on the phone (SQLite and on-device secure storage). Trip start and end points go to the phone's own
  maps service for routes and place names, unless privacy mode is on.

## Supported cars

Any car linked to a My Volkswagen (India) account with Connect / Connect Plus should work. Some extras depend on the
model:

| Model | Car picture | Gear estimate | Default tank |
| --- | --- | --- | --- |
| Virtus | Yes | 1.0 TSI manual | 45 L |
| Taigun | Yes | 1.0 TSI manual | 50 L |
| Golf | Yes | – | – |
| Tiguan | Yes | – | – |
| T-Roc | – | – | – |
| Polo | Yes | 1.0 TSI manual | 45 L |
| Vento, Ameo | – | – | 55 L (Vento) |
| Other models | – | – | – |

You can set the tank size yourself in Garage. To add a model, picture or gear ratios, see
[CONTRIBUTING.md](../CONTRIBUTING.md).

## Not included

- **Remote commands** (lock, horn, climate): Pitstop only reads from your car; it never sends it commands.
- **Instant push alerts**: they'd need a server, and Pitstop has none ([ADR 0004](adr/0004-no-push-free-account.md)).
- **Exact trip routes**: VW stores only start and end points ([ADR 0005](adr/0005-no-trip-route.md)).
- **Widgets and Live Activity** (iOS): built but switched off for now (`src/config/features.ts`).
