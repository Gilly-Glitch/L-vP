# Lambwath vs Pelican — TV live display

The phone/tablet remains the scoring controller. The TV opens `tv.html` as a separate viewer and receives score updates through a small Cloudflare Worker relay. Devices may be on different Wi-Fi networks, provided both have internet access.

## What is implemented

- Full-screen branded welcome screen between matches.
- Large live scores, team names, match/leg details and player names.
- Accurate turn indicator: Singles identifies the player; Doubles and team modes identify the side/team whose turn it is, without guessing an individual thrower.
- Scoring page publishes after state saves, including score corrections/undo.
- Publishing is optional; local scoring and match history continue if sync is unavailable.
- Match-complete winner display and score-change animations.
- Optional TV darts caller using the browser's built-in speech engine: game-on, scoring calls, 180s and game-shot announcements. It costs nothing and uses no external voice service.
- TV warns when the last published snapshot is more than 15 seconds old, so a frozen score is not mistaken for a live signal.

## Cloudflare deployment

1. In Cloudflare, create a Workers KV namespace named `LVP_STATE`.
2. Copy its namespace ID into the `id` field in `wrangler.toml`.
3. Install Wrangler and log in: `npm install -g wrangler`, then `wrangler login`.
4. From the repository root, set a long random secret: `wrangler secret put PUBLISH_TOKEN`.
5. Deploy: `wrangler deploy`.

The Worker URL will be shown after deployment. The KV binding name must remain exactly `LVP_STATE`.

## Connect the scoring device

In the Lambwath vs Pelican app, open Settings and enter:
- **Cloudflare Worker URL:** the deployed Worker URL (for example, `https://lambwath-vs-pelican-display.<account>.workers.dev`).
- **Publish token:** the exact value used for `PUBLISH_TOKEN`.

Save the settings. The app will publish the current state and future changes.

## Host the TV viewer with Cloudflare Pages

Cloudflare Pages supports private GitHub repositories. To publish only the TV screen (and not the scoring app or other repository files):

1. In Cloudflare, open **Workers & Pages** and create a **Pages** application using **Import an existing Git repository**.
2. Authorize the Cloudflare Pages GitHub app for the `Gilly-Glitch/L-vP` repository if prompted.
3. Select the `feature/tv-live-display` branch as the production branch. This keeps the live `main` branch untouched.
4. Use these build settings:
   - Framework preset: **None**
   - Build command: `mkdir -p dist && cp tv.html dist/tv.html`
   - Build output directory: `dist`
   - Root directory: `/` (repository root)
5. Save and deploy. The generated Pages address will host the viewer at `/tv.html`.

The build copies only `tv.html` into the published `dist` folder; the rest of the repository is not included in the Pages site.

## Open the TV viewer

On the TV browser, open:

`https://YOUR-PAGES-SITE.pages.dev/tv.html?api=https://YOUR-WORKER.workers.dev&room=lambwath-vs-pelican`

The TV does not need the publish token. It only reads the latest room snapshot. Keep the token private; it protects publishing, not public viewing of the read-only display endpoint.

## TV caller voice

On the TV, select **Enable caller** once using the remote. The viewer then uses the best available English/UK voice supplied by that browser or device and announces scoring changes, 180s and game shots. Select the button again to mute. This is built into the browser and does not use a paid AI voice API or create a usage charge. Voice quality and availability depend on the TV browser's installed voices; test it on the actual TV before relying on it.

## Cost and current test status

This design uses Cloudflare Workers and KV, which have free allowances but are subject to Cloudflare's current limits and pricing. It is not yet confirmed end-to-end: the Worker still needs to be deployed and the phone-to-TV connection tested. No production app branch has been changed.
