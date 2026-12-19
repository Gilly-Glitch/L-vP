# Lambwath vs Pelican — TV live display

The phone/tablet remains the scoring controller. The TV opens `tv.html` as a separate viewer and receives score updates through a small Cloudflare Worker relay. Devices may be on different Wi-Fi networks, provided both have internet access.

## What is implemented

- Full-screen branded welcome screen between matches.
- Large live scores, team names, match/leg details and player names.
- Accurate turn indicator: Singles identifies the player; Doubles and team modes identify the side/team whose turn it is, without guessing an individual thrower.
- Scoring page publishes after state saves, including score corrections/undo.
- Publishing is optional; local scoring and match history continue if sync is unavailable.
- Match-complete winner display and score-change animations.
- TV warns when the last published snapshot is more than 15 seconds old, so a frozen score is not mistaken for a live signal.
- The existing scoring-device voice announcements remain separate from the TV viewer; a more natural TV commentary voice is a later enhancement to assess for browser/device support and cost.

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

## Open the TV viewer

Host `tv.html` on a static HTTPS host, then open it on the TV browser using:

`https://YOUR-HOST/tv.html?api=https://YOUR-WORKER.workers.dev&room=lambwath-vs-pelican`

The TV does not need the publish token. It only reads the latest room snapshot. Keep the token private; it protects publishing, not public viewing of the read-only display endpoint.

## Cost and current test status

This design uses Cloudflare Workers and KV, which have free allowances but are subject to Cloudflare's current limits and pricing. It is not yet confirmed end-to-end: the Worker still needs to be deployed and the phone-to-TV connection tested. No production app branch has been changed.
