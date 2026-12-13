import { owner } from "./access.ts";

export const coachOrigin = "https://training-journal.b0203-2455aaal.workers.dev";
const day = 86400000;
const headers = {
  "Cache-Control":"private, no-store", "CDN-Cache-Control":"no-store",
  "X-Robots-Tag":"noindex, noarchive, nofollow", "Referrer-Policy":"no-referrer",
  "X-Content-Type-Options":"nosniff", "Cross-Origin-Resource-Policy":"same-origin",
  "Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
};
const reply = (status:number, data:object={}) => Response.json(data,{status,headers});
const hex = (bytes:Uint8Array)=>Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
const digest = async (token:string)=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))));
type Grant = {uid:string, expires:number, days:number, body:number};
type Exercise = {name:string,mode:string,sets:{kg:number,reps:number,warmup:boolean}[]};

// Do not include grants in the journal snapshot or reactivate old links on restore.
const schema = `CREATE TABLE IF NOT EXISTS coach_access (
  uid TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL,
  days INTEGER NOT NULL, body INTEGER NOT NULL)`;
async function manage(req:Request,env:Cloudflare.Env) {
  const uid=await owner(req,env);
  if(typeof uid==="number") return reply(uid);
  if(!["GET","POST","DELETE"].includes(req.method)) return reply(405);
  if(req.method!=="GET" && (req.headers.get("Origin")!==new URL(req.url).origin ||
     req.headers.get("X-Journal-Action")!=="coach" || req.headers.get("Content-Type")!=="application/json")) return reply(403);
  const db=env.ARCHIVE;
  await db.prepare(schema).run();
  if(req.method==="GET"){
    const {results}=await db.prepare("SELECT expires,days,body FROM coach_access WHERE uid=? AND expires>?")
      .bind(uid,Date.now()).all();
    return reply(200,{active:results[0]??null});
  }
  if(req.method==="DELETE"){
    await db.prepare("DELETE FROM coach_access WHERE uid=?").bind(uid).run();
    return reply(200,{active:null});
  }
  const input=await req.json<any>().catch(()=>null);
  if(![10,1440,10080,43200].includes(input?.minutes)||![7,28,90].includes(input?.days)||typeof input?.body!=="boolean") return reply(400);
  const token=hex(crypto.getRandomValues(new Uint8Array(32)));
  const active={expires:Date.now()+input.minutes*60000,days:input.days,body:Number(input.body)};
  await db.prepare("INSERT OR REPLACE INTO coach_access(uid,digest,expires,days,body) VALUES(?,?,?,?,?)")
    .bind(uid,await digest(token),active.expires,active.days,active.body).run();
  return reply(200,{active,url:coachOrigin+"/coach#"+token});
}

async function view(req:Request,env:Cloudflare.Env) {
  if(req.method!=="GET") return reply(405);
  const token=req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!token) return reply(401);
  const now=Date.now();
  const {results:[grant]}=await env.ARCHIVE.prepare("SELECT uid,expires,days,body FROM coach_access WHERE digest=? AND expires>?")
    .bind(await digest(token),now).all<Grant>();
  if(!grant) return reply(401);
  const jst=(offset:number)=>new Date(now+9*3600000-offset*day).toISOString().slice(0,10);
  const start=jst(grant.days-1),end=jst(0);
  const {results}=await env.DB.prepare(`SELECT payload FROM workout_records WHERE user_id=? AND payload IS NOT NULL
    AND json_extract(payload,'$.status')='recorded' AND json_extract(payload,'$.date') BETWEEN ? AND ?
    ORDER BY json_extract(payload,'$.date') DESC, CAST(substr(id,8) AS INTEGER),id`).bind(grant.uid,start,end).all<{payload:string}>();
  // Match the weekly report. Never spread private records, notes, IDs or prescribed sets.
  const seen=new Set<string>();
  const records=results.map(x=>JSON.parse(x.payload)).filter(r=>{
    if(r.type==="recovery") return false;
    if(r.origin!=="notion") return true;
    const key=r.date+r.name.normalize("NFKC").toLowerCase().replace(/\s/g,"");
    if(r.type==="other"||seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(r=>({date:r.date,name:r.name,type:r.type,duration:r.duration,
    exercises:(r.exercises??[]).map(({name,mode,sets}:Exercise)=>({
      name,mode,sets:sets.map(({kg,reps,warmup})=>({kg,reps,warmup}))
    }))}));
  let measurements;
  if(grant.body===1){
    const rows=await env.DB.prepare("SELECT payload FROM inbody_changes WHERE user_id=? AND payload IS NOT NULL AND stamp BETWEEN ? AND ? ORDER BY stamp DESC")
      .bind(grant.uid,start.replaceAll("-","")+"000000",end.replaceAll("-","")+"235959").all<{payload:string}>();
    measurements=rows.results.map(({payload})=>{
      const [stamp,weight,muscle,,,,fat]=JSON.parse(payload);
      return {date:stamp.slice(0,8).replace(/^(....)(..)(..)$/,"$1-$2-$3"),weight,muscle,fat};
    });
  }
  const remaining=grant.expires-Date.now();
  if(remaining<=0) return reply(401);
  return reply(200,{start,end,expires:grant.expires,remaining,records,measurements});
}

export async function coach(req:Request,env:Cloudflare.Env,html:string){
  const {origin,pathname}=new URL(req.url);
  try {
    if(origin==="https://gym-tyo.com" && pathname==="/api/coach") return await manage(req,env);
    if(origin===coachOrigin){
      if(pathname==="/coach" && req.method==="GET")
        return new Response(html,{headers:{
          ...headers,"Content-Type":"text/html; charset=utf-8",
          "Content-Security-Policy":headers["Content-Security-Policy"]+
            "; connect-src 'self'; script-src 'self'; img-src 'self' data:; font-src 'self'; style-src 'self' 'unsafe-inline'"
        }});
      if(pathname==="/api/coach-view") return await view(req,env);
    }
    return reply(404);
  } catch { return reply(503); }
}
