# Arcade leaderboard (Cloudflare Worker + D1)

Everything is set up in the Cloudflare dashboard, with no command line.

1. **Create the Worker.** Workers & Pages -> Create -> Start with Hello World. Name it `mambo-arcade`, then Deploy.
2. **Create the database.** Storage & Databases -> D1 SQL database -> Create. Name it `mambo-arcade-db`. Open its Console tab, paste the contents of `schema.sql`, and run it.
3. **Connect them.** Open the Worker -> Settings -> Bindings -> Add -> D1 database. Variable name `DB`, choose `mambo-arcade-db`.
4. **Set the allowed site.** Same Settings page -> Variables and Secrets -> Add. Name `ALLOWED_ORIGIN`, value `https://ericarieldelapaz.github.io` (no trailing slash, no path).
5. **Add the code.** Worker -> Edit code. Replace everything with `src/index.js`, then Deploy.
6. **Turn it on in the site.** Copy the Worker address (it looks like `https://mambo-arcade.<your-name>.workers.dev`) into `ARCADE_API` at the top of `site-src/arcade.js`.

Check it by opening `<worker address>/scores?game=hex-hunter&board=timed` in a browser. It should show `[]`.
