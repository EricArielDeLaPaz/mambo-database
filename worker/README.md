# Arcade leaderboard (Cloudflare Worker + D1)

Everything is set up in the Cloudflare dashboard, with no command line.

1. **Create the Worker.** Workers & Pages -> Create -> Start with Hello World. Name it `mambo-arcade`, then Deploy.
2. **Create the database.** Storage & Databases -> D1 SQL database -> Create. Name it `mambo-arcade-db`. Open its Console tab, paste the contents of `schema.sql`, and run it.
3. **Connect them.** Open the Worker -> Settings -> Bindings -> Add -> D1 database. Variable name `DB`, choose `mambo-arcade-db`.
4. **Set the allowed site.** Same Settings page -> Variables and Secrets -> Add. Name `ALLOWED_ORIGIN`, value `https://ericarieldelapaz.github.io` (no trailing slash, no path).
5. **Add the code.** Worker -> Edit code. Replace everything with `src/index.js`, then Deploy.
6. **Turn it on in the site.** Copy the Worker address (it looks like `https://mambo-arcade.<your-name>.workers.dev`) into `ARCADE_API` at the top of `site-src/arcade.js`.

Check it by opening `<worker address>/scores?game=hex-hunter&board=timed` in a browser. It should show `[]`.

## Clearing every scoreboard

Open the D1 console and run `reset.sql`. It drops and rebuilds both tables, so all scores and all claimed names are gone. Deploy the new `src/index.js` first (or right after), because the old code expects the old table.

## How scores work

- Each name has one row per game and mode, holding only that name's highest score. The board shows the top 100.
- The site keeps a random device id in the browser. The first device to use a name owns it, and other devices are told to pick another name. Only a hash of the id is stored.
- Clearing browser data gives a device a new id, so it can no longer update its old name. Anyone can still post a made-up score, since scores are not verified.
