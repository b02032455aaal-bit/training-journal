import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { handleMeasurementRequest } from '../app/measurements.ts';
const {privateKey, publicKey}=await generateKeyPair('RS256');
const issuer='https://test.cloudflareaccess.com';
const email='owner@example.invalid';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync('drizzle/0000_inbody.sql','utf8'));
const DB={
  prepare(sql){return {run:()=>sqlite.prepare(sql).run(),bind(...args){const stmt=sqlite.prepare(sql);return {
    all:()=>({results:stmt.all(...args)}), run:()=>stmt.run(...args)
  }}}},
  batch:ops=>ops.map(op=>op.run())
};
const env={ACCESS_ISSUER:issuer,ACCESS_AUD:'journal',INBODY_OWNER:email,DB};
globalThis.fetch=async url=>{
  assert.equal(String(url),issuer+'/cdn-cgi/access/certs');
  return Response.json({keys:[{...await exportJWK(publicKey),kid:'test'}]});
};
const sign=(params={})=>new SignJWT({email,iss:issuer,sub:'test',aud:['journal'],exp:Math.floor(Date.now()/1000)+120,...params})
  .setProtectedHeader({alg:'RS256',kid:'test'}).sign(privateKey);
function call(token,method='GET',body){
  const headers={'Content-Type':'application/json','Origin':'https://gym-tyo.com','X-Journal-Action':'measurement'};
  if(token) headers['Cf-Access-Jwt-Assertion']=token;
  return handleMeasurementRequest(new Request('https://gym-tyo.com/api/inbody',{method,headers,body:JSON.stringify(body)}),env);
}
assert.equal((await call()).status,401);
for(const bad of [{email:'other@example.invalid'},{aud:'elsewhere'},{iss:'https://other.invalid'},{exp:1}]){
  assert.equal((await call(await sign(bad))).status,403);
}
const token=await sign();
const row=['20250101010000',70,...Array(11).fill(null)];
assert.equal((await call(token,'PUT',{row})).status,200);
assert.deepEqual((await (await call(token)).json()).rows,[row]);
assert.equal((await call(token,'DELETE',{stamp:row[0]})).status,200);
assert.deepEqual((await (await call(token)).json()).rows,[]);
console.log('PASS owner access, denials, create, reload, delete');

import { workouts } from '../app/workouts.ts';
const request=(method='GET',body,jwt=token,origin='https://gym-tyo.com')=>workouts(
  new Request('https://gym-tyo.com/api/workouts',{method,headers:{
    origin,'Content-Type':'application/json','X-Journal-Action':'workouts','Cf-Access-Jwt-Assertion':jwt
  },body:JSON.stringify(body)}),env);
const read=async()=> (await (await request()).json()).records;
assert.equal((await request('POST',{init:true},'')).status,401);
assert.equal((await request('GET',undefined,await sign({email:'other@example.invalid'}))).status,403);
assert.equal((await request('POST',{init:true},token,'https://other.invalid')).status,403);
for(let i=0;i<2;i++)assert.equal((await request('POST',{init:true})).status,200);
assert.equal((await read()).length,33);
const lift={id:'local-a',date:'2026-12-12',origin:'local',status:'recorded',type:'strength',name:'脚',sets:[{name:'test',done:1}]};
const run={...lift,id:'local-b',name:'朝',type:'running',duration:35};
const merge=async records=>(await (await request('POST',{records})).json()).added;
assert.deepEqual(await merge([lift,lift]),[lift.id]);
assert.equal((await request('PUT',{id:run.id,revision:0,record:run})).status,200);
assert.equal((await request('PUT',{id:run.id,revision:1,record:{...run,duration:40}})).status,200);
assert.equal((await request('PUT',{id:run.id,revision:1,record:run})).status,409);
assert.deepEqual(await merge([lift,run]),[]);
assert.equal((await read()).find(r=>r.id===run.id).duration,40);
assert.equal((await request('DELETE',{id:lift.id,revision:1})).status,200);
assert.deepEqual(await merge([lift]),[]);
assert.equal((await read()).length,34);
assert.equal((await request('POST',{records:[{...run,date:'2026-02-31'}]})).status,400);
assert.equal(sqlite.prepare('select count(*) n from inbody_changes').get().n,1);
console.log('PASS workouts seed, auth, merge, edit, conflict, deletion, InBody isolation');

const exercise={name:'ベンチプレス',mode:'total',sets:[
  {kg:50,reps:10,warmup:true},{kg:92.5,reps:5,warmup:false},{kg:100,reps:2,warmup:false}
]};
const detailed={...lift,id:'local-test-lifts',exercises:[exercise]};
const create=(record)=>request('PUT',{id:record.id,record,revision:0});
for(const change of [{kg:-1},{kg:5.789},{reps:0},{reps:2.5},{reps:'7'},{warmup:null}]){
  const invalid={...exercise,sets:[{...exercise.sets[0],...change}]};
  assert.equal((await create({...detailed,exercises:[invalid]})).status,400);
  assert.equal((await request('POST',{records:[{...detailed,exercises:[invalid]}]})).status,400);
}
for(const invalid of [{name:' '},{mode:'bad'},{sets:[]},{sets:Array(251).fill(exercise.sets[0])}])
  assert.equal((await create({...detailed,exercises:[{...exercise,...invalid}]})).status,400);
assert.equal((await create({...detailed,type:'recovery'})).status,400);
assert.equal((await create(detailed)).status,200);
assert.deepEqual((await read()).find(r=>r.id===detailed.id),{...detailed,revision:1});
assert.equal((await request('PUT',{id:detailed.id,record:{...detailed,exercises:[]},revision:1})).status,200);
assert.deepEqual((await read()).find(r=>r.id===detailed.id).exercises,[]);
const original=(await read()).find(r=>r.id==='notion-0');
const supplement={id:original.id,revision:original.revision,exercises:[exercise]};
assert.equal((await request('PUT',supplement,'')).status,401);
assert.equal((await request('PUT',{...supplement,record:detailed})).status,400);
assert.equal((await request('PUT',{...supplement,exercises:[{}]})).status,400);
assert.equal((await request('PUT',{...supplement,id:'notion-32'})).status,400);
assert.equal((await request('DELETE',supplement)).status,400);
assert.equal((await request('PUT',supplement)).status,200);
assert.equal((await request('PUT',supplement)).status,409);
assert.deepEqual((await read()).find(r=>r.id===original.id),{...original,exercises:[exercise],revision:2});
assert.equal((await request('PUT',{...supplement,revision:2,exercises:[]})).status,200);
assert.equal((await read()).length,35);
assert.equal(sqlite.prepare('select count(*) n from inbody_changes').get().n,1);
console.log('PASS sets, bounds, API persistence, immutable Notion source, concurrent edits and annotation removal');

import { coach, coachOrigin, legacyOrigin } from '../app/coach.ts';
const html=readFileSync('coach.html','utf8');
const config={...env,ARCHIVE:DB};
const manage=(method='GET',data,auth=token,origin='https://gym-tyo.com')=>coach(new Request('https://gym-tyo.com/api/coach',{
  method,headers:{'Cf-Access-Jwt-Assertion':auth,Origin:origin,'X-Journal-Action':'coach','Content-Type':'application/json'},body:JSON.stringify(data)
}),config,html);
const view=(key,method='GET')=>coach(new Request(coachOrigin+'/api/coach-view',{method,headers:{Authorization:'Bearer '+key}}),config,html);
const opts={minutes:10080,days:28,body:false};
assert.equal((await manage('POST',opts,'')).status,401);
assert.equal((await manage('POST',opts,token,coachOrigin)).status,403);
assert.equal((await manage('POST',{...opts,minutes:999})).status,400);
assert.equal((await manage('POST',{...opts,body:'true'})).status,400);
assert.equal((await view('')).status,401);
assert.equal((await coach(new Request(coachOrigin+'/api/coach'),config,html)).status,404);
assert.equal((await coach(new Request(coachOrigin+'/coach'),config,html)).status,200);
const jstDate=days=>new Date(Date.now()+32400000-86400000*days).toISOString().slice(0,10);
const date=jstDate(0);
const stamp=date.replaceAll('-','')+'020000';
sqlite.exec('DELETE FROM workout_records; DELETE FROM inbody_changes');
sqlite.prepare('INSERT INTO inbody_changes VALUES(?,?,?)').run('owner-v1',stamp,JSON.stringify([stamp,77,34,53,9,21,13,1700]));
for(const [i,extra] of [{},{status:'planned'},{date:jstDate(28)},{type:'recovery'},{date:jstDate(-1)},{date:jstDate(27),origin:'notion'},{date:jstDate(27),origin:'notion'}].entries()){
  sqlite.prepare('INSERT INTO workout_records(user_id,id,payload) VALUES(?,?,?)').run('owner-v1','test'+i,JSON.stringify({
    name:'Session',date,type:'strength',origin:'local',status:'recorded',note:'SECRET',source:'SECRET',sets:[{name:'SECRET'}],
    exercises:[{name:'Lift',mode:'total',sets:[{kg:110,reps:10,warmup:false,note:'SECRET'}]}],...extra
  }));
}
const issue=async o=>(await (await manage('POST',o)).json()).url.split('#')[1];
const key=await issue(opts);
assert.match(key,/^[0-9a-f]{64}$/);
assert.ok(!(await (await manage()).text()).includes(key));
assert.notEqual(sqlite.prepare('SELECT digest FROM coach_access').get().digest,key);
const redirect=await coach(new Request(legacyOrigin+'/coach?ignored=1'),config,html);
assert.equal(redirect.status,302);
assert.equal(redirect.headers.get('location'),'https://coach.gym-tyo.com/coach');
assert.equal((await coach(new Request(legacyOrigin+'/api/coach-view',{headers:{Authorization:'Bearer '+key}}),config,html)).status,404);
assert.equal((await manage('POST',{preview:true},'')).status,401);
const preview=await issue({preview:true});
const sample=await (await view(preview)).json();
assert.ok(sample.remaining>0&&sample.remaining<=180000);
assert.equal(sample.measurements,undefined);
const result=await view(key);
assert.match(result.headers.get('Cache-Control'),/no-store/);
const shared=await result.json();
assert.equal(shared.records.length,2);
assert.equal(shared.records[0].type,'strength');
assert.equal(shared.records[0].exercises[0].sets[0].kg,110);
assert.ok(!JSON.stringify(shared).includes('SECRET'));
assert.ok(!('measurements' in shared));
for(const method of ['POST','PUT','DELETE','PATCH'])assert.equal((await view(key,method)).status,405);
assert.equal((await manage('DELETE',undefined,key)).status,403);
assert.equal((await request('GET',undefined,key)).status,403);
assert.equal((await call(key)).status,403);
const key2=await issue({...opts,body:true,days:7});
assert.equal((await view(key)).status,401);
assert.equal((await view(preview)).status,401);
const limited=await (await view(key2)).json();
assert.equal(limited.records.length,1);
assert.deepEqual(limited.measurements,[{date,weight:77,muscle:34,fat:13}]);
sqlite.exec('UPDATE coach_access SET expires=0');
assert.equal((await view(key2)).status,401);
const key3=await issue({...opts,minutes:10});
assert.equal((await manage('DELETE')).status,200);
assert.equal((await view(key3)).status,401);
console.log('PASS coach scope, projection, owner gate, methods, rotation, expiry and revocation');
