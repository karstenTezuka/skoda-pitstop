# Skoda Pitstop: UX audit and redesign directions

Inputs: 16 screens captured from the iOS simulator on 28 Dec 2026 (iPhone 17 Pro, light mode, real eSIM data for a 2027 Slavia 1.0 TSI AT, Lava Blue). Platform: iOS 17+. Audience: one owner-driver who checks the car daily and compares trips with the MySkoda Plus app.

Screens: 1 Car (home) · 2 Live location · 3 Parking history · 4 Warning lights · 5 Trips · 6 Trip detail · 7 Driving alerts · 8 Insights · 9 Logbook · 10 Add entry · 11 Garage · 12 Alert settings · 13 Geofences & time · 14 Drive cluster · 15 Cloud diagnostics · 16 Connect (sign-in; redirects when signed in, reviewed from source).

Note: the Expo gear button floating at the top right of every screenshot is a development-build overlay. It does not ship and is excluded from the audit.

---

## 1. Audit

Severity: **B** = blocker, **M** = major, **m** = minor.

### 1 · Car (home)
Hierarchy, cognitive load, affordance, consistency, accessibility, tone: calm and readable, but every fact gets the same card weight, so nothing leads.
1. **M**: The most important fact, how fresh the data is, sits in a small grey "Updated yesterday" caption. A 100% fuel ring dominates instead. The user cannot tell at a glance whether the screen is live.
2. **M**: The Odometer, Battery, Engine and Temperature tiles are half empty. Each holds one number in a 170 pt tall card, which pushes Doors, Climate and Live location below the fold.
3. **m**: "yesterday" appears twice (status row and Fuel card). "Temperature" shows 104 °C coolant with no normal range, so the user cannot judge whether it is fine.

### 2 · Live location
1. **M**: When the car is parked, the Speed and This drive tiles show "—" and take prime space under the map.
2. **M**: "Connection: Not available" is a permanent negative status row. The user cannot act on it.
3. **m**: The "Parked" pill above the map repeats the "Parked here" pin label.

### 3 · Parking history
1. **M**: The newest and most important row shows raw coordinates ("12.9716, 77.5946"), while older rows show place names.
2. **m**: The blue P and grey P icons carry meaning (current spot or past) that no legend explains.
3. **m**: Notes need a touch-and-hold that only a footnote mentions.

### 4 · Warning lights
1. **M**: This is a reference catalog, but it uses the same red icons and row style as live alerts. A worried user can read it as "these are on".
2. **m**: The descriptions are cut off after two lines, and the full text needs a tap.
3. **m**: The screen has no "none of these are on right now" banner, although the car reports no warnings.

### 5 · Trips
1. **M**: Two stacked filter rows (purpose plus five range pills) fill about a quarter of the viewport before any trip data appears.
2. **M**: "+191 km vs this point last month" compares against a month with no data, so the delta is noise.
3. **m**: "₹10.18 /km" implies more precision than an estimate has. "129 driving events" reads as a scold, with no scale.

### 6 · Trip detail
1. **M**: The trip title is cut off in the nav bar and then repeated in full in the card below it.
2. **M**: The Personal / Business control is the second most prominent element, above the map. Tagging is a rare action.
3. **m**: The orange score ring (70) has no legend or band, so the user can't tell whether 70 is good.

### 7 · Driving alerts
1. **M**: Nine filter chips wrap onto four rows and use a third of the screen.
2. **m**: Safety events (sudden brake, speeding) and plain state changes (engine on/off) sit in one undifferentiated list.
3. **m**: "Tap to show each" is written instruction text where a disclosure chevron or count badge should be.

### 8 · Insights
1. **M**: The screen opens on "this week". On a Monday that shows "0 trips · 0 km · 0 s", so the default view is empty one day in seven.
2. **m**: The purpose filter repeats the Trips control in a third visual style.
3. **m**: The meaning of the grey bars sits in a footnote under the chart.

### 9 · Logbook (empty)
1. **M**: Three ways to add sit on one screen: the + button, the "Tap +" text, and the "Add fill-up / Add expense" rows.
2. **m**: The caption "From trips until 2 full fills" is jargon.
3. **m**: "Touch and hold an entry to delete it" shows when there are no entries.

### 10 · Add entry
1. **m**: The disabled Save button is light grey on light grey, below AA contrast for its state.
2. **m**: The date offers only Today / Yesterday chips at first glance, so other dates are not discoverable.
3. **m**: The Fuel / Expense segmented control repeats the sheet title "Fill-up". The title should follow the selection.

### 11 · Garage
1. **M**: One long page mixes car identity, reminders, service, settings, account, privacy, exports and diagnostics. It works as a settings dump with no clear home.
2. **m**: "Registration —" is an empty field with no action.
3. **m**: "Mark service done" looks like a checked state but is an action. "Connected services pl…" is cut off.

### 12 · Alert settings
1. **M**: The footer copy names "the telematics device in your car" and says "Pitstop" rather than "Skoda Pitstop". The car is eSIM with no device, so the copy is wrong for this user.
2. **m**: "Send a test notification", a utility, sits above the real settings.
3. **m**: Six identical toggles in one group give no hint which ones the car supports.

### 13 · Geofences & time
1. **m**: Two separate "Add" rows sit under two headers, with paragraph-long explanations.
2. **m**: The empty state has no illustration or example preset (for example, "Home at night").
3. **m**: The screen title "Geofences & time" is clipped jargon.

### 14 · Drive cluster
1. **M**: A different visual language (dark, skeuomorphic gauge) appears nowhere else in the app, so it feels like another product.
2. **m**: When parked, the RPM, Load, Drive and Trip readouts are all zero or "—", and a "— est." chip floats inside the gauge.
3. **m**: The small warning icons at 30% opacity are hard to read.

### 15 · Cloud diagnostics
1. **m**: Raw JSON is correct for its purpose, but "Clear" (destructive) sits right under "Share" with equal weight.
2. **m**: The "Done" button is the only exit and sits in an unusual top-right spot for a pushed screen.
3. **m**: The status "200 · 9:48 PM" is developer language. That is acceptable here.

### 16 · Connect (from source)
1. **m**: Two sign-in routes (eSIM and Cerence OTP) need a clear primary and secondary.
2. **m**: The error states reuse generic copy.
3. **m**: The screen has no visual tie to the home screen (car art, colour).

---

## 2. Cross-screen findings

- **Four selection controls:** filled Segmented (purpose, Week/Month, Fuel/Expense), bordered pills (Trips range), wrap chips (Alerts, Add-entry date) and toggles. Each was added on its own, and the user has to learn all four.
- **Two things called "Alerts":** the bell on Trips opens driving events, and Garage › Alerts opens notification settings. The names collide in the information architecture (IA).
- **Freshness is said five ways:** "Updated yesterday", "yesterday", "Parked · last reading", "parked 1 day so far", "200 · 9:48 PM". No single "as of" pattern exists.
- **Dead states everywhere:** "—", "0 s", "Not available" and "Heading unknown" take the same space as real data.
- **Decorative colour:** each card gets its own tint (teal, green, orange, purple, cyan), so colour carries no meaning. Red appears on both a reference catalog and live events.
- **Uniform tiles:** a 2-column grid gives one number the same area as a chart.
- **Hidden gestures** (touch and hold) are the only way to add notes or delete entries.
- **The floating tab bar covers content.** The last row on every list sits under the blur.
- **The cluster** (screen 14) breaks the app's visual system.

---

## 3. Redesign directions

---

### Direction A: "Calm Instrument"

### Slide 1 · Calm Instrument
- Thesis: one glance, one answer. The screen states the car's condition first and the detail second.
- Serves: the daily glancer who opens the app for 5 seconds to check fuel, lock and spot.
- Evolves the current look. Nothing feels foreign.

**Visual:** A white canvas with the Lava Blue car large at the top. One sentence under the car reads "Parked at the office · data from yesterday 11:27 PM". Lists sit below.

### Slide 2 · System
- Type: SF Pro. Large Title 34/41 bold, Title3 20 semibold, Body 17, Footnote 13. Numerals tabular and SF Pro Rounded for hero figures.
- Colour: neutral grouped background, iOS system blue for action only. Status colours are semantic only: green ok, amber attention, red act now. No per-card tints.
- Spacing: 4 · 8 · 12 · 16 · 24 · 32. Cards 16 inset, 22 radius. 24 between sections.
- Motion: 200 ms ease-out on value changes only.

**Visual:** A swatch strip of 3 neutrals, 1 blue and 3 status colours. A type ramp ladder.

### Slide 3 · Components
- One selection control: the iOS Segmented style for ≤3 options and a single "Range" menu button (calendar icon + label) for more. No wrap chips.
- Status line: icon, sentence and relative time, used on every screen.
- Stat row: a label left and a value right in an inset grouped list. Replaces the half-empty tiles.
- Hero metric: one per screen, 48 pt rounded numerals.
- Bottom tab bar: solid, with content insets so nothing hides under it.

**Visual:** A component sheet: Segmented, Range button, status line, stat row and hero metric, in default, selected and disabled states.

### Slide 4 · Car (home)
- A status line under the car replaces the "Parked" pill and "Updated yesterday".
- Hero: fuel as a horizontal bar with range (531 km) as the big number. The ring goes.
- One grouped list: Odometer 634 km · Battery 12.7 V Healthy · Engine No faults › · Coolant 104 °C Normal · Doors All locked › · Climate.
- Live location: a map thumbnail row with the place name ›.

**Visual:** Everything above the fold on an iPhone 17 Pro. Callout: "7 cards → 1 hero + 1 list".

### Slide 5 · Trips
- Header: Large title "Trips" plus a Range button ("This month ▾") at the right of the title.
- Purpose filter moves into the same menu (All / Personal / Business). This frees about 120 pt.
- Hero: 191 km · 7 h 22 min · 13 trips on one line. The delta shows only when the previous period has data.
- Economy, Fuel cost and Driving collapse into a 3-column stat strip.
- The day-grouped trip list starts above the fold.

**Visual:** The before/after of the filter area, annotated "2 rows → 1 button".

### Slide 6 · Trip detail
- The map is the hero, edge to edge, 280 pt tall.
- Title only in the content (two lines allowed). The nav bar shows the date.
- Score shown as "70 · Good" with a 3-band bar (0–59 / 60–79 / 80+).
- The Personal / Business tag moves to a row in the Details list, as "Purpose: Personal ›".

**Visual:** The map with start and end pins. The stat list below it. Callout on the purpose row.

### Slide 7 · Driving alerts
- One Segmented control: Safety / Speed / Engine. The 9 chips go.
- Grouped runs show a count badge "×6" and a chevron, with no instruction text.
- Severity colour: red only for sudden brake and impact, amber for speeding and sharp turns, grey for engine on/off.

**Visual:** The list with three severities visible. Callout: "9 chips → 3 segments".

### Slide 8 · Garage
- Split into a car card (name, colour, VIN, registration with an "Add" link) and sections: Reminders, Service, Notifications, Data, Account.
- Diagnostics and test notification move to a "Support" section at the bottom.
- "Mark service done" becomes a tinted button.

**Visual:** A tidy iOS Settings-style page, with the car card at the top.

### Slide 9 · Before / after: Trips
- Before: purpose Segmented + 5 range pills + a "This month" card title. Three ways to say the same period. First trip at y ≈ 2200 px.
- After: one Range button in the header, a hero line and a 3-up stat strip. First trip at y ≈ 1000 px.

**Visual:** Two phones side by side. A red overlay on the redundant elements in "before".

### Slide 10 · Trade-offs
- Cost: about 3–4 days. It reuses the current theme tokens and replaces Card grids with grouped lists.
- Risk: it can feel plain. Mitigation: keep the drawn car as the one expressive element.
- Risk: the menu-based Range hides options behind a tap. The current label always shows the choice.
- The cluster screen stays dark as a deliberate "drive mode", restyled to share type and numerals.

---

### Direction B: "Cockpit"

### Slide 1 · Cockpit
- Thesis: the app is the car's second instrument panel. Dense, dark and numbers-first.
- Serves: the enthusiast who wants RPM, coolant, events and trends on one screen.
- Unifies the app with the existing cluster screen.

**Visual:** A near-black canvas, a Lava Blue glow under the car, and white tabular numerals.

### Slide 2 · System
- Type: SF Pro Display. Numerals SF Mono for live values. Labels uppercase 11 pt tracking +0.6.
- Colour: background #0B0C0E, surface #16181C, hairlines #2A2D33. Accent is Lava Blue #2E6BD1 for selection. Red #FF453A is reserved for warnings.
- Spacing: an 8 pt grid with denser 12 pt card padding.
- Motion: needles and bars animate at 60 fps. Static elements stay still.

**Visual:** Dark swatches, a mono numeral sample "634 km".

### Slide 3 · Components
- Gauge (arc), linear meter (C–H, E–F), readout block (LABEL / value / unit).
- A Segmented control with a glow underline in place of the fill.
- Compact list rows of 44 pt with right-aligned mono values.
- A tab bar that is solid black with an accent dot under the active tab.

**Visual:** A cluster-style component sheet.

### Slide 4 · Car (home)
- Top: the car on a dark stage with a status ticker ("PARKED · 23:27 YESTERDAY").
- Middle: fuel and coolant linear meters, side by side.
- Bottom: a 4-up readout grid (ODO, BATTERY, ENGINE, DOORS).
- A cluster shortcut as a full-width button, "Open drive view".

**Visual:** A dashboard-like single screen, no scroll.

### Slide 5 · Trips
- A monthly distance bar chart at the top, tappable by week.
- Range as a compact Segmented control with 4 options, plus a calendar icon button.
- A dense table: time · route · km · min · score, one line per trip.

**Visual:** A table with zebra hairlines. Callout on the score column colour-coding.

### Slide 6 · Trip detail
- A dark map style with a glowing route.
- A speed-over-time sparkline under the map, with event markers.
- Readouts: MAX, AVG, IDLE, EVENTS.
- Purpose stays as a small toggle in the header.

**Visual:** The map, a sparkline with red ticks, and a 4-up readout.

### Slide 7 · Driving alerts
- A timeline with icons on a vertical rail, coloured by severity.
- Filter as a single "Type ▾" menu.

**Visual:** A rail timeline on black.

### Slide 8 · Garage
- The same structure as A, dark styled, with mono values.

**Visual:** A dark settings list.

### Slide 9 · Before / after: Trips
- Before: card stack.
- After: chart + table. 13 trips visible without scrolling.

**Visual:** Two phones, with a callout on information density (+3.5× rows).

### Slide 10 · Trade-offs
- Cost: about 1.5–2 weeks. It needs a dark map style, chart restyling and a new theme in both modes.
- Risk: the user chose the current light look earlier and rejected "Night Drive". This direction contradicts that choice.
- Risk: dense tables shrink tap targets. They need care to keep 44 pt rows.
- Benefit: the cluster stops being an outlier.

---

### Direction C: "Drive Journal"

### Slide 1 · Drive Journal
- Thesis: the car's life as a story. Trips, parking, fill-ups and alerts form one timeline.
- Serves: the owner who asks "what happened with my car?" more than "what is its state?"

**Visual:** A soft off-white canvas with a vertical timeline. Day headers read "Thursday · 61 km · 2 trips".

### Slide 2 · System
- Type: SF Pro with New York (serif) for day headers to give a journal feel.
- Colour: warm neutral background #F7F5F2, ink #1C1C1E, Lava Blue as the only accent. Event colours are soft (red-100 / amber-100 backgrounds with dark text) to stay AA compliant.
- Spacing: a generous 8 · 16 · 24 · 40.
- Motion: the timeline items fade in on scroll.

**Visual:** A warm palette card, a serif header sample.

### Slide 3 · Components
- Timeline item (icon · title · meta · optional map thumbnail).
- A day summary header.
- A "story card" for highlights (longest trip, best economy).
- Filter as a horizontally scrolling chip bar, single row, sticky.

**Visual:** Timeline atoms.

### Slide 4 · Car (home)
- Top: the car with a status sentence.
- "Today so far" story card.
- The latest 3 timeline items (parked at, last trip, last alert), then "See all".

**Visual:** A short home that feeds into the journal.

### Slide 5 · Trips → Journal
- One merged feed: trips, parkings and alerts in time order, with a sticky chip bar (All / Trips / Parking / Alerts / Logbook) and a range chip.
- Month totals live in a collapsible header.

**Visual:** A feed with mixed item types. Callout: "Parking history, Trips and Alerts become one view".

### Slide 6 · Trip detail
- A story layout: map, then a narrative row ("You drove 61 km in 1 h 32 min, with 2 sudden brakes").
- Purpose as a chip in the header.

**Visual:** A map with a narrative paragraph under it.

### Slide 7 · Driving alerts
- They live inside the journal, filtered by the Alerts chip.

**Visual:** The journal filtered to alerts.

### Slide 8 · Garage
- The same as A, warm styled.

**Visual:** A warm settings list.

### Slide 9 · Before / after: Trips
- Before: card stack plus separate Alerts and Parking screens.
- After: one feed, with one filter row.

**Visual:** Three old screens flowing into one new screen.

### Slide 10 · Trade-offs
- Cost: about 2 weeks. It changes the IA (it merges three screens) and needs a feed data source over trips, events and parking.
- Risk: the user loses dedicated screens they already know. Totals become less visible.
- Risk: the serif and warm palette are a large tonal shift from the current look.
- Benefit: the strongest "what happened" story. It fits the way the user checks trips against MySkoda.

---

## 4. Comparison matrix

| | A · Calm Instrument | B · Cockpit | C · Drive Journal |
|---|---|---|---|
| Learnability | 5 | 3 | 4 |
| Aesthetic appeal | 4 | 5 | 4 |
| Accessibility (AA) | 5 | 3 | 4 |
| Implementation effort (5 = least) | 5 | 2 | 2 |
| Fit with the look the user chose | 5 | 1 | 3 |
| Scalability (new features) | 4 | 3 | 5 |
| **Total** | **28** | **17** | **22** |

---

## 5. Recommendation

The designer recommends **A · Calm Instrument**. It fixes every major finding (filter overload, dead tiles, the duplicate Alerts names, the unclear freshness) while keeping the light look the user already chose, and it ships in days rather than weeks.

Worth borrowing:
- From **B**: tabular mono numerals for live values, and restyling the cluster to share A's type so drive mode stops being an outlier.
- From **C**: the day summary header ("Thursday · 61 km · 2 trips") on the Trips list, and a narrative row on trip detail.

---

## 6. Optional improvements (requires product approval)

- **Requires product approval:** Hide "Device removed" and "Route deviation" for eSIM cars, which have no device to remove.
- **Requires product approval:** Rename the Trips bell to "Driving events" and keep "Alerts" only for notification settings.
- **Requires product approval:** Default Insights to the last 7 days rather than this calendar week, so Mondays aren't empty.
- **Requires product approval:** Hide the period delta when the previous period has no data.
- **Requires product approval:** Reverse-geocode the newest parking spot, as is done for older ones.
- **Requires product approval:** Add a visible "Notes" and "Delete" path (swipe actions) next to touch-and-hold.
- **Requires product approval:** Let the user enter a registration number from the empty Garage field.
- **Requires product approval:** Show coolant normal range bands (for example, 80–105 °C) on the Car screen.
- **Requires product approval:** Merge Parking history, Trips and Driving events into one journal (Direction C's core idea).
