# Addadi (عدّادي): generator bill check for Lebanon

Every month the Ministry of Energy and Water publishes what a private generator ("ishtirak") subscription should cost: a fixed fee by breaker size, plus a price per kilowatt-hour. Most households never see that number next to their own bill.

Addadi puts the two side by side. You enter your subscription size and your consumption (or your two meter readings), and it shows:

- what the bill should be under the official tariff for that month, line by line;
- how far the amount you were charged is from it, in pounds, in percent and in dollars;
- a ready message to send to the generator owner, and a result to share on WhatsApp;
- your bills month after month, kept on your phone only;
- the tariff of the last twelve months, each with a link to its source;
- your rights in plain words, and where to complain (consumer protection hotline 1739).

It is in Arabic and English, built for phones, and works offline once opened. There are no accounts and no server: nothing you type leaves your device.

Addadi is independent and unofficial. The reference is always the ministry's own statement.

| Check | Result | My bills | Tariffs |
|---|---|---|---|
| ![Form](docs/screenshots/check-ar.png) | ![Result](docs/screenshots/result-ar.png) | ![Saved bills](docs/screenshots/bills-ar.png) | ![Tariffs](docs/screenshots/tariffs-ar.png) |

## Run it

Needs Node.js 20 or newer, only for the small local server and the tests. There is nothing to install.

```bash
cd addadi
npm start        # http://127.0.0.1:4173
npm test
```

## Update the tariff each month

The ministry publishes the new tariff in the last days of each month. The app shows a notice to its users when its newest month is out of date.

1. Open the ministry's price table: <https://www.energyandwater.gov.lb/ar/prices?type=2>.
2. In `data/tariffs.json`, add one line at the top of `months`, copying the shape of the line below it:
   - `kwhCity` and `kwhExtended`: the two prices per kilowatt-hour;
   - `fixed5`, `fixed10`, `extraPer5A`: the fixed monthly fees;
   - `diesel20L` and `usdRate`: the diesel price and the dollar rate the ministry used;
   - `areaRule`: `"network"` for the wording used since September 2026, `"density"` for the older one;
   - `publishedOn` and `source`: the date and the page the figures come from.
3. Set `updatedOn` at the top of the file to today's date.
4. Run `npm test`. It checks that no month is missing, that the higher price is the city price plus 10%, and that every month has a source link.

## Where the figures come from

Each month in `data/tariffs.json` links to the page its figures were taken from. All twelve were checked against an official source: the ministry's own price table for ten of them, and a statement from the Prime Minister's office for July and August 2026. The rules on the "Your rights" screen come from the ministry's statement for September 2026, and the complaint channels from the Ministry of Economy and Trade's consumer protection pages.

Two things to know:

- **VAT.** The app uses 11%. The cabinet approved a rise to 12% in February 2026, but it had not entered into force when the data was last updated (9 December 2026). If it does, add `"vatRate": 0.12` to each month it applies to, or change `vatRate` at the top of the file to apply it to every month.
- **Local prices.** Some municipalities set their own generator price. Addadi uses the ministry's tariff only.

## Put it online

The app is a folder of static files, so any static host works (GitHub Pages, Netlify, Cloudflare Pages). All paths are relative, so it can live in a subfolder.

Once it has a public address, you can put that address in `APP_URL` at the top of `js/app.js`. Shared WhatsApp messages then end with a link to it. If you leave it empty, the app uses the address it is opened from.

## How it is built

- `index.html`, `styles.css`, `js/`: the app. Plain JavaScript modules, no build step, no dependencies.
- `js/calc.js`: all the arithmetic, with tests in `test/`.
- `js/i18n.js`: every text, in Arabic and English.
- `data/tariffs.json`: the tariff of each month, with its source.
- `sw.js`, `manifest.webmanifest`, `icons/`: offline use and "add to home screen".
- `fonts/`: IBM Plex Sans Arabic and Reem Kufi, bundled under the SIL Open Font License (`fonts/LICENSE.txt`).

## Not in version 1

The separate rule for three-phase subscriptions (lifts and shared building services), municipal prices, reminders when a new tariff is published, and reporting an overcharge directly to the ministry from the app.
