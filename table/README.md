# SOUL table ordering

- `/t/<table>/<code>`: what a customer sees after scanning
- `/kitchen`: the kitchen screen (staff PIN)
- `/qr`: printable cards, one per table (staff PIN)

## Try it on this computer

    npm install
    npm start

`npm run wifi` does the same but lets phones on the same Wi-Fi open it. The staff PIN is in `data/settings.json`.

## Change prices or dishes

Edit `menu.json`, then restart. Prices are whole rupees. The server always uses these prices, whatever the phone sends.

## Put it online

It needs a host that runs Node 20 or newer as **one** always-on process and has a **permanent disk**. Static hosting will not work. Set:

| Setting | What it is |
| --- | --- |
| `PUBLIC_URL` | The final https address, e.g. `https://order.example.com` |
| `HOST` | `0.0.0.0` |
| `TABLES` | Number of tables (20 if not set) |
| `KITCHEN_PIN` | A staff PIN of at least 6 digits |
| `QR_SECRET` | A long random text. **Changing it makes every printed QR card stop working** |
| `DATA_DIR` | A folder on the permanent disk |

Print the cards from `/qr` only after `PUBLIC_URL` is final.

## Check it

`node test.mjs` runs the order system on throwaway data.
