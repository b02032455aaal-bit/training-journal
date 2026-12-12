import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const m=runInNewContext(readFileSync('public/lift-model.js','utf8')+'\nLiftModel');
const today='2026-12-12';
const ex=(name,kg,reps,mode='total')=>({name,mode,sets:[{kg,reps,warmup:false}]});
const lift=(id,days,exercises,other={})=>({id,exercises,date:m.shift(today,-days),type:'strength',status:'recorded',...other});
const main=ex('バーベルスクワット',110,10);
main.sets.push({kg:110,reps:10},{kg:110,reps:10},{kg:50,reps:5,warmup:true});
const r=[
  lift('1',0,[main,ex('DB',25.5,11,'pair'),ex('懸垂',5,5,'added')]),
  lift('2',1,[ex('BP',95,3),ex('ベンチプレス',100,1)]),
  lift('3',2,[ex('デッドリフト',160,1)]),
  lift('4',3,[ex('ルーマニアンデッドリフト',200,2),ex('インクラインベンチプレス',175,4)]),
  lift('5',4,undefined,{sets:[{name:'スクワット',done:15,weight:'200 kg',reps:'8'}]}),
  lift('6',0,[ex('スクワット',220,1)],{status:'planned'}),
  lift('7',-1,[ex('スクワット',240,1)]),
  lift('8',3,[ex('スクワット',240,1)],{type:'recovery'}),
  lift('9',27,[ex('Barbell Squat',150,1)]),
  lift('10',28,[ex('Barbell Squat',190,1)])
];
const a=m.analyze(r,[['20261212150000',75,41],['20261212140000',74,38],['20261211010000',76,40],
 ['20261209120000',75,null],['20261213120000',70,42]],today,4,'スクワット',2);
assert.equal(a.start,'2026-11-16');
assert.equal(a.activity.length,5);
const week=a.weeks.at(-1);
assert.equal(week.days,2);
assert.equal(week.value,40.5);
assert.equal(week.sessions,5);
assert.equal(week.weight,410);
assert.equal(week.estimated,414.5);
assert.equal(week.count,10);
assert.equal(week.volume,3300+51*11+25+285+100+160+400+700);
assert.equal(week.load,3300);
assert.equal(week.estimate.toFixed(1),'146.7');
assert.equal(a.weeks[0].load,null);
assert.equal(a.weeks[0].sessions,0);
assert.equal(a.weeks[0].value,null);
assert.equal(a.weeks[0].estimated,null);
assert.equal(a.work.find(x=>x.name==='DB').estimate,null);
assert.equal(a.work.find(x=>x.mode==='added').estimate,null);
assert.equal(m.analyze([r[4]],[],today,12,'スクワット',2).summary.volume,null);
assert.equal(m.analyze([r[4]],[],today,12,'スクワット',2).recent.weight,null);
assert.equal(m.analyze([r[1]],[],today,12,'ベンチプレス',2).weeks.at(-1).best,100);
assert.equal(m.analyze([r[1]],[],today,12,'ベンチプレス',2).weeks.at(-1).estimate,95*1.1);
assert.equal(m.analyze([],[],'2026-01-01',4,'DB',1).weeks.at(-1).from,'2025-12-29');
assert.equal(m.analyze([lift('free',1,[ex('自重',0,8)])],[],today,4,'自重',1).summary.volume,0);
assert.equal(m.analyze([lift('free',1,[ex('自重',0,8)])],[],today,4,'自重',1).summary.peak,null);
console.log('PASS mixed loads, Epley bounds, 28-day BIG3, coverage, missing data and JST alignment');
