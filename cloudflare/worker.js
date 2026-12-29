// Lambwath vs Pelican live display relay.
// Bind a Workers KV namespace named LVP_STATE. Set secret PUBLISH_TOKEN.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Cache-Control": "no-store"
};
const json = (data, status=200) => Response.json(data, { status, headers: cors });
const roomOk = room => /^[a-zA-Z0-9_-]{1,64}$/.test(room);
const queueKey = room => "messages:" + room;
export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url), path = url.pathname;
    if (!["/publish","/state","/messages","/messages/next","/messages/ack"].includes(path))
      return new Response("Not found", { status:404, headers:cors });
    const room = url.searchParams.get("room") || "";
    if (!roomOk(room)) return json({error:"invalid room"},400);
    if (path === "/publish" && request.method === "POST") {
      const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
      if(!env.PUBLISH_TOKEN||token!==env.PUBLISH_TOKEN)return json({error:"unauthorised"},401);
      const length=Number(request.headers.get("Content-Length")||0);
      if(length>16384)return json({error:"payload too large"},413);
      let payload;try{payload=await request.json()}catch{return json({error:"invalid JSON"},400)}
      if(!payload||typeof payload!=="object"||Array.isArray(payload)||typeof payload.live!=="boolean")return json({error:"invalid display state"},400);
      if(payload.live&&(!payload.match||typeof payload.match!=="object"))return json({error:"match data required for live state"},400);
      const state={...payload,updatedAt:Date.now()},serialized=JSON.stringify(state);
      if(serialized.length>16384)return json({error:"payload too large"},413);
      if(!env.LIVE_STATE)return json({error:"live display storage is not configured"},503);
      const id=env.LIVE_STATE.idFromName(room);
      const stub=env.LIVE_STATE.get(id);
      const saved=await stub.fetch("https://live-state.internal/state",{method:"PUT",headers:{"Content-Type":"application/json"},body:serialized});
      if(!saved.ok)return json({error:"could not save live state"},502);
      return json({ok:true,updatedAt:state.updatedAt});
    }
    if(path==="/state"&&request.method==="GET"){
      if(!env.LIVE_STATE)return json({error:"live display storage is not configured"},503);
      const id=env.LIVE_STATE.idFromName(room);
      const stub=env.LIVE_STATE.get(id);
      const response=await stub.fetch("https://live-state.internal/state");
      const raw=await response.text();
      return new Response(raw,{status:response.status,headers:cors});
    }

    if(!env.LVP_STATE)return json({error:"message storage is not configured"},503);
    if(path==="/messages"&&request.method==="POST"){
      const ip=request.headers.get("CF-Connecting-IP")||"unknown";
      const rateKey="message-rate:"+room+":"+ip;
      if(await env.LVP_STATE.get(rateKey))return json({error:"Please wait a minute before sending another message."},429);
      let body;try{body=await request.json()}catch{return json({error:"Please enter a message."},400)}
      let message=typeof body?.message==="string"?body.message:"";
      message=message.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim();
      if(!message)return json({error:"Please enter a message."},400);
      if(message.length>120)return json({error:"Messages must be 120 characters or fewer."},400);
      const key=queueKey(room),queue=JSON.parse(await env.LVP_STATE.get(key)||"[]");
      if(queue.length>=100)return json({error:"The message queue is full. Please try again later."},429);
      const item={id:crypto.randomUUID(),text:message,createdAt:Date.now()};
      queue.push(item);
      await env.LVP_STATE.put(key,JSON.stringify(queue),{expirationTtl:60*60*24*30});
      await env.LVP_STATE.put(rateKey,"1",{expirationTtl:60});
      return json({ok:true,message:"Thanks! Your message has joined the queue."},201);
    }
    if(path==="/messages/next"&&request.method==="GET"){
      const queue=JSON.parse(await env.LVP_STATE.get(queueKey(room))||"[]");
      return json({message:queue[0]||null});
    }
    if(path==="/messages/ack"&&request.method==="POST"){
      let body;try{body=await request.json()}catch{return json({error:"invalid JSON"},400)}
      if(typeof body?.id!=="string")return json({error:"message id required"},400);
      const key=queueKey(room),queue=JSON.parse(await env.LVP_STATE.get(key)||"[]");
      const next=queue[0];
      if(next?.id===body.id){
        queue.shift();
        await env.LVP_STATE.put(key,JSON.stringify(queue),{expirationTtl:60*60*24*30});
        return json({ok:true,removed:true});
      }
      return json({ok:true,removed:false});
    }
    return new Response("Method not allowed",{status:405,headers:{...cors,"Allow":path==="/state"||path==="/messages/next"?"GET, OPTIONS":"POST, OPTIONS"}});
  }
};


// Durable Object provides strongly consistent, low-latency live scoreboard state.
export class LiveState {
  constructor(state, env) {
    this.state = state;
  }

  async fetch(request) {
    if (request.method === "PUT") {
      const value = await request.text();
      await this.state.storage.put("current", value);
      return new Response(JSON.stringify({ok:true}), {
        headers: {"Content-Type":"application/json", "Cache-Control":"no-store"}
      });
    }
    if (request.method === "GET") {
      const value = await this.state.storage.get("current");
      return new Response(JSON.stringify({state:value ? JSON.parse(value) : null}), {
        headers: {"Content-Type":"application/json", "Cache-Control":"no-store"}
      });
    }
    return new Response("Method not allowed", {status:405});
  }
}
