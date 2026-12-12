const setup = `CREATE TABLE IF NOT EXISTS snapshots(
 day TEXT PRIMARY KEY, taken_at TEXT NOT NULL, sha256 TEXT NOT NULL,
 inbody INTEGER NOT NULL, workouts INTEGER NOT NULL, data TEXT NOT NULL)`;
const dayOf=(ms:number)=>new Date(ms+6*3600000).toISOString().slice(0,10); // 03:00 JST
async function hash(data:string){
  const bytes=new TextEncoder().encode(data);
  if(bytes.length>1800000)throw Error("Snapshot exceeds safe size");
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),
    b=>b.toString(16).padStart(2,"0")).join("");
}
export async function backup(env:Cloudflare.Env,now=Date.now()){
  const db=env.DB, archive=env.ARCHIVE;
  const day=dayOf(now);
  await archive.prepare(setup).run();
  const existing=await archive.prepare("SELECT taken_at FROM snapshots WHERE day=?").bind(day).first<string>("taken_at");
  if(existing){
    const prior=await archive.prepare("SELECT sha256,data FROM snapshots WHERE day=?").bind(day)
      .first<{sha256:string,data:string}>();
    if(!prior || await hash(prior.data)!==prior.sha256)throw Error("Stored backup failed verification");
    return existing;
  }
  const [schema,body,logs]=await db.batch<Record<string,unknown>>([
    db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND name!='d1_migrations' ORDER BY name"),
    db.prepare("SELECT * FROM inbody_changes ORDER BY user_id,stamp"),
    db.prepare("SELECT * FROM workout_records ORDER BY user_id,id")
  ]);
  if(schema.results.map(r=>r.name).join()!=="inbody_changes,workout_records")
    throw Error("Unexpected database schema");
  const counts=[body,logs].map(table=>table.results.filter(r=>r.payload!==null).length);
  if(counts.some(n=>!n))throw Error("Refusing empty snapshot");
  const data=JSON.stringify({version:1,schema:schema.results,inbody_changes:body.results,workout_records:logs.results});
  const digest=await hash(data);
  await archive.prepare("INSERT INTO snapshots(day,taken_at,sha256,inbody,workouts,data) VALUES(?,?,?,?,?,?) ON CONFLICT(day) DO NOTHING")
    .bind(day,new Date(now).toISOString(),digest,...counts,data).run();
  const row=await archive.prepare("SELECT taken_at,sha256,data FROM snapshots WHERE day=?").bind(day)
    .first<{taken_at:string,sha256:string,data:string}>();
  if(!row || await hash(row.data)!==row.sha256)throw Error("Snapshot verification failed");
  await archive.prepare("DELETE FROM snapshots WHERE day NOT IN (SELECT day FROM snapshots ORDER BY day DESC LIMIT 30)").run();
  return row.taken_at;
}
