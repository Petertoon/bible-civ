[README (21).md](https://github.com/user-attachments/files/35633455/README.21.md)
# Biblical Civilization (bible-civ)

Learn Bible history and world history by building a community through the ages.
Phase 1: **Genesis: The First Settlement**.

## Version 0.3.0 — Step 3: buildings, gathering, the clock

- Game clock: 1 game day = 10 seconds at 1×; speeds pause, 1×, 2×, 4×
- The clock only runs while the game is open (the server keeps time, so it can't be cheated)
- Calendar months follow the Gezer Calendar (ancient Israel, about the 10th century BC); rainy and dry seasons, and the land turns golden in the dry season
- 4 family workers (replaced by real households in Step 5); extra jobs wait their turn
- Gather: cut trees (+5 wood, 2 days), clear brush (+1 wood, 1 day), quarry rocks (+4 stone, 3 days); olive trees are kept for fruit
- Build: family shelter, field, sheep and goat pen, well, storehouse, altar; each has a cost, build time and allowed ground
- While placing, spots where the building can't go are darkened
- Stop work anytime; unfinished buildings give all materials back, finished ones half
- Work underway list and recent events log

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
| `game.js` | Game rules: clock, seasons, buildings, gathering |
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

Step 4: wheat and barley in the fields, sheep and goats in the pens.
