# Features

This is a screen-by-screen reference for everything Pitstop does. To install the app, see [INSTALL.md](INSTALL.md);
to build it from source, see [SETUP.md](SETUP.md).

Pitstop has four tabs, **Car**, **Trips**, **Logbook** and **Garage**, plus a sign-in screen and a few full-screen
views. Every number shows how old it is and how Pitstop got it:

| Marker | Meaning |
| --- | --- |
| *(none)* | **Measured**: reported by the car through Volkswagen's service |
| `est.` | **Estimated**: worked out by Pitstop (for example the gear, a trip's fuel cost or a road route) |
| `entered` | **Entered**: typed in by you (fill-ups, tank size, fuel price) |
| `imported` | **Imported**: taken from your VW account (insurance, PUC and warranty dates) |

**Contents:** [Sign-in](#sign-in) · [Car](#car) · [Trips](#trips) · [Logbook](#logbook) · [Garage](#garage) ·
[Notifications](#notifications) · [Privacy](#privacy) · [Supported cars](#supported-cars) ·
[Not included](#not-included)

## Sign-in

- Pitstop opens on its sign-in screen and shows nothing about your car until you sign in.
- Enter the phone number on your **My Volkswagen (India)** account, then the one-time code VW texts you.
- Pitstop reads your car's model, variant and colour from the account. If you later sign in with a different car,
  the previous car's history is cleared.
- The session is kept in the iOS Keychain / Android Keystore. If it expires, Pitstop goes back to the sign-in screen
  and your history stays.
- Pitstop never resends a code on its own, and it waits when VW asks it to slow down.
- A loading screen shows while the first data arrives. If loading fails, there's a *Try again* button.

## Car

<img src="images/car.jpg" width="260" align="right" alt="Car tab">

The home tab shows your car right now.

- **Header:** your model and variant, VW's photo of your model in your colour (where VW publishes one), and status
  pills: *Engine on* or *Parked*, and *Demo data* in demo mode.
- **Driving now** (while the engine runs): the live cluster, described below.
- **Live location:** opens the live map.
- **Fuel:** a fuel-level ring, estimated range, litres left out of the tank size, and recent km/L.
- **Filled up?** appears when the fuel level jumps. Tap it to log what you paid.
- **Odometer:** with the distance driven this week.
- **Battery:** 12 V voltage, health and a recent trend line.
- **Engine:** warning-light status, distance driven with the light on, and distance since fault codes were last
  cleared.
- **Temperature:** coolant, and intake air while driving.
- **Parked** (when the engine is off): where the car is. Tap for directions. You can add or edit a note, open the
  parking history or open the live map.
- **This week:** distance, driving score and hard stops, with a bar chart by day.
- **Coming up:** the next document and service reminders.

<br clear="right">

### Driving now

<img src="images/cluster.jpg" width="260" align="right" alt="Driving now cluster">

- A speed readout inside an RPM dial marked with your engine's redline.
- Engine load and RPM.
- An estimated gear, for manual cars with known gear ratios.
- Coolant and range bars.
- Dashboard warning lamps: engine, battery, temperature and fuel.
- Drive time, trip distance, odometer and battery voltage.
- Tap the corner button to open it full screen.

<br clear="right">

### Live location

<img src="images/live.jpg" width="260" align="right" alt="Live location">

- Follows the car on the map over VW's live feed while the app is open, and draws the trail of the current drive.
- Shows speed and heading, the distance tracked this drive and the connection state.
- *Follow the car* switch.
- *Walking directions to the car*. On Android this opens a map pin, not a walking route.

<br clear="right">

### Warning lights

<img src="images/warnings.jpg" width="260" align="right" alt="Warning light guide">

- **On now:** lamps lit in your car's latest reading.
- A searchable guide to dashboard warning lights (for example *oil*, *tyre* or *ABS*), filtered by *Critical*,
  *Caution* or *Normal*.
- Each light explains what it means and what to do.

<br clear="right">

## Trips

<img src="images/trips.jpg" width="260" align="right" alt="Trips tab">

- **All / Personal / Business** filter.
- **This week:** distance and driving time compared with the same point last week, and the number of trips.
- **Economy:** km/L over the last 30 days.
- **Fuel cost:** estimated ₹ per km at your fuel price.
- **Driving:** driver score out of 100 and the number of driving events.
- **Idling:** share of engine time spent idling.
- **Longest trip, last 30 days.**
- **Trip list:** the last 30 days, grouped by day. Older trips stay on the phone and appear in Insights and the CSV
  export.
- The **bell** opens the alerts feed and shows an unread badge. The **chart** button opens Insights.

<br clear="right">

### Trip detail

<img src="images/trip.jpg" width="260" align="right" alt="Trip detail">

- Start and end places, times, distance, duration and a **driver score** ring.
- **Personal / Business** tag, for reimbursement.
- **Map:** start and end pins, driving-event pins and an estimated road route. iPhone uses Apple Maps; Android draws
  a straight line. VW records only where a trip starts and ends, so Pitstop compares the route's length with the
  distance the car logged.
- **Cards:** speed (average and max), economy and fuel used, cost and idling.
- **Driving events:** speeding, hard braking, sudden acceleration and sharp turns, with time and place.
- *View in Maps*, and trip details such as the odometer.

<br clear="right">

### Insights

<img src="images/insights.jpg" width="260" align="right" alt="Insights">

- **This week vs last** (or this month vs last): trips, distance, driving time, driving score and driving events,
  with a bar per day.
- **Your commute:** your most regular route and how long it usually takes.
- **Mileage trend:** km/L week by week.
- **Fuel price you've paid**, from your fill-ups.
- **When you drive:** trips by day of the week.
- **Frequent routes**.
- **Monthly distance**.
- Uses the same All / Personal / Business filter as the Trips list.

<br clear="right">

### Alerts feed

- One feed of VW's events and Pitstop's own: tow, impact, device removed, geofence and time fence, speeding and other
  driving events, low fuel and battery, and engine on/off.
- Filter by type. Labels show which alerts came *by Pitstop* and which you marked *That was me*.

## Logbook

<img src="images/logbook.jpg" width="260" align="right" alt="Logbook">

- **This month:** total running cost, split into fuel and other, and cost per km over the distance driven.
- **Economy:** km/L between full fills (`est.`).
- **This year:** total running cost.
- **Entries** grouped by month. Tap one to edit it.
- **+ Add:**
  - **Fill-up:** litres, price, odometer, *Filled to full* and station.
  - **Expense:** service, insurance, toll, parking, wash, repair, accessories or other, with an amount and a note.
- Pitstop notices refuels from the fuel level and offers to log them (*Filled up?* on the Car tab).
- Logbook export is in Garage.

<br clear="right">

## Garage

<img src="images/garage.jpg" width="260" align="right" alt="Garage">

- **Your car:** model, variant, engine, gearbox and colour, the registration and VIN (partly masked), and when it was
  connected.
- **Documents and reminders:** PUC, insurance renewal and warranty end, imported from your VW account. Also the next
  periodic service. Reminders arrive 30, 7 and 1 days before, and on the day.
- **Service:** service interval (km and months), last service and *Mark service done*.
- **Car settings:** tank size and fuel price, used for range and cost estimates.
- **Alerts:**
  - **Alert notifications:** choose which alerts notify you, set the speed limit for speeding alerts, and send a
    test notification.
  - **Geofences and time alerts:** see [Fences](#fences).
- **Privacy and data:**
  - **Reminders** switch: turns document and service notifications on or off.
  - **Privacy mode:** hides place names, trip and live maps, the commute card and part of the registration, and stops
    sending trip points to the maps service. Handy for screenshots.
  - **Export trips (CSV):** with Business/Personal tags, places and estimated fuel cost.
  - **Export logbook (CSV).**
  - **Delete all car history:** removes stored trips, events and the car profile from the phone. The logbook stays.
- **VW account:**
  - Connection status.
  - **Cloud diagnostics:** what Pitstop last received from VW, with the VIN, phone numbers, ids and coordinates
    masked. You can share or clear it.
  - **Sign out**.
- **Development builds only:** a *Demo data* switch and a *Demo car* picker (Virtus, Virtus GT, Taigun, Golf GTI,
  Tiguan, Polo).

<br clear="right">

### Fences

- **Geofences:** a named circle of 1, 2, 5, 10, 30 or 50 km around a frequent place or the parked spot. You get an
  alert when the car **leaves** it, that is, when a trip starts inside the circle and ends outside it.
- **Time fences:** a time window on chosen days, such as nights. You get an alert when the car **starts a trip
  inside** that window.
- Each fence has an *Alerts on* switch. Fences are checked on the phone after each sync.

## Notifications

Pitstop asks for notification permission only after you sign in.

| Group | Alerts | On by default |
| --- | --- | --- |
| Security | Tow, impact, tracking device removed, geofence, time fence, route deviation | All but route deviation |
| Car health | Low fuel, low battery, maintenance due, insurance due | Low fuel, low battery |
| Driving | Speeding over your limit, hard braking, sudden acceleration, sharp turn, long idling | – |
| Trips | Engine on, engine off | – |

- Car alerts show where and when, are grouped together and have buttons: *Show on map*, *That was me* and *View
  trip*.
- Reminders have *Remind me tomorrow* and *Mark as done*. They're scheduled ahead, so they arrive even when the app
  is closed.
- Car alerts arrive when Pitstop syncs: when you open it, and when the phone allows background refresh. There's no
  server, so there are no instant push alerts.

## Privacy

- Pitstop never reads the phone's location. Car positions come only from Volkswagen's servers.
- No backend, no Pitstop account, no analytics, no ads.
- Data stays on the phone, in SQLite and on-device secure storage.
- Trip start and end points go to the phone's own maps service for road routes and place names, unless privacy mode
  is on.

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

You can set the tank size yourself in Garage. To add a model, a picture or gear ratios, see
[CONTRIBUTING.md](../CONTRIBUTING.md).

## Not included

- **Remote commands** (lock, horn, climate): Pitstop only reads from your car and never sends it commands.
- **Instant push alerts:** these would need a server, and Pitstop has none
  ([ADR 0004](adr/0004-no-push-free-account.md)).
- **Exact trip routes:** VW stores only start and end points ([ADR 0005](adr/0005-no-trip-route.md)).
- **Widgets and Live Activity (iOS):** built but switched off for now (`src/config/features.ts`).
