// Lambwath vs Pelican live display relay.
// Bind a Workers KV namespace named LVP_STATE. Set secret PUBLISH_TOKEN.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Cache-Control": "no-store"
};

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname !== "/publish" && url.pathname !== "/state") {
      return new Response("Not found", { status: 404, headers: cors });
    }

    const room = url.searchParams.get("room") || "";
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(room)) {
      return Response.json({ error: "invalid room" }, { status: 400, headers: cors });
    }
    if (!env.LVP_STATE) {
      return Response.json({ error: "display storage is not configured" }, { status: 503, headers: cors });
    }

    if (url.pathname === "/publish" && request.method === "POST") {
      const token = (request.headers.get("Authorization") || "").replace(/^Bearer\\s+/i, "");
      if (!env.PUBLISH_TOKEN || token !== env.PUBLISH_TOKEN) {
        return Response.json({ error: "unauthorised" }, { status: 401, headers: cors });
      }

      const length = Number(request.headers.get("Content-Length") || 0);
      if (length > 16384) {
        return Response.json({ error: "payload too large" }, { status: 413, headers: cors });
      }

      let payload;
      try {
        payload = await request.json();
      } catch {
        return Response.json({ error: "invalid JSON" }, { status: 400, headers: cors });
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          typeof payload.live !== "boolean") {
        return Response.json({ error: "invalid display state" }, { status: 400, headers: cors });
      }
      if (payload.live && (!payload.match || typeof payload.match !== "object")) {
        return Response.json({ error: "match data required for live state" }, { status: 400, headers: cors });
      }

      const state = { ...payload, updatedAt: Date.now() };
      const serialized = JSON.stringify(state);
      if (serialized.length > 16384) {
        return Response.json({ error: "payload too large" }, { status: 413, headers: cors });
      }
      await env.LVP_STATE.put("room:" + room, serialized, { expirationTtl: 86400 });
      return Response.json({ ok: true, updatedAt: state.updatedAt }, { headers: cors });
    }

    if (url.pathname === "/state" && request.method === "GET") {
      const raw = await env.LVP_STATE.get("room:" + room);
      return Response.json({ state: raw ? JSON.parse(raw) : null }, { headers: cors });
    }

    return new Response("Method not allowed", {
      status: 405,
      headers: { ...cors, "Allow": url.pathname === "/publish" ? "POST, OPTIONS" : "GET, OPTIONS" }
    });
  }
};
