import { backup } from "./backup.ts";
import { owner } from "./access.ts";
import { seed } from "./workoutSeed.ts";

const schema = `CREATE TABLE IF NOT EXISTS workout_records (
 user_id TEXT NOT NULL, id TEXT NOT NULL, payload TEXT,
 revision INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(user_id,id))`;
const insert = `INSERT INTO workout_records(user_id,id,payload)
 SELECT ?,json_extract(value,'$.id'),value FROM json_each(?) WHERE 1
 ON CONFLICT(user_id,id) DO NOTHING RETURNING id`;
const localId = (x:unknown) => typeof x==="string" && /^local-[a-zA-Z0-9_-]{1,120}$/.test(x);
// Optional on legacy records. Prescribed sets in r.sets keep their original meaning.
function validExercises(list: unknown) {
  if (!Array.isArray(list) || list.length > 40) return false;
  let count=0;
  return list.every(ex => {
    if (!ex || typeof ex.name!=="string" || !ex.name.trim() || ex.name.length>80 ||
        !["total","pair","added"].includes(ex.mode) ||
        !Array.isArray(ex.sets) || !ex.sets.length || (count+=ex.sets.length)>250) return false;
    return ex.sets.every((s:any) => s && Number.isFinite(s.kg) && s.kg>=0 && s.kg<=2000 &&
      Math.abs(s.kg*100-Math.round(s.kg*100))<1e-7 &&
      Number.isInteger(s.reps) && s.reps>0 && s.reps<=1000 && typeof s.warmup==="boolean");
  });
}
function valid(r:any) {
  return r && localId(r.id) && r.origin==="local" &&
    typeof r.date==="string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    Number.isFinite(Date.parse(r.date)) && new Date(r.date).toISOString().slice(0,10)===r.date &&
    ["strength","running","hybrid","personal","recovery","other"].includes(r.type) &&
    ["planned","recorded"].includes(r.status) && typeof r.name==="string" &&
    r.name.trim() && r.name.length<=100 && typeof (r.note??"")==="string" &&
    (r.note??"").length<=2000 && typeof (r.effort??"")==="string" &&
    (r.duration==null || Number.isFinite(r.duration) && r.duration>0 && r.duration<=1440) &&
    (r.exercises===undefined || (validExercises(r.exercises) && (!r.exercises.length || r.type!=="recovery"))) &&
    (r.sets==null || Array.isArray(r.sets) && r.sets.every((s:any)=>s && typeof s.name==="string")) &&
    JSON.stringify(r).length<=32000;
}
function reply(status:number,data:object={}) {
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store","CDN-Cache-Control":"no-store"}});
}
export async function workouts(req:Request, env:Cloudflare.Env) {
  const user=await owner(req,env);
  if(typeof user==="number") return reply(user);
  const db=env.DB;
  try {
    // Separate owner-scoped collection. Snapshots already cover all rows.
    const collection=new URL(req.url).searchParams.get("collection");
    const routine=collection==="routines";
    if(routine||collection==="menus"){
      const scope=user+":"+collection;
      if(req.method==="GET"){
        await db.prepare(schema).run();
        const {results}=await db.prepare("SELECT payload,revision FROM workout_records WHERE user_id=? AND payload IS NOT NULL ORDER BY id")
          .bind(scope).all<{payload:string,revision:number}>();
        return reply(200,{menus:results.map(x=>({...JSON.parse(x.payload),revision:x.revision}))});
      }
      if(req.headers.get("origin")!==new URL(req.url).origin ||
         req.headers.get("x-journal-action")!==collection ||
         req.headers.get("content-type")!=="application/json")return reply(403);
      const raw=await req.text();
      if(raw.length>(routine?65000:40000))return reply(413);
      const {id,revision,menu}=JSON.parse(raw);
      const remove=req.method==="DELETE";
      if(typeof id!=="string" || (routine?!["chest","back","legs"].includes(id):!/^[a-f0-9-]{36}$/.test(id)) ||
        !Number.isSafeInteger(revision)||revision<0||(remove&&!revision))return reply(400);
      if(routine){
        const text=(v:unknown)=>typeof v==="string"&&v.length<=60;
        let count=0;
        if(req.method!=="PUT"||menu?.id!==id||!Array.isArray(menu.exercises)||menu.exercises.length>40||
          !menu.exercises.every((e:any)=>e&&typeof e.name==="string"&&e.name.trim()&&e.name.length<=80&&
            text(e.weight)&&e.weight.trim()&&text(e.reps)&&e.reps.trim()&&
            Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=100&&(count+=e.sets)<=250&&
            Number.isInteger(e.rest)&&e.rest>=1&&e.rest<=3600&&
            Array.isArray(e.targets)&&e.targets.length===e.sets&&e.targets.every((t:any)=>t&&text(t.weight)&&text(t.reps))))return reply(400);
      }else if(!remove && (!menu || menu.id!==id || !menu.exercises?.length ||
        !valid({...menu,id:"local-"+id,origin:"local",date:"2000-01-01",status:"planned"})))return reply(400);
      const stmt=revision===0
        ? db.prepare(insert).bind(scope,JSON.stringify([menu]))
        : db.prepare("UPDATE workout_records SET payload=?,revision=revision+1 WHERE user_id=? AND id=? AND revision=? AND payload IS NOT NULL RETURNING id")
          .bind(remove?null:JSON.stringify(menu),scope,id,revision);
      const {results}=await stmt.all();
      return results.length?reply(200,{revision:revision+1}):reply(409);
    }
    if(req.method==="GET"){
      const {results}=await db.prepare("SELECT payload,revision FROM workout_records WHERE user_id=? AND payload IS NOT NULL ORDER BY id")
        .bind(user).all<{payload:string,revision:number}>();
      return reply(200,{records:results.map(x=>({...JSON.parse(x.payload),revision:x.revision}))});
    }
    if(req.headers.get("origin")!==new URL(req.url).origin ||
       req.headers.get("x-journal-action")!=="workouts" ||
       req.headers.get("content-type")!=="application/json") return reply(403);
    const raw=await req.text();
    if(new TextEncoder().encode(raw).length>900000) return reply(413);
    const body=JSON.parse(raw);
    if(req.method==="POST" && body.init===true){
      await db.prepare(schema).run();
      await db.prepare(insert).bind(user,JSON.stringify(seed)).all();
      try { return reply(200,{backupAt:await backup(env)}); }
      catch { console.error("Daily D1 backup unavailable"); return reply(200,{backupAt:null}); }
    }
    if(req.method==="POST"){
      if(!Array.isArray(body.records)||!body.records.length||body.records.length>500||
        !body.records.every(valid)) return reply(400);
      const {results}=await db.prepare(insert).bind(user,JSON.stringify(body.records)).all<{id:string}>();
      return reply(200,{added:results.map(x=>x.id)});
    }
    if(!Number.isSafeInteger(body.revision)||body.revision<0) return reply(400);
    // Annotate the D1 copy only. Do not replace the source or add a second session.
    if(req.method==="PUT" && seed.some(r=>r.id===body.id && r.status==="recorded" && r.type!=="other")){
      if(!body.revision || body.record!==undefined || !validExercises(body.exercises) ||
        JSON.stringify(body.exercises).length>25000) return reply(400);
      const {results}=await db.prepare(`UPDATE workout_records
        SET payload=json_set(payload,'$.exercises',json(?)),revision=revision+1
        WHERE user_id=? AND id=? AND revision=? AND payload IS NOT NULL RETURNING id`)
        .bind(JSON.stringify(body.exercises),user,body.id,body.revision).all();
      return results.length?reply(200,{revision:body.revision+1}):reply(409);
    }
    if(!localId(body.id)) return reply(400);
    const remove=req.method==="DELETE";
    if(!remove && (!valid(body.record)||body.record.id!==body.id)) return reply(400);
    if(!body.revision && remove) return reply(400);
    const payload=remove?null:JSON.stringify(body.record);
    const stmt=body.revision===0
      ? db.prepare(insert).bind(user,JSON.stringify([body.record]))
      : db.prepare(`UPDATE workout_records SET payload=?,revision=revision+1
          WHERE user_id=? AND id=? AND revision=? AND payload IS NOT NULL RETURNING id`)
        .bind(payload,user,body.id,body.revision);
    const {results}=await stmt.all();
    return results.length?reply(200,{revision:body.revision+1}):reply(409);
  } catch(e){return reply(e instanceof SyntaxError?400:503);}
}
