[README (20).md](https://github.com/user-attachments/files/35630717/README.20.md)
# Biblical Civilization (bible-civ)

Learn Bible history and world history by building a community through the ages.
Phase 1: **Genesis: The First Settlement**.

## Version 0.2.0 — Step 2: the river valley map

- Each player gets their own 40×40 river valley, made once and saved in the database
- Forest to the north, farmland to the south, the river on the east, hills and stone to the west
- Tilted 2.5D (isometric) view with raised hills
- Drag to move; zoom with the mouse wheel, pinch, or the + and − buttons; ⌂ returns to the family camp
- Tap or click any spot to see its ground (river, fertile soil, grassland, hills, stony ground) and what's on it (trees, olive trees, bushes, rocks)
- Rename your settlement
- Fix: the server no longer fails to start when a child account exists

## Version 0.1.0 — Step 1: accounts

- Sign up (13 and older), log in with username or email, log out
- Parents add child accounts (under 13) under **Family**: no email needed, parent can reset the password or remove the account
- Friend code for every player (used in Step 7 for friends and visiting)
- Settings: name, Ranch or Dark look, KJV or WEB Bible text, backup email, change password
- Forgot password: emails a 1-hour reset link to the main and backup email
- Support access codes: the owner (or a child's parent) makes a one-time code; the admin needs it to open the account, and can then set a temporary password
- The admin is whoever signs up with `ADMIN_EMAIL`

## Files

| File | What it does |
| --- | --- |
| `package.json` | App name, start command, libraries |
| `server.js` | The server and all account routes |
| `db.js` | Database connection; creates the tables on first start |
| `mapgen.js` | Makes each player's river valley map |
| `public/index.html` | The screens |
| `public/style.css` | Ranch and Dark looks; works on phone, tablet and PC |
| `public/app.js` | Screen logic |
| `public/map.js` | Draws the 2.5D map; pan, zoom and tap |

## Render settings

Web Service: build `npm install`, start `npm start`.

| Environment variable | Value |
| --- | --- |
| `DATABASE_URL` | Internal Database URL of `bible-civ-db` |
| `SESSION_SECRET` | Click **Generate** |
| `ADMIN_EMAIL` | The email you'll sign up with |
| `APP_URL` | `https://bible-civ.onrender.com` (your service's address) |
| `NODE_ENV` | `production` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Optional. For password-reset emails. Without them, reset links are written to the Render log. |

## Coming next

Step 3: buildings, wood and stone, and the game clock.
