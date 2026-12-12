'use strict';
// Pure calculations shared by the editor, detail view and analysis.
const LiftModel = (() => {
  const big = ['スクワット', 'ベンチプレス', 'デッドリフト'];
  const aliases = [
    ['バーベルスクワット','バーベルスクワット(高レップ)','バックスクワット','squat','barbellsquat','backsquat','sq'],
    ['バーベルベンチプレス','フラットベンチプレス','benchpress','barbellbenchpress','bp'],
    ['バーベルデッドリフト','コンベンショナルデッドリフト','deadlift','barbelldeadlift','dl']
  ];
  const key = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  const names = new Map(big.flatMap((name,i) => [name,...aliases[i]].map(a => [key(a),name])));
  const canonical = name => names.get(key(name)) || name.trim().replace(/\s+/g,' ');
  const exerciseKey = name => key(canonical(name));
  const round = n => Math.round(n * 100) / 100;
  const sum = (rows,field) => rows.length ? round(rows.reduce((n,r)=>n+r[field],0)) : null;
  function best(rows, field) {
    return rows.reduce((b,r)=>r[field] != null && (!b || r[field]>b[field] ||
      (r[field]===b[field] && r.date>b.date)) ? r : b,null);
  }
  function setStats(exercise, set) {
    const kg = round(set.kg * (exercise.mode==='pair' ? 2 : 1));
    const estimate = set.warmup || exercise.mode==='added' || !kg || set.reps>10
      ? null : set.reps===1 ? kg : kg*(1+set.reps/30);
    return {kg, reps:set.reps, volume:round(kg*set.reps), estimate};
  }
  function rows(records) {
    const list=[];
    for(const r of records) {
      for(const ex of r.exercises || []) {
        const name = canonical(ex.name);
        for(const s of ex.sets) {
          if(s.warmup)continue;
          list.push({...setStats(ex,s),name,key:exerciseKey(name),date:r.date,id:r.id,mode:ex.mode});
        }
      }
    }
    return list;
  }
  function totals(sets) {
    return {volume:sum(sets,'volume'),count:sets.length || null,reps:sum(sets,'reps'),
      max:best(sets,'kg'), peak:best(sets,'estimate')};
  }
  function triad(sets) {
    const lifts=big.map(name=>totals(sets.filter(r=>r.key===exerciseKey(name) && r.mode==='total' && r.kg>0)));
    return {lifts,
      weight:lifts.every(v=>v.max) ? round(lifts.reduce((n,v)=>n+v.max.kg,0)) : null,
      estimated:lifts.every(v=>v.peak) ? lifts.reduce((n,v)=>n+v.peak.estimate,0) : null};
  }
  const stampDay = stamp => stamp.slice(0,4)+'-'+stamp.slice(4,6)+'-'+stamp.slice(6,8);
  const shift = (date,days) => new Date(Date.parse(date)+86400000*days).toISOString().slice(0,10);
  const monday = date => shift(date,-((new Date(date).getUTCDay()+6)%7));
  // Input contains the same completed, deduplicated sessions as the weekly report.
  function analyze(sessions, readings, date, length, exercise, field) {
    const start=shift(monday(date),-7*(length-1));
    const logs=sessions.filter(r=>r.date<=date && r.date>=shift(start,-21) &&
      r.status!=='planned' && r.type!=='recovery');
    const sets=rows(logs), selected=exerciseKey(exercise);
    const daily=new Map();
    for(const row of readings) {
      const day=stampDay(row[0]);
      if(day<start || day>date) continue;
      if(!daily.has(day) || daily.get(day)[0]<row[0])daily.set(day,row);
    }
    const weeks=Array.from({length},(_,i)=>{
      const from=shift(start,i*7), end=i===length-1 ? date : shift(from,6);
      const within = x => x.date>=from && x.date<=end;
      const events=logs.filter(within), work=sets.filter(within);
      const part=work.filter(s=>s.key===selected);
      const {weight,estimated}=triad(sets.filter(s=>s.date>=shift(end,-27) && s.date<=end));
      const days=[...daily].filter(([d,r])=>d>=from && d<=end && r[field]!=null);
      const value=days.length ? days.reduce((n,[,r])=>n+r[field],0)/days.length : null;
      const training=totals(work), single=totals(part);
      return {from,end,events,sessions:events.length,days:days.length,value,
        count:training.count,volume:training.volume,weight,estimated,
        best:single.max?.kg??null,estimate:single.peak?.estimate??null,
        load:single.volume,sets:single.count};
    });
    const work=sets.filter(s=>s.date>=start);
    return {weeks,start,work,activity:logs.filter(r=>r.date>=start),summary:totals(work),
      recent:triad(sets.filter(s=>s.date>=shift(date,-27)))};
  }
  return {big,canonical,exerciseKey,round,rows,totals,triad,analyze,setStats,shift};
})();
