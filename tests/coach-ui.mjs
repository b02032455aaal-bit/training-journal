import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const html=readFileSync('coach.html','utf8');
const owner=readFileSync('journal.html','utf8');
assert.doesNotMatch(html,/data\.js|running\.js|coach-management|record-form|notion\.site|pwa\.js/);
const scripts=[...html.matchAll(/<script[^>]*src="\/([^"?]+)[^"]*"/g)].map(m=>m[1]);
for(const file of scripts.slice(1,-1))assert.ok(owner.includes(file));
const writes=/data-(edit|delete|add-date|log-lift|ib=|open-measure|copy-plan|action="new-record")|#programs|#guide|notion\.site|ログアウト/;
for(const includeBody of [false,true]){
  const elements=new Map(),events={},requests=[];
  let response=200;
  const noop=()=>{};
  const el=id=>{
    if(!elements.has(id))elements.set(id,{id,innerHTML:'',hidden:false,textContent:'',
      classList:{toggle:noop,remove:noop},addEventListener:noop,removeAttribute:noop,setAttribute:noop,
      replaceChildren(){this.innerHTML='';},showModal(){this.open=true;},close(){this.open=false;}});
    return elements.get(id);
  };
  const location={hash:'#'+'a'.repeat(64),pathname:'/coach',search:''};
  const ctx=createContext({
    window:{addEventListener:noop},document:{body:{...el('body'),dataset:{},hasAttribute:()=>true},
      querySelector:s=>elements.get(s)||null,querySelectorAll:()=>[],addEventListener:(k,f)=>{(events[k]??=[]).push(f);}},
    location,history:{replaceState(){location.hash='';}},performance,URLSearchParams,AbortSignal,
    setTimeout:noop,clearTimeout:noop,
    fetch:async(path,opts)=>{
      requests.push([path,opts.credentials]);
      return {status:response,ok:response===200,json:async()=>({
        remaining:600000,start:'2026-12-07',end:'2026-12-13',expires:Date.now()+600000,
        records:[{date:'2026-12-13',name:'<Press>',type:'strength',duration:50,
          exercises:[{name:'ベンチプレス',mode:'total',sets:[{kg:100,reps:5,warmup:false}]}]}],
        measurements:includeBody?[{date:'2026-12-12',weight:70,muscle:35,fat:12}]:undefined
      })};
    }
  });
  for(const [,id] of html.matchAll(/ id="([^"]+)"/g))el('#'+id);
  const run=source=>runInContext(source,ctx);
  for(const file of scripts)run(readFileSync('public/'+file,'utf8'));
  await new Promise(setImmediate);
  assert.equal(location.hash,'');
  assert.equal(run('ready'),true,el('#coach-message').textContent);
  assert.match(el('#main').innerHTML,/dashboard-top/);
  assert.match(el('#main').innerHTML,/&lt;Press&gt;/);
  assert.equal(el('#quick-body').hidden,!includeBody);
  assert.doesNotMatch(el('#nav').innerHTML,writes);
  for(const route of ['overview','logs','calendar','weekly','analysis','inbody','programs','guide']){
    location.hash='#'+route;
    run('render()');
    const screen=el('#main').innerHTML;
    assert.ok(screen.length>100);
    assert.doesNotMatch(screen,writes);
    if(!includeBody)assert.doesNotMatch(screen,/InBody|骨格筋量|体脂肪率/);
    if(route==='analysis'){
      assert.match(screen,/BIG3/);
      assert.match(screen,/500/);
      assert.equal(run('document.body.dataset.view'),'analysis');
    }
    if(includeBody&&route==='inbody'){
      assert.match(screen,/骨格筋量/);
      assert.match(screen,/35\.0/);
      assert.doesNotMatch(screen,/BMI|腹囲|00:00|編集/);
    }
  }
  run('openDetail("shared-0")');
  assert.match(el('#detail-content').innerHTML,/100 kg × 5回/);
  assert.doesNotMatch(el('#detail-content').innerHTML,writes);
  assert.deepEqual(requests,[['/api/coach-view','omit']]);
  response=401;
  await el('#coach-refresh').onclick();
  run('render()');
  assert.equal(el('#main').innerHTML,'');
  assert.equal(el('#detail-content').innerHTML,'');
  assert.equal(run('records().length+Progress.composition().readings.length'),0);
  assert.equal(el('#coach-journal').hidden,true);
}
console.log('PASS coach UI, scoped navigation, analytics, details, InBody toggle, no owner calls and revoked state');
