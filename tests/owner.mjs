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
