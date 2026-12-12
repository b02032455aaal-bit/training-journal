import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext, Script} from 'node:vm';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));
assert.equal(manifest.display, 'standalone');
for (const key of ['start_url', 'scope', 'id']) assert.equal(manifest[key], '/');
const html = readFileSync('journal.html','utf8');
assert.match(html, /rel="manifest" href="\/manifest.webmanifest" crossorigin="use-credentials"/);
assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="\/icons\/journal-180.png"/);
for (const size of [180,192,512]) {
  const src = '/icons/journal-'+size+'.png';
  if (size!==180) assert.ok(manifest.icons.some(icon=>icon.src===src && icon.sizes===size+'x'+size && icon.purpose==='any'));
  const image = readFileSync('public'+src);
  assert.equal(image.toString('hex',0,8), '89504e470d0a1a0a');
  assert.equal(image.readUInt32BE(16),size);
  assert.equal(image.readUInt32BE(20),size);
}
assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));

let handle, network;
const origin='https://example.test';
runInNewContext(readFileSync('public/sw.js','utf8'), {
  self:{location:{origin},addEventListener(type,fn){if(type==='fetch')handle=fn;}},
  URL,Response,fetch:request=>network(request)
});
function visit(path,method='GET',mode='navigate'){
  let response;
  handle({request:{url:new URL(path,origin).href,method,mode},respondWith(p){response=p;}});
  return response;
}
for(const path of ['/api/workouts','/api/inbody','/cdn-cgi/access/login','https://example.org/','/app.js']){
  assert.equal(visit(path),undefined);
}
assert.equal(visit('/','POST'),undefined);
assert.equal(visit('/','GET','cors'),undefined);
for(const status of [200,302,401,403,503]){
  const response=new Response('protected',{status});
  network=async()=>response;
  assert.equal(await visit('/'),response);
}
network=async()=>{throw new TypeError('disconnected');};
const fallback=await visit('/?open=inbody');
assert.equal(fallback.headers.get('Cache-Control'),'no-store');
const page=await fallback.text();
assert.match(page,/休憩タイマー/);
assert.doesNotMatch(page,/protected|InBody|api\/|localStorage|indexedDB|Yusei/);
const script=new Script(page.match(/<script>([^]*?)<\/script>/)[1]);
const clock={}, retry={}, button={textContent:'90秒'};
let tick,now=0;
script.runInNewContext({
  document:{querySelector:q=>q==='output'?clock:retry,querySelectorAll:()=>[button]},
  Date:{now:()=>now},setInterval(fn){tick=fn;},clearInterval(){}
});
button.onclick();
assert.equal(clock.textContent,'01:30');
now=91500;tick();
assert.equal(clock.textContent,'00:00');
console.log('PASS manifest, PNG sizes, auth pass-through, API bypass, offline fallback and timer');
