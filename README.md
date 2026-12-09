# Classified Burger — online ordering (version 1)

One link for customers to order, and a private dashboard for the kitchen.

- **Customer link** (`/`): the menu, item customization (Fries & Co builder, The Chick extras), cart with add-on suggestions, delivery or pickup, cash payment, and a live order status page.
- **Kitchen dashboard** (`/kitchen`): PIN-protected. New orders appear with a sound alert; staff accept them and move them to "out for delivery" or "ready". Staff can also mark items sold out and open or close the shop.
- **WhatsApp**: after ordering, the customer taps one button that opens WhatsApp with the full order already written, addressed to the restaurant's number.

Screenshots are in `docs/screenshots/`.

## Settings you need to fill in

| What | Where | Notes |
|---|---|---|
| Restaurant WhatsApp number | `whatsappNumber` in `config.json`, or the `WHATSAPP_NUMBER` environment variable | International format, digits only, for example `96170123456`. Until it is set, orders only reach the dashboard. |
| Kitchen PIN | `ADMIN_PIN` environment variable | If it is not set, a random PIN is printed when the server starts. |
| Delivery fee | `deliveryFee` in `config.json` | Currently `0`, with a note that the fee is confirmed on WhatsApp. |
| Minimum order, pickup on/off, time zone | `config.json` | The time zone decides when "today's sales" resets. |
| Menu, prices, options | `menu.json` | Restart the server after editing. |

## Run it

Needs Node.js 20 or newer. There is nothing to install.

```bash
ADMIN_PIN=your-pin npm start
```

Then open `http://localhost:3000` (customer) and `http://localhost:3000/kitchen` (kitchen).

Run the tests with `npm test`.

## Put it online

Any host that runs a Node.js server and offers a persistent disk works (for example Railway, Render or Fly.io):

1. Connect this repository; the start command is `npm start`.
2. Add a persistent disk and set `DATA_DIR` to its mount path. Orders are stored there in `store.json`; without a persistent disk they are lost on every redeploy.
3. Set `ADMIN_PIN`, `WHATSAPP_NUMBER` and `TRUST_PROXY=1`.
4. Put the public address in the Instagram bio.

## Not in version 1

Online card payment, delivery zones with automatic fees, the WhatsApp Business API (automatic messages), item photos, menu editing from the dashboard, loyalty and promo codes.

## Also in this repository

`addadi/` is a separate project: Addadi (عدّادي), a generator bill checker for households in Lebanon. See `addadi/README.md`.
