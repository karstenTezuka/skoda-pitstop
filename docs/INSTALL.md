# Installing Pitstop

This guide is for people who want to **use** Pitstop on their phone. To work on the code, see [SETUP.md](SETUP.md).

Pitstop isn't on the App Store or Google Play. You install it yourself, which takes about 15–30 minutes the first
time.

## Before you start

You need:

- A **Volkswagen India car with Connect / Connect Plus**, linked to your **My Volkswagen (India)** account, and the
  phone number on that account (VW texts a sign-in code to it).
- **iPhone:** a Mac with Xcode 26 or later, a USB cable and an Apple ID (free is fine). Pitstop is built and tested
  on iOS 26.
- **Android:** Android 7.0 or later.

> Pitstop is **unofficial** and isn't made or supported by Volkswagen. It signs in to VW's service the same way the
> official app does, using only your own account. That may be against VW's terms, and the app can stop working if VW
> changes its service.

## Android

### Option A: install a ready-made APK

If the [Releases](https://github.com/devtejot/pitstop/releases) page has an APK attached (if it doesn't yet, use
Option B):

1. On your phone, open the Releases page and download the `.apk` file from the latest release.
2. Open the downloaded file. If Android asks, allow your browser or Files app to **install unknown apps**.
3. Tap **Install**, then **Open**.

Only install APKs from this repository's Releases page.

### Option B: build your own APK in the cloud

No Android Studio needed; this uses a free [Expo](https://expo.dev/signup) account.

1. Install [Node.js 22](https://nodejs.org) and [git](https://git-scm.com) on your computer.
2. Download the code and its keys:

   ```bash
   git clone https://github.com/devtejot/pitstop.git
   cd pitstop
   npm install
   cp .env.example .env.local
   node scripts/fetch-vw-keys.mjs
   ```

3. Open `.env.local` and set `PITSTOP_BUNDLE_ID` to your own id, such as `com.yourname.pitstop`.
4. Sign in to Expo and copy your settings to it (the keys are marked secret):

   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   Then follow [SETUP.md › Cloud builds](SETUP.md#cloud-builds-eas) to add the three variables.
5. Start the build:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

6. When it finishes (about 15 minutes), open the link or QR code it prints on your phone, download the APK and
   install it as in Option A.

### Option C: build on your computer

With [Android Studio](https://developer.android.com/studio) installed, connect the phone with USB debugging on, do
steps 1–3 of Option B, then run `npm run android:release`.

## iPhone

iPhone apps you build yourself are installed from a Mac.

1. Install [Xcode](https://apps.apple.com/app/xcode/id497799835) from the Mac App Store and open it once so it
   finishes setting up. Sign in under *Xcode › Settings › Accounts* with your Apple ID.
2. Install [Node.js 22](https://nodejs.org), then download the code and its keys:

   ```bash
   git clone https://github.com/devtejot/pitstop.git
   cd pitstop
   npm install
   cp .env.example .env.local
   node scripts/fetch-vw-keys.mjs
   ```

3. Open `.env.local` and set:
   - `PITSTOP_BUNDLE_ID`: your own id, such as `com.yourname.pitstop`.
   - `APPLE_TEAM_ID`: the team id shown under *Xcode › Settings › Accounts* (select your Apple ID, then the team).
4. On the iPhone, turn on *Settings › Privacy & Security › Developer Mode* and restart when asked.
5. Connect the iPhone to the Mac with a cable, unlock it and tap **Trust**.
6. Build and install (the first build takes 10–15 minutes):

   ```bash
   npm run ios:release
   ```

7. The first time, iOS blocks the app. Go to *Settings › General › VPN & Device Management*, tap your Apple ID and
   tap **Trust**.

**Free Apple ID:** the app stops opening after 7 days. Connect the phone and run `npm run ios:release` again; your
data is kept. A paid Apple Developer account (US$99 a year) removes the limit.

## First run

> Development builds open with **demo data** turned on. To use your own car, turn off *Garage › Demo data* first.
> Release builds (APKs and `npm run ios:release`) have no demo data.

1. **Sign in.** Enter the phone number on your My Volkswagen account, then the code VW texts you.
2. **Wait for your car to load.** The first sync can take a minute.
3. **Allow notifications** when asked. To check they work: *Garage › Alert notifications › Send a test
   notification*.
4. **Check your car's details** in Garage: tank size, fuel price and last service. Insurance, PUC and warranty dates
   come from your VW account.
5. **Optional:** in *Garage › Geofences & time alerts*, add a geofence (alerts when the car leaves a place) or a time
   fence (alerts when the car is driven during, say, the night). Set your speeding limit in *Garage › Alert
   notifications*.

See [FEATURES.md](FEATURES.md) for everything the app does.

## Updating

- **Android:** install the newer APK over the old one. Your data is kept as long as `PITSTOP_BUNDLE_ID` is the same.
- **iPhone:** `git pull`, `npm install`, then `npm run ios:release`.

## Removing

Deleting the app removes all its data. To clear the car's data but keep the app, use *Garage › Delete all car
history* (trips, events and car profile; the logbook stays), then *Sign out*.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| *Signing in isn't available in this build* | The VW keys were missing when the app was built. Run `node scripts/fetch-vw-keys.mjs` (or add them to EAS) and build again. |
| Sign-in fails or says "try later" | VW limits sign-ins. Wait a while and try once more; don't retry repeatedly. |
| "Untrusted Developer" (iPhone) | *Settings › General › VPN & Device Management*, tap your Apple ID, **Trust**. |
| App won't open after a week (iPhone) | The free signature expired. Run `npm run ios:release` again. |
| "App not installed" (Android) | An app with the same id but a different signature is installed. Uninstall it first (this deletes its data). |
| No maps on Android | Set `GOOGLE_MAPS_API_KEY` in `.env.local` (see [SETUP.md](SETUP.md)) and rebuild. |
| No car picture | Volkswagen doesn't publish one for your model, or moved it. |
| Alerts arrive late | Alerts come with each sync. Open the app, and allow background refresh for it in the phone's settings. |
| Car data stops updating | VW may have changed its service. *Garage › Cloud diagnostics* shows what failed; please [open an issue](https://github.com/devtejot/pitstop/issues). |

Still stuck? [Open an issue](https://github.com/devtejot/pitstop/issues/new/choose). Never paste your VIN, phone number, location or codes into it.
