// Lambwath vs Pelican live display relay.
// Bind a Workers KV namespace named LVP_STATE. Set secret PUBLISH_TOKEN.
export default {
 async fetch(request, env) {
  const url = new URL(request.url);
  const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization"};
  if (request.method === "OPTIONS") return new Response(null,{headers:cors});
  const room=(url.searchParams.get("room")||"").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,64);
  if (!room) return Response.json({error:"room required"},{status:400,headers:cors});
  if (url.pathname === "/publish" && request.method === "POST") {
   const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
   if (!env.PUBLISH_TOKEN || token !== env.PUBLISH_TOKEN) return Response.json({error:"unauthorised"},{status:401,headers:cors});
   let payload; try { payload=await request.json(); } catch { return Response.json({error:"invalid JSON"},{status:400,headers:cors}); }
   if (!payload || typeof payload !== "object") return Response.json({error:"invalid state"},{status:400,headers:cors});
   const state={...payload,updatedAt:Date.now()};
   await env.LVP_STATE.put("room:"+room,JSON.stringify(state),{expirationTtl:86400});
   return Response.json({ok:true,updatedAt:state.updatedAt},{headers:cors});
  }
  if (url.pathname === "/state" && request.method === "GET") {
   const raw=await env.LVP_STATE.get("room:"+room);
   return Response.json({state:raw?JSON.parse(raw):null},{headers:{...cors,"Cache-Control":"no-store"}});
  }
  return new Response("Not found",{status:404,headers:cors});
 }
};