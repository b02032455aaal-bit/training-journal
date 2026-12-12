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
  prepare(sql){return {bind(...args){const stmt=sqlite.prepare(sql);return {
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
