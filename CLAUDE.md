@AGENTS.md

# Pitstop

Open-source companion app for Volkswagen India connected cars (Virtus, Taigun, Tiguan, …), on iOS and Android.
Expo (React Native) + TypeScript strict. Fully on-device: no backend, no accounts,
no analytics. Scope and decisions: `docs/`.

## Commands

- Install a package: `npx expo install <pkg>` (dev-only: `npx expo install -- --save-dev <pkg>`)
- Dev server: `npm start`
- Run on iPhone (dev build): `npm run ios:device`; Android device/emulator: `npm run android`
- Install the standalone app on iPhone (Release): `npm run ios:release` (re-run weekly with free signing)
- Lint / typecheck / test: `npm run lint`, `npm run typecheck`, `npm test`
- All three: `npm run check` — run before calling a task done

## Layout

- `src/app/` — Expo Router screens only
- `src/model/` — shared types (VehicleSample, Trip, FuelFill, …)
- `src/cloud/` — VW India client (sign-in, crypto, telemetry, trips, events, SignalR live feed)
- `src/sources/` (cloud + demo mock), `src/hub/` — data sources and the stores/hooks they feed
- `src/drive/` — Driving-now controller
- `src/domain/` — pure TS logic (trips, fuel, reminders, money); unit-tested
- `src/db/` — expo-sqlite schema, migrations, repository (no ORM, ADR 0003)
- `modules/` — local Expo native modules (Swift for iOS, Kotlin for Android)
- `targets/` — widget + Live Activity targets (`@bacons/apple-targets`)
- `docs/adr/` (decisions)

## Rules

- Data flows one way: sources → hub → hooks → screens. Screens never call native modules directly.
- Every displayed value carries `ts` and `kind` (`measured` / `estimated` / `entered` / `imported`); estimated and imported values get a visible marker.
- SI units internally (km, L, km/h). Money as integer paise (`src/domain/money.ts`).
- Keep Swift/Kotlin small: native code emits events and takes commands; logic lives in TS.
- No VW logos, typefaces or brand assets in the repo. No secrets in the repo. Car photos are loaded at runtime
  from VW's CDN (`src/ui/car-photos.ts`) and never committed; models without one show no picture.
- Model-specific facts (body, tank, engine, gear ratios, redline) live in `src/domain/vehicle.ts`, never in screens.
- Icons go through `src/ui/icon.tsx` (SF Symbol + Material Symbol), maps through `src/ui/map-view.tsx`.
- Personal config (bundle id, Apple team, Maps key) comes from env vars read by `app.config.ts`.
- VW cloud access (ADR 0002): each user's own account only; never commit `.env.local`, tokens, or captured responses
  (VIN, phone, coordinates, odometer); test fixtures are synthetic. No automated OTP retries; respect 429 `Retry-After`.
- Ask before adding a runtime dependency.
