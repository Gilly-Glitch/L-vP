# Lambwath vs Pelican — TV live display (feature branch)

This branch adds a separate full-screen TV viewer and a small Cloudflare Worker relay. The scoring device remains the controller; the TV polls the relay and does not need to share local storage or Wi-Fi with it.

## Cloudflare setup (free-tier services where available)
1. Create a Cloudflare Worker and deploy `cloudflare/worker.js`.
2. Create a Workers KV namespace named `LVP_STATE` and bind it to the Worker using that exact variable name.
3. Add a Worker secret named `PUBLISH_TOKEN` (a long random value).
4. Note the Worker URL. The viewer URL will be the GitHub Pages URL for `tv.html`, with `?api=https://YOUR-WORKER.workers.dev&room=lambwath-vs-pelican`.

The relay keeps only the latest display snapshot per room and expires it after 24 hours. GET is read-only; POST requires the secret. Do not share the publish token with the TV.

## Current status
The viewer and relay are the first implementation layer. The scoring page still needs its publisher hook connected to the relay before scores will appear on a second device. Until that is added and the Worker is deployed, the viewer is a visual shell only. Existing local scoring and history remain untouched.
