# Developer setup

How to build, run and work on Pitstop. To just install the app, see [INSTALL.md](INSTALL.md).

## Stack

- [Expo](https://expo.dev) SDK 58, React Native 0.88, TypeScript (strict), [Expo Router](https://docs.expo.dev/router/introduction/)
- State: zustand. Storage: expo-sqlite (SQLite) and expo-secure-store
- Native UI: SF Symbols / Material Symbols, native tabs, expo-maps (Apple Maps on iOS, Google Maps on Android)
- Small local native modules in Swift and Kotlin (`modules/`) for road routes and place names
- Tests: Jest (`jest-expo`); lint: ESLint (`eslint-config-expo`)

## Requirements

| | |
| --- | --- |
| All | Node.js 22, git |
| iOS | macOS, Xcode 26+, an iPhone (tested on iOS 26) or the iOS Simulator, an Apple ID |
| Android | Android Studio with the Android SDK and JDK 17, or a free Expo account for cloud builds; a phone on Android 7.0+ |
| Data | A My Volkswagen (India) account with a linked car, or development builds' demo data |

## 1. Get the code

```bash
git clone https://github.com/devtejot/pitstop.git
cd pitstop
npm install
```

## 2. Configure

```bash
cp .env.example .env.local
node scripts/fetch-vw-keys.mjs
```

`fetch-vw-keys.mjs` downloads the two client keys VW India's service expects from the open-source
[OpenVW](https://github.com/biswatma/openvw) project and writes them into `.env.local` without printing them.
`.env.local` is git-ignored; never commit it.

| Variable | Needed for | What it is |
| --- | --- | --- |
| `PITSTOP_BUNDLE_ID` | All builds | Your own reverse-domain app id, such as `com.yourname.pitstop`. Keep it stable: changing it installs a separate app and loses on-phone data. |
| `APPLE_TEAM_ID` | iOS on a device | Your team id from *Xcode › Settings › Accounts*. |
| `GOOGLE_MAPS_API_KEY` | Android maps | A *Maps SDK for Android* key from the Google Cloud console. Without it Android shows no maps. |
| `EXPO_PUBLIC_VW_KEY_DATA`, `EXPO_PUBLIC_VW_KEY_REQUEST` | Signing in | Written by `fetch-vw-keys.mjs`. Without them builds show *Signing in isn't available in this build*. |
| `EAS_PROJECT_ID` | Cloud builds | Your EAS project id, from `npx eas-cli@latest init` or the project page on expo.dev. |

All of these are read by [`app.config.ts`](../app.config.ts).

## 3. Run a development build

Pitstop uses native modules, so it runs in a development build, not Expo Go.

```bash
npm run ios            # iOS Simulator
npm run ios:device     # a connected iPhone
npm run android        # Android emulator or a connected device
npm start              # Metro only, once a development build is installed
```

No VW account? On the sign-in screen of a development build, tap **Development build: explore with demo data** for a
sample car, trips and logbook with a simulated drive. Release builds never include demo data.

## 4. Release builds

| Target | Command |
| --- | --- |
| iPhone, standalone (no Metro) | `npm run ios:release` |
| Android, on a connected device | `npm run android:release` |
| Android APK in the cloud | `npx eas-cli@latest build --platform android --profile preview` |
| Store builds in the cloud | `npx eas-cli@latest build --platform all --profile production` |

With a free Apple ID, iOS installs expire after 7 days; run `npm run ios:release` again.

### Cloud builds (EAS)

`.env.local` isn't uploaded to EAS, so add the variables there once. `eas.json` reads the `preview` and `production`
environments.

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # then put the printed project id in .env.local as EAS_PROJECT_ID

npx eas-cli@latest env:create --name EXPO_PUBLIC_VW_KEY_DATA --value "…" \
  --environment preview --environment production --visibility sensitive
npx eas-cli@latest env:create --name EXPO_PUBLIC_VW_KEY_REQUEST --value "…" \
  --environment preview --environment production --visibility sensitive
npx eas-cli@latest env:create --name PITSTOP_BUNDLE_ID --value "com.yourname.pitstop" \
  --environment preview --environment production
```

Copy the two key values from your `.env.local`. Add `GOOGLE_MAPS_API_KEY` the same way for maps on Android.

## 5. Check your work

```bash
npm run check          # lint + typecheck + tests; run before every commit
```

Individually: `npm run lint`, `npm run typecheck`, `npm test` (one file: `npm test -- src/domain/fuel.test.ts`).

## Project layout

| Folder | What's there |
| --- | --- |
| `src/app/` | Screens only (Expo Router): `(tabs)/car`, `trips`, `logbook`, `garage`, plus sign-in and modals |
| `src/cloud/` | VW India client: sign-in, encryption, telemetry, trips, events, live feed |
| `src/sources/` | Data sources: the VW cloud source and the demo (mock) source |
| `src/hub/` | Stores and hooks that feed the screens |
| `src/drive/` | Driving-now controller (live cluster and live feed while the engine runs) |
| `src/domain/` | Pure TypeScript logic, unit-tested: vehicles, trips, fuel, costs, reminders, alerts, fences, money |
| `src/db/` | SQLite schema, migrations and repositories |
| `src/notify/` | Notifications and background sync |
| `src/ui/` | Shared components: cards, lists, cluster, maps, icons, theme |
| `src/model/` | Shared types (`VehicleSample`, `Trip`, `FuelFill`, …) |
| `src/config/` | Feature switches (`features.ts`) |
| `modules/` | Local native modules (Swift and Kotlin) |
| `plugins/` | Expo config plugins (Android keep rules) |
| `targets/`, `src/widgets/` | iOS widgets and Live Activity, switched off |
| `scripts/` | `fetch-vw-keys.mjs`, icon generator |
| `docs/adr/` | Architecture decision records |

## Architecture rules

- Data flows one way: **sources → hub → hooks → screens**. Screens never call native modules directly.
- Every displayed value carries a timestamp and a kind (`measured`, `estimated`, `entered`, `imported`), and
  non-measured values show a marker.
- SI units internally (km, L, km/h). Money is integer paise (`src/domain/money.ts`).
- Model-specific facts (tank, engine, gear ratios, redline) live in `src/domain/vehicle.ts`, never in screens.
- Icons go through `src/ui/icon.tsx`; maps through `src/ui/map-view.tsx`; colours through `src/ui/theme.ts`.
- `ios/` and `android/` are generated by `npx expo prebuild`. Configure native behaviour in `app.config.ts` and
  config plugins; never edit those folders by hand.
- Add packages with `npx expo install <package>`, and discuss new runtime dependencies in an issue first.

Design decisions and their reasons are in [docs/adr/](adr/).

## Working with VW's service

- Use only **your own** account. Never commit `.env.local`, session tokens or captured responses.
- Test fixtures are synthetic. Never paste a real VIN, phone number, location or odometer reading into tests, issues
  or pull requests.
- Don't automate sign-in codes, and respect `429` responses and their `Retry-After`.
- *Garage › Cloud diagnostics* shows recent responses with personal data masked, for debugging.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Build fails after pulling | `npm install`, then `npx expo prebuild --clean`. |
| iOS install hangs at "Connecting to" the iPhone | Unlock the phone and keep it awake; or install the built app with `xcrun devicectl device install app --device <id> <path to Pitstop.app>`. |
| Android release crashes on launch | Check `adb logcat`. R8 keep rules live in `plugins/with-android-keep-rules.js`. |
| Metro can't find a module | `npx expo start --clear`. |
| *Signing in isn't available in this build* | The VW keys weren't set at build time. See step 2, or EAS variables for cloud builds. |
