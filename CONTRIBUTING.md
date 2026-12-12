# Contributing to Pitstop

Thanks for helping. Bug reports, support for more cars and fixes are all welcome.

## Ground rules

- **Never share personal car data.** No real VIN, phone number, location, odometer reading, session token or captured
  VW response in issues, pull requests, tests or screenshots. Test fixtures are synthetic.
- **Use only your own VW account** when testing. Don't automate sign-in codes, and respect VW's rate limits.
- **No Volkswagen logos, typefaces or brand assets** in the repository. Car photos load from VW's website at runtime.
- **No secrets** in the repository. `.env.local` stays on your machine.
- **Ask before adding a runtime dependency**: open an issue first.

## Reporting a bug

[Open a bug report](https://github.com/devtejot/pitstop/issues/new/choose) with:

- your phone and OS version, and whether you built the app yourself or installed an APK
- your car model (no VIN)
- what you did, what you expected and what happened
- for sync problems, what *Garage › Cloud diagnostics* shows, after checking nothing personal is visible

## Adding or improving a car

Most model support is data, not code:

| What | Where |
| --- | --- |
| Model, tank size, engine, gear ratios, redline | [`src/domain/vehicle.ts`](src/domain/vehicle.ts) and its tests |
| Car photo link (VW's public website only) | [`src/ui/car-photos.ts`](src/ui/car-photos.ts) |
| Warning light guide entries | [`src/domain/warning-guide.ts`](src/domain/warning-guide.ts) |

Please say where each value comes from (owner's manual, VW India website, spec sheet).

## Making a change

1. Set up the project: [docs/SETUP.md](docs/SETUP.md).
2. Create a branch from `main`.
3. Follow the architecture rules in [SETUP.md](docs/SETUP.md#architecture-rules). Put logic in `src/domain/` with unit
   tests, and keep screens thin.
4. Run `npm run check` (lint, typecheck and tests). It must pass.
5. For UI changes, test in light and dark mode, on iOS and Android if you can, and attach screenshots using demo data.
6. Open a pull request describing what changed and why.

For a significant design decision, add an ADR to [`docs/adr/`](docs/adr/) following the existing ones.

## Style

- TypeScript strict; no `any` without a comment explaining why.
- Match existing file structure and naming.
- UI text: sentence case, plain words, no exclamation marks.
- Commits: short imperative subject, optionally prefixed (`feat:`, `fix:`, `docs:`).

## Code of conduct

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
