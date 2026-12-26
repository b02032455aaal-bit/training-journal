'use strict';
const D = window.TRAINING_DATA;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
analysis:'<path d="M3 3v18h18M6 15l5-6 4 4 6-8"/><path d="M16 5h5v5"/>',
weekly:'<path d="M4 20h16M5 16v-5m5 5V4m5 12V8m5 8v-3"/>',
inbody:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8a10 10 0 0 1 10 0l-2 4a6 6 0 0 0-6 0L7 8zm5 3 1-3"/>',
lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
home:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',program:'<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h1M15 14h1M8 17h1"/>',logs:'<path d="M8 4H5a2 2 0 0 0-2 2v14h15V6a2 2 0 0 0-2-2h-3"/><rect x="7" y="2" width="7" height="4" rx="1"/><path d="M7 10h7M7 14h7M7 18h4"/>',guide:'<path d="M12 5c-4-3-8-2-9-1v15c4-1 6 0 9 2 3-2 5-3 9-2V4c-1-1-5-2-9 1v16"/>',check:'<path d="m5 12 4 4L19 6"/>',arrow:'<path d="M5 12h14M14 7l5 5-5 5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'};
const icon = n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[n]||icons.program}</svg>`;
const typeNames={strength:'筋力トレーニング',running:'ランニング',hybrid:'HYROX / F45',personal:'パーソナル',recovery:'リカバリー',other:'未分類'};
let today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date());
const dateObj = d=>new Date(d+'T12:00:00+09:00');
const toDate = d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(d);
const plusDays = (d,n)=>{const x=dateObj(d);x.setDate(x.getDate()+n);return toDate(x);};
const weekday = d=>new Intl.DateTimeFormat('ja-JP',{weekday:'short',timeZone:'Asia/Tokyo'}).format(dateObj(d));
const dow = d=>['日','月','火','水','木','金','土'].indexOf(weekday(d));
const monthLabel = m=>`${Number(m.slice(0,4))}年${Number(m.slice(5))}月`;
const dateLabel = d=>`${Number(d.slice(5,7))}/${Number(d.slice(8))}（${weekday(d)}）`;
const tag = t=>`<span class="tag ${esc(t)}">${esc(typeNames[t]||t)}</span>`;
const isPlanned = r=>r.status==='planned'||r.date>today;
const plannedBadge = r=>isPlanned(r)?'<span class="planned-badge">予定</span>':'';
const sourceDateLabel = D.sourceDate.replace(/-/g,'.');
const sourceSummary = ()=>`カレンダー確認日：${D.calendarDate.replace(/-/g,'.')} · ${D.sourceCoverage}、全${D.records.length}件。未来日付は予定として表示。同日・同名の別ページも原本どおりに掲載しています。`;
const STORE='training-journal-v1';
let storageError=false;
let saved={version:1,records:[],drafts:{}};
function validRecord(r){return r&&typeof r.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&!isNaN(dateObj(r.date))&&toDate(dateObj(r.date))===r.date&&typeof r.name==='string'&&r.name.length>0&&r.name.length<=100&&Object.hasOwn(typeNames,r.type)&&typeof(r.note??'')==='string'&&String(r.note??'').length<=2000&&(r.duration==null||Number.isFinite(r.duration)&&r.duration>0&&r.duration<=1440);}
let legacy=[], ready=false, syncing=false, writing=false, syncError='';
const draftsKey=STORE+'-drafts';
try {
  const raw=localStorage.getItem(STORE);
  if(raw){
    const v=JSON.parse(raw);
    if(v.version!==1||!Array.isArray(v.records)||!v.records.every(validRecord))throw Error();
    legacy=v.records;
    saved.drafts=v.drafts||{};
  }
  saved.drafts=JSON.parse(localStorage.getItem(draftsKey)||'null')||saved.drafts;
}catch{storageError=true;}
function persist(){
  try{localStorage.setItem(draftsKey,JSON.stringify(saved.drafts));}
  catch{storageError=true;toast('セットのチェックを端末に保存できませんでした。');}
}
async function workoutApi(method,body){
  const res=await fetch('/api/workouts',{method,cache:'no-store',redirect:'error',
    credentials:'same-origin',signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json','X-Journal-Action':'workouts'},
    body:body?JSON.stringify(body):undefined});
  if(!res.ok)throw Error(String(res.status));
  return res.json();
}
async function mergeWorkouts(rows){
  let added=0;
  for(let i=0;i<rows.length;){
    const batch=[];
    let bytes=0;
    while(i<rows.length && batch.length<250){
      const row={...rows[i],origin:'local',status:rows[i].status||'recorded'};
      const size=new TextEncoder().encode(JSON.stringify(row)).length+1;
      if(batch.length && bytes+size>800000)break;
      batch.push(row);bytes+=size;i++;
    }
    added+=(await workoutApi('POST',{records:batch})).added.length;
  }
  return added;
}
async function refreshWorkouts(){
  const {records:rows}=await workoutApi('GET');
  if(!Array.isArray(rows)||!rows.every(validRecord))throw Error();
  D.records=rows.filter(r=>r.origin==='notion').sort((a,b)=>Number(a.id.slice(7))-Number(b.id.slice(7)));
  saved.records=rows.filter(r=>r.origin==='local');
  ready=true;
}
async function syncWorkouts(){
  if(!navigator.onLine||syncing||writing||document.querySelector('dialog[open]'))return;
  syncing=true;
  syncError='';
  try{
    if(!ready){
      const state=await workoutApi('POST',{init:true});
      if(!state.backupAt){
        const warn=document.createElement('div');
        warn.className='storage-warning';warn.setAttribute('role','alert');
        warn.textContent='本日のバックアップを確認できません。Cloudflareの実行ログを確認してください。';
        $('main').before(warn);
      }
    }
    if(legacy.length){
      const marker=STORE+'-migrated';
      const ids=JSON.stringify(legacy.map(r=>r.id));
      if(localStorage.getItem(marker)!==ids){
        const added=await mergeWorkouts(legacy);
        try{localStorage.setItem(marker,ids);}catch{storageError=true;}
        toast('端末から'+added+'件を追加。同じIDはクラウドの記録を維持しました。');
      }
      legacy=[];
    }
    await refreshWorkouts();
  }catch{
    syncError='トレーニング記録の同期に失敗しました。ログインと通信を確認して再読み込みしてください。端末の元データは残っています。';
  }finally{
    syncing=false;
    if(currentView!=='inbody' && !document.querySelector('dialog[open]'))render();
    $('.save-status').textContent=syncError?'記録の同期に失敗':'トレーニング記録をD1に保存';
  }
}
window.addEventListener('online',syncWorkouts);
async function changeWorkout(record,old,remove=false){
  if(!navigator.onLine){window.alert('オフラインです。接続が戻ったら、もう一度操作してください。');return false;}
  if(!ready||syncing||writing){window.alert('同期完了後に再度お試しください。');return false;}
  writing=true;
  const dialog=$(remove?'#detail-dialog':'#record-dialog');
  dialog.inert=true;
  try{
    if(old?.origin==='notion'){
      const {revision}=await workoutApi('PUT',{id:old.id,revision:old.revision,exercises:record.exercises});
      Object.assign(old,{exercises:record.exercises,revision});
      return true;
    }
    const result=await workoutApi(remove?'DELETE':'PUT',{id:record.id,record,revision:old?.revision??0});
    saved.records=saved.records.filter(r=>r.id!==record.id);
    if(!remove)saved.records.push({...record,revision:result.revision});
    return true;
  }catch(e){
    const msg=e.message==='400'?'保存できません。重量、回数、種目名を確認してください。':e.message==='409'?'他の端末で更新済みです。再読み込みして確認してください。':'保存を確認できません。通信とログインを確認し、再読み込みしてください。';
    window.alert(msg);
    return false;
  }finally{writing=false;dialog.inert=false;}
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && currentView!=='inbody')syncWorkouts();
});
function records(){return [...D.records,...saved.records].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));}
let selectedDay=today, autoRest=false;
let runMode='zone2',runElapsed=0,runHeartRate='';
let activeProgram='back', calendarMonth=today.slice(0,7), currentView='overview', recordFilter={q:'',type:'',month:''}, pendingSession=null;
let toastTimeout;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('#toast').classList.remove('visible'),3800);}
const routes=[['overview','home','ホーム'],['programs','program','プログラム'],['calendar','calendar','カレンダー'],['weekly','weekly','週間レポート'],['analysis','analysis','トレーニング分析'],['logs','logs','トレーニング記録'],['inbody','inbody','InBody 体組成'],['guide','guide','ガイド & データ']];
$('#mobile-nav').innerHTML=routes.filter(([id])=>!['inbody','guide'].includes(id)).map(([id,i,label])=>`<a href="#${id}" data-nav="${id}">${icon(i)}<span>${({overview:'ホーム',programs:'メニュー',calendar:'予定表',logs:'記録',weekly:'週間',analysis:'分析'})[id]}</span></a>`).join('');
$('#nav').innerHTML=routes.map(([id,i,label])=>`<a href="#${id}" data-nav="${id}">${icon(i)}<span>${label}</span></a>`).join('');
function refreshDateLabel(){$('#today-label').textContent=new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'long',day:'numeric',weekday:'short',timeZone:'Asia/Tokyo'}).format(dateObj(today));}
refreshDateLabel();
function heading(title,subtitle,label=''){return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div>${label?`<span class="heading-tag">${label}</span>`:''}</div>`;}
function programCard(p,active=false){
  const total=p.exercises.reduce((n,e)=>n+e.sets,0);
  return `<button class="program-card ${p.color} ${active?'active':''}" data-program="${p.id}" aria-pressed="${active}">
    <span class="program-art"><img src="assets/${p.id}.png" alt="" loading="lazy" width="320" height="320"></span>
    <span class="program-card-copy"><span class="program-card-kicker">${p.tag} <span>· ${p.day}</span></span><strong>${p.name}</strong><span class="program-card-meta">${p.exercises.length}種目 <i></i> ${total}セット</span></span>
    <span class="program-card-action" aria-hidden="true">${active?'選択中':'開く'} <span>${active?'✓':'↗'}</span></span>
  </button>`;
}
function recordRow(r){return `<button class="record-row" data-record="${esc(r.id)}"><div class="record-date"><strong>${r.date.slice(8)}</strong><span>${r.date.slice(5,7)}月 ${weekday(r.date)}</span></div><div><h3>${esc(r.name)} ${plannedBadge(r)}</h3>${Analysis.brief(r)}<p>${r.duration?`${r.duration}分`:'時間未記録'} · ${r.origin==='notion'?'Notionから取込':'このサイトで記録'}</p></div>${tag(r.type)}<span class="arrow">›</span></button>`;}
function renderOverview(){const m=today.slice(0,7),monthRecords=records().filter(r=>r.date.startsWith(m)&&!isPlanned(r)),monthPlans=records().filter(r=>r.date.startsWith(m)&&isPlanned(r));const dates=new Set(monthRecords.map(r=>r.date));const daily=D.schedule[dow(today)];const monday=plusDays(today,-((dow(today)+6)%7));return heading('今日も、一歩ずつ。','毎日のトレーニングを、ひとつの場所に。','自分のペースで、着実に。')+`<div class="dashboard-top"><section class="hero"><div class="hero-copy"><span class="eyebrow">BUILD YOUR NEXT CHAPTER</span><h2>積み重ねを、<br>次の強さに。</h2><p>プログラムを選んで、今日の一歩を記録しよう。</p><a class="button primary" href="#programs">プログラムを見る <span>→</span></a></div><div class="hero-art"><img src="assets/chest.png" alt="インクラインダンベルプレスをするトレーニングイラスト" width="512" height="512" fetchpriority="high"></div></section><section class="today-card"><span class="section-label"><span class="dot"></span>今日のルーティン · ${weekday(today)}曜日</span><h3>${daily.name}</h3><p>${daily.detail}</p><span class="tag ${daily.type}">${daily.program?'筋力トレーニング':esc(typeNames[daily.type])}</span><button class="text-button" ${daily.program?`data-program="${daily.program}"`:'data-action="new-record"'}>今日のメニューを${daily.program?'開く':'記録'} <span>→</span></button></section></div>${Progress.summary(monthRecords.length,dates.size,monthPlans.length)}${Analysis.link()}<section><div class="section-head"><div><h2>今週のスケジュール</h2><p>Q3の曜日別ルーティンを表示</p></div><a class="text-button" href="#calendar">カレンダーへ <span>→</span></a></div><div class="week-strip">${Array.from({length:7},(_,i)=>{const d=plusDays(monday,i),s=D.schedule[dow(d)],n=Progress.count(d),plans=records().filter(r=>r.date===d&&isPlanned(r)).length;return `<button class="day-card ${d===today?'today':''}" data-day="${d}" aria-label="${dateLabel(d)} ${s.name} 実施${n}回 予定${plans}件"><span class="day-top"><span>${s.day}</span><strong class="day-number">${Number(d.slice(8))}</strong>${d===today?'<span class="today-pill">TODAY</span>':''}</span><span class="day-name">${s.name}</span><span class="day-type ${n?'has-record':''}"><i></i>${n?`実施 ${n}回`:plans?`予定 ${plans}件`:'記録なし'}</span></button>`;}).join('')}</div></section><div class="dashboard-bottom"><section><div class="section-head"><div><h2>マイプログラム</h2><p>イラストから選んで、トレーニングを始めよう</p></div><a class="text-button" href="#programs">すべて見る <span>→</span></a></div><div class="program-list">${D.programs.map(p=>programCard(p)).join('')}</div>${runningLink()}</section><section><div class="section-head"><div><h2>最近の記録</h2><p>小さな積み重ねを振り返る</p></div><a class="text-button" href="#logs">すべて見る <span>→</span></a></div><div class="recent-list">${records().filter(r=>!isPlanned(r)).slice(0,4).map(recordRow).join('')}</div></section></div>`;}
function draft(){if(Routines.loaded()&&(saved.drafts[activeProgram]?.revision||0)!==Routines.version(activeProgram))saved.drafts[activeProgram]={revision:Routines.version(activeProgram),date:today,checks:[]};if(!saved.drafts[activeProgram]||saved.drafts[activeProgram].date!==today)saved.drafts[activeProgram]={revision:Routines.version(activeProgram),date:today,checks:[]};if(!Array.isArray(saved.drafts[activeProgram].checks))saved.drafts[activeProgram].checks=[];return saved.drafts[activeProgram];}
function programTypeNav(running=false){return `<nav class="program-type-nav" aria-label="メニューの種類"><a href="#programs/back" ${!running?'aria-current="page"':''}>筋力トレーニング</a><a href="#programs/running" ${running?'aria-current="page"':''}>ランニング</a></nav>`;}
function runningLink(){return `<a class="running-link" href="#programs/running"><span class="running-link-icon">${icon('clock')}</span><span><strong>自分の心拍に合わせるランニング</strong><small>Zone 2 · 60分 / 原本のペース走</small></span><span class="running-link-value">136–147 <small>bpm</small></span></a>`;}
const CustomMenus = (() => {
  const key = STORE + '-menus-v1';
  const form = $('#record-form');
  let editing = null;
  function valid(m) {
    return m && typeof m.id==='string' && /^[a-f0-9-]{36}$/.test(m.id) &&
      validRecord({...m,date:today}) && m.name.trim() && m.type!=='recovery' &&
      Array.isArray(m.exercises) && m.exercises.length>0 && m.exercises.length<=40 &&
      m.exercises.every(e=>e && typeof e.name==='string' && e.name.trim() && e.name.length<=80 &&
        ['total','pair','added'].includes(e.mode) && Array.isArray(e.sets) && e.sets.length &&
        e.sets.every(s=>s && Number.isFinite(s.kg) && s.kg>=0 && s.kg<=2000 &&
          Number.isInteger(s.reps) && s.reps>0 && s.reps<=1000 && typeof s.warmup==='boolean'));
  }
  let menus=null, busy=false, failed=false;
  const read=()=>menus;
  async function api(method,body){
    const res=await fetch('/api/workouts?collection=menus',{method,cache:'no-store',
      credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'application/json','X-Journal-Action':'menus'},
      body:body?JSON.stringify(body):undefined});
    if(res.status===409)return null;
    if(!res.ok)throw Error('クラウドに接続できません。ログインと通信状態を確認してください。');
    return res.json();
  }
  async function refresh(){
    if(busy || document.hidden)return;
    busy=true;
    const before=JSON.stringify([menus,failed]);
    try{
      let data=await api('GET');
      if(!Array.isArray(data.menus))throw Error();
      let raw;
      try{raw=localStorage.getItem(key);}catch{}
      if(raw){
        const legacy=JSON.parse(raw);
        if(!Array.isArray(legacy)||!legacy.every(valid))throw Error();
        for(const menu of legacy){
          // Existing IDs including deleted rows never overwrite newer cloud data.
          const result=await api('PUT',{menu,id:menu.id,revision:0});
          if(result && result.revision!==1)throw Error();
        }
        data=await api('GET');
        if(!Array.isArray(data.menus))throw Error();
        if(localStorage.getItem(key)===raw)localStorage.removeItem(key);
      }
      if(!data.menus.every(m=>valid(m)&&Number.isInteger(m.revision)))throw Error();
      menus=data.menus;
      failed=false;
    }catch{failed=true;}
    finally{busy=false;}
    if(currentView==='programs' && before!==JSON.stringify([menus,failed])){
      const node=$('#custom-panel');
      if(node)node.outerHTML=panel();
    }
  }
  async function write(menu,previous){
    if(busy)throw Error('同期中です。もう一度お試しください。');
    busy=true;
    const id=previous?.id||menu.id;
    try{
      const result=await api(menu?'PUT':'DELETE',{id,menu,revision:previous?.revision||0});
      if(!result){
        failed=true;
        throw Error('別の端末で変更されました。閉じて最新のメニューを確認してください。');
      }
      if(!Number.isInteger(result.revision))throw Error('保存結果を確認できません。');
      menus=menus.filter(m=>m.id!==id);
      if(menu)menus.push({...menu,revision:result.revision});
    }finally{busy=false;if(failed)void refresh();}
  }
  window.addEventListener('focus',refresh);
  window.addEventListener('online',refresh);
  document.addEventListener('visibilitychange',refresh);
  document.addEventListener('close',refresh,true);
  window.addEventListener('hashchange',refresh);
  setInterval(()=>{if(currentView==='programs')void refresh();},30000);
  queueMicrotask(refresh);
  function panel() {
    const all=read();
    if(!all)return `<p id="custom-panel" class="storage-warning">${failed?'メニュー同期に失敗しました。':'カスタムメニューを同期中…'} <button class="button secondary" data-menu="sync">再同期</button></p>`;
    return `<section id="custom-panel" class="panel" style="padding:18px;margin:16px 0">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
        <div><h3 style="margin:0">カスタムメニュー</h3><small>${failed?'同期失敗・前回の内容を表示中':'本人専用クラウドで同期'} <button class="button secondary" data-menu="sync">再同期</button></small></div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          <button class="button secondary" data-menu="copy">「${esc(D.programs.find(p=>p.id===activeProgram).name)}」をコピー</button>
          <button class="button primary" data-menu="new">＋ 新規作成</button>
        </div>
      </div>
      ${all.map(m=>`<div data-mid="${m.id}" style="border-top:1px solid #dde4ef;margin-top:16px;padding-top:14px;overflow-wrap:anywhere">
        <strong>${esc(m.name)}</strong> · ${m.exercises.length}種目 · ${m.exercises.reduce((n,e)=>n+e.sets.length,0)}セット
        <p style="margin:6px 0 12px;font-size:14px">${m.exercises.map(e=>esc(e.name)).join(' → ')}</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          <button class="button primary" data-menu="use">記録する</button>
          <button class="button secondary" data-menu="plan">予定に追加</button>
          <button class="button secondary" data-menu="edit">編集</button>
          <button class="button secondary" data-menu="remove">削除</button>
        </div></div>`).join('')}</section>`;
  }
  function configure(opts) {
    editing=opts.menuDraft || null;
    const draft=!!editing;
    for(const name of ['date','status','effort']){
      form.elements[name].closest('label').style.display=draft?'none':'';
    }
    form.querySelector('.eyebrow').textContent=draft?'CUSTOM MENU':'TRAINING LOG';
    form.querySelector('.form-caption').textContent=draft?
      '本人専用のクラウドに保存されます。実績や予定には追加されません。':'本人専用のクラウドに保存されます。Notionへは反映されません。';
    form.querySelector('[type=submit]').textContent=draft?'メニューを保存':'記録を保存';
    if(draft){
      $('#record-title').textContent=editing.id?'カスタムメニューを編集':'カスタムメニューを作成';
      form.elements.name.value=opts.name||'';
      $('#lift-editor .lift-hint').textContent='目標の重量と回数を入力します。自重は0 kgです。';
    }
    if(!opts.id && !opts.session && !opts.quickLift && !draft){
      const all=read();
      if(all?.length){
        const label=document.createElement('label');
        label.className='full';
        label.innerHTML='カスタムメニュー<select><option value="">保存したメニューを選択</option>'+
          all.map((m,i)=>`<option value="${i}">${esc(m.name)}</option>`).join('')+'</select>';
        label.querySelector('select').onchange=event=>{
          const m=all[event.target.value];
          event.target.value='';
          if(!m || !confirm('日付とステータスを維持し、メニューと入力内容を置き換えますか？'))return;
          form.elements.name.value=m.name;
          form.elements.type.value=m.type;
          form.elements.duration.value=m.duration||'';
          form.elements.note.value=m.note||'';
          LiftEditor.start(m);
        };
        label.dataset.picker='';
        form.elements.name.closest('label').before(label);
      }
    }
  }
  async function save(data,exercises) {
    const m={id:editing.id||crypto.randomUUID(),name:data.get('name').trim(),
      type:data.get('type'),duration:Number(data.get('duration'))||null,note:data.get('note').trim(),exercises};
    if(!valid(m))return LiftEditor.error('メニュー名、種目、重量、回数を入力してください。');
    $('#record-dialog').inert=true;
    try {await write(m,editing.id?editing:null);}
    catch(e){return LiftEditor.error(e.message);}finally{$('#record-dialog').inert=false;}
    $('#record-dialog').close();
    render();
    toast('カスタムメニューを保存しました。');
  }
  document.addEventListener('click',async event=>{
    const b=event.target.closest('[data-menu]');
    if(!b)return;
    const action=b.dataset.menu;
    if(action==='sync'){await refresh();return toast(failed?'同期に失敗しました。':'同期しました。');}
    if(action==='new')return openRecord({menuDraft:{},type:'strength'});
    if(action==='copy'){
      const p=D.programs.find(x=>x.id===activeProgram);
      const exercises=p.exercises.flatMap(e=>e.name.split(' / ').map(name=>({
        name,mode:name==='チンニング'?'added':e.name.includes('ダンベル')?'pair':'total',
        sets:Array.from({length:e.sets},()=>({reps:/^\d+$/.test(e.reps)?Number(e.reps):''}))
      })));
      return openRecord({menuDraft:{},name:p.name+'（コピー）',type:'strength',exercises});
    }
    const menu=read()?.find(m=>m.id===b.closest('[data-mid]').dataset.mid);
    if(!menu){render();return toast('メニューを再確認してください。');}
    if(action==='remove'){
      if(!confirm('「'+menu.name+'」を削除しますか？ 保存済みの記録と予定は残ります。'))return;
      try {await write(null,menu);render();toast('メニューを削除しました。');}
      catch(e){toast(e.message);}
      return;
    }
    const {name,type,duration,note,exercises}=menu;
    openRecord({name,type,duration,note,exercises,menuDraft:action==='edit'?menu:null,
      status:action==='plan'?'planned':'recorded'});
  });
  const section=$('#lift-editor');
  new MutationObserver(changes=>{
    if(!changes.some(c=>c.target.id==='lift-blocks'))return;
    for(const block of section.querySelectorAll('.lift-block')){
      if(block.querySelector('[data-move]'))continue;
      block.querySelector('.lift-buttons').insertAdjacentHTML('beforeend',
        '<button type="button" data-move="up">↑ 上へ</button><button type="button" data-move="down">↓ 下へ</button>');
      block.querySelector('.lift-buttons').style.flexWrap='wrap';
    }
  }).observe(section,{childList:true,subtree:true});
  section.addEventListener('click',event=>{
    const b=event.target.closest('[data-move]');
    if(!b)return;
    const block=b.closest('.lift-block');
    if(b.dataset.move==='up')block.previousElementSibling?.before(block);
    else block.nextElementSibling?.after(block);
    block.querySelector('.lift-kg').dispatchEvent(new Event('input',{bubbles:true}));
    b.focus();
  });
  return {panel,configure,save,isDraft:()=>!!editing};
})();

const Routines=(()=>{
  const originals=JSON.parse(JSON.stringify(D.programs));
  let state=[],loaded=false,busy=false,failed=false;
  const get=id=>state.find(r=>r.id===id);
  const version=id=>get(id)?.revision||0;
  const original=id=>originals.find(p=>p.id===id);
  async function request(body){
    const res=await fetch('/api/workouts?collection=routines',{method:body?'PUT':'GET',cache:'no-store',
      credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'application/json','X-Journal-Action':'routines'},
      body:body?JSON.stringify(body):undefined});
    if(res.status===409)throw Error('別の端末で更新されました。閉じて再同期してください。');
    if(!res.ok)throw Error('保存できません。通信環境と入力内容を確認してください。');
    return res.json();
  }
  function apply(next){
    state=next;
    for(const p of D.programs){
      const savedRows=get(p.id)?.exercises;
      p.exercises=savedRows?.length?savedRows.map(({name,weight,reps,sets,rest,targets})=>{
        const art=originals.flatMap(x=>x.exercises).find(e=>e.name===name);
        return {image:art?.image||'assets/'+p.id+'.png',artWide:art?.artWide,name,weight,reps,sets,rest,targets};
      }):original(p.id).exercises;
    }
    if(['overview','programs'].includes(currentView)&&location.hash!=='#programs/running')render();
  }
  async function sync(){
    if(busy||document.hidden||document.querySelector('dialog[open]'))return;
    busy=true;
    try{
      const {menus}=await request();
      if(!Array.isArray(menus))throw Error();
      const changed=!loaded||failed||JSON.stringify(menus)!==JSON.stringify(state);
      loaded=true;failed=false;
      if(changed)apply(menus);
    }catch{if(!failed){failed=true;if(currentView==='programs')render();}}
    finally{busy=false;}
  }
  function controls(p){
    return `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:16px">
      <button class="button primary" data-routine="edit" ${loaded?'':'disabled'}>通常メニューを編集</button>
      ${get(p.id)?.exercises.length?'<button class="button secondary" data-routine="reset">初期設定に戻す</button>':''}
      <small>${failed?'同期失敗':!loaded?'同期中…':get(p.id)?.exercises.length?'カスタム済み · クラウド保存':'標準設定'}</small>
      <button class="muted-button" data-routine="sync">再読み込み</button></div>`;
  }
  const field=(label,key,value,attrs='maxlength="60"')=>`<label style="font-size:13px;min-width:0">${label}<input required data-key="${key}" ${attrs} value="${esc(value)}" style="display:block;width:100%;min-width:0;box-sizing:border-box;padding:9px 5px;font-size:16px;border:1px solid #cad6e7;border-radius:8px;margin-top:4px"></label>`;
  function card(e){
    const box=document.createElement('section');
    box.style.cssText='border:1px solid #dae2ef;border-radius:14px;padding:12px;margin:12px 0';
    box.innerHTML=`${field('種目名','name',e.name,'maxlength="80" list="routine-names"')}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0">
      ${field('重量（kg・自重など）','weight',e.weight)}${field('回数','reps',e.reps)}
      ${field('セット数','sets',e.sets,'type="number" min="1" max="100"')}
      ${field('休憩（秒）','rest',e.rest,'type="number" min="1" max="3600"')}</div>
      <details><summary style="cursor:pointer;padding:8px 0">セット別に変更</summary><small>空欄は上の設定を使用</small><div></div></details>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${['↑ 上へ','↓ 下へ','削除'].map((v,i)=>`<button class="button secondary" type="button" data-sort="${i}">${v}</button>`).join('')}</div>`;
    const list=box.querySelector('details div'),count=box.querySelector('[data-key=sets]');
    function adjust(){
      if(!count.checkValidity())return;
      const n=Number(count.value);
      while(list.children.length<n){
        const i=list.children.length,t=e.targets?.[i];
        list.insertAdjacentHTML('beforeend',`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">${field((i+1)+'セット目 重量','kg',t?.weight||'').replace('required','')}${field('回数','rep',t?.reps||'').replace('required','')}</div>`);
      }

      [...list.children].forEach((r,i)=>r.style.display=i>=n?'none':'grid');
    }
    count.oninput=adjust;adjust();
    return box;
  }
  function edit(p){
    const revision=version(p.id);
    const dialog=document.createElement('dialog');
    dialog.style.cssText='width:min(600px,96vw);max-height:90dvh;overflow:auto;margin:auto;padding:16px;border:0;border-radius:18px;color:#183252';
    dialog.innerHTML=`<form><h2>${esc(p.name)}を編集</h2><p>重量と回数は全セット共通です。異なるセットだけ個別に指定できます。</p>
      <datalist id="routine-names">${LiftEditor.library().map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>
      <div data-list></div><button type="button" class="button secondary" data-more>＋ 種目を追加</button>
      <div style="position:sticky;bottom:-16px;background:white;padding:12px 0;display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end">
      <div role="alert" style="width:100%;color:#a32a36"></div><button type="button" data-close class="button secondary">キャンセル</button><button class="button primary">変更を保存</button></div></form>`;
    dialog.addEventListener('cancel',event=>{if(dialog.inert)event.preventDefault();});
    const list=dialog.querySelector('[data-list]');
    list.append(...p.exercises.map(card));
    dialog.querySelector('[data-more]').onclick=()=>{
      const box=card({name:'',weight:'',reps:'',sets:3,rest:60});
      list.append(box);box.querySelector('input').focus();
    };
    list.onclick=ev=>{
      const b=ev.target.closest('[data-sort]');if(!b)return;
      const box=b.closest('section');
      if(b.dataset.sort==='0')box.previousElementSibling?.before(box);
      if(b.dataset.sort==='1')box.nextElementSibling?.after(box);
      if(b.dataset.sort==='2'&&confirm('この種目を通常メニューから外しますか？'))box.remove();
    };
    dialog.querySelector('form').onsubmit=async ev=>{
      ev.preventDefault();
      const rows=[...list.children].map(box=>{
        const val=(k,x=box)=>x.querySelector('[data-key='+k+']').value.trim();
        const sets=Number(val('sets'));
        const targets=[...box.querySelector('details div').children].slice(0,sets).map(x=>({weight:val('kg',x),reps:val('rep',x)}));
        return {name:val('name'),weight:val('weight'),reps:val('reps'),rest:Number(val('rest')),sets,targets};
      });
      const alert=dialog.querySelector('[role=alert]');
      if(!rows.length||rows.length>40||rows.some(e=>!e.name||!e.weight||!e.reps)||rows.reduce((n,e)=>n+e.sets,0)>250){
        alert.textContent='種目名・重量・回数を入力し、1〜40種目、合計250セット以内にしてください。';return;
      }
      dialog.inert=true;
      try{if(await save(p.id,revision,rows))dialog.close();}
      catch(e){alert.textContent=e.message;}
      finally{dialog.inert=false;}
    };
    dialog.onclose=()=>{dialog.remove();sync();};
    document.body.append(dialog);dialog.showModal();
  }
  async function save(id,revision,exercises){
    if(busy)throw Error('同期中です。もう一度お試しください。');
    if(saved.drafts[id]?.checks?.length&&!confirm('変更するとこのメニューの完了チェックがリセットされます。続けますか？'))return false;
    busy=true;
    try{
      const menu={id,exercises};
      const result=await request({id,revision,menu});
      if(result.revision!==revision+1)throw Error('保存結果を確認できません。');
      apply([...state.filter(x=>x.id!==id),{...menu,revision:result.revision}]);
      toast(exercises.length?'通常メニューを保存しました。':'初期設定に戻しました。');
      return true;
    }finally{busy=false;}
  }
  document.addEventListener('click',async ev=>{
    const action=ev.target.closest('[data-routine]')?.dataset.routine;
    if(!action)return;
    const p=D.programs.find(x=>x.id===activeProgram);
    if(action==='sync'){await sync();return toast(failed?'同期できませんでした。':'通常メニューを再読み込みしました。');}
    if(action==='edit')return edit(p);
    if(action==='reset'&&confirm('この通常メニューを初期設定に戻しますか？')){
      try{await save(p.id,version(p.id),[]);}catch(e){toast(e.message);sync();}
    }
  });
  window.addEventListener('focus',sync);window.addEventListener('online',sync);
  document.addEventListener('visibilitychange',sync);
  setInterval(()=>{if(currentView==='programs')sync();},30000);
  queueMicrotask(sync);
  return {controls,version,loaded:()=>loaded};
})();

function goalWeight(w){return /^\d+(\.\d+)?$/.test(w)?w+' kg':w;}
function sessionProgram(){
  const p=D.programs.find(x=>x.id===activeProgram), edits=draft().edits||{};
  return {...p,exercises:p.exercises.map((base,i)=>{
    const e={...base,...edits[i]};
    return {...e,targets:Array.from({length:e.sets},(_,n)=>e.targets?.[n]||{})};
  })};
}
function editSession(i){
  const p=sessionProgram(), d=draft(), e=p.exercises[i];
  const dialog=document.createElement('dialog');
  dialog.style.cssText='width:min(92vw,410px);margin:auto;padding:22px;border:0;border-radius:18px;color:#172946;max-height:90dvh;overflow:auto';
  dialog.innerHTML=`<form style="display:grid;gap:14px">
    <h3>${esc(e.name)}</h3><p>今回のセッションのみ変更します。</p>
    ${[['weight','重量（kg）'],['reps','回数'],['sets','セット数']].map(([key,label])=>
      `<label style="display:grid;gap:5px">${label}<input style="font-size:16px;width:100%;padding:10px;border:1px solid #ccd5e1;border-radius:9px" name="${key}" required maxlength="60" ${key==='sets'?'type="number" min="1" max="100" step="1"':''}></label>`).join('')}
    ${e.targets.some(t=>t.weight||t.reps)?'<small>重量・回数を変更すると、変更した項目を全セットに適用します。</small>':''}
    <div role="alert" style="color:#aa3434"></div>
    <div style="display:flex;justify-content:flex-end;gap:12px"><button type="button" data-close class="button secondary">キャンセル</button><button class="button primary" type="submit">変更を適用</button></div></form>`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  const form=dialog.querySelector('form'), fields=form.elements;
  for(const k of ['weight','reps','sets'])fields[k].value=e[k];
  form.onsubmit=event=>{
    event.preventDefault();
    const fail=msg=>dialog.querySelector('[role=alert]').textContent=msg;
    if(p.id!==activeProgram||draft()!==d)return fail('メニューが更新されました。開き直してください。');
    const weight=fields.weight.value.trim(),reps=fields.reps.value.trim(),sets=Number(fields.sets.value);
    if(!weight||!reps||Number(weight)<0||Number(reps)<=0)return fail('重量と回数を確認してください。');
    if(d.checks.some(k=>k.startsWith(i+'-')&&Number(k.split('-')[1])>=sets))
      return fail('削除するセットの完了チェックを先に外してください。');
    if(p.exercises.reduce((s,x,j)=>s+(j===i?sets:x.sets)*x.name.split(' / ').length,0)>250)
      return fail('合計250セット以内にしてください。');
    const targets=Array.from({length:sets},(_,n)=>({
      weight:weight===e.weight?e.targets[n]?.weight||'':'',
      reps:reps===e.reps?e.targets[n]?.reps||'':''
    }));
    (d.edits??={})[i]={weight,reps,sets,targets};
    persist();dialog.close();render();
    document.querySelector('[data-session-edit="'+i+'"]')?.focus({preventScroll:true});
  };
  dialog.showModal();fields.weight.select();
}
document.addEventListener('click',event=>{
  const b=event.target.closest('[data-session-edit]');
  if(b)editSession(Number(b.dataset.sessionEdit));
});
function sessionKg(value){
  const match=String(value).normalize('NFKC').trim().match(/^(?:加重\s*)?\+?\s*(\d+(?:\.\d+)?)\s*(?:kg)?$/i);
  return match?Number(match[1]):'';
}
function renderPrograms(){
  const p=sessionProgram(), checks=draft().checks;
  const total=p.exercises.reduce((n,e)=>n+e.sets,0), minRest=Math.min(...p.exercises.map(e=>e.rest)), maxRest=Math.max(...p.exercises.map(e=>e.rest));
  return heading('マイプログラム','メニューを選び、今日のセットを積み重ねる。',`2026 Q3 · ${sourceDateLabel}確認`)+programTypeNav()+`
    ${CustomMenus.panel()}
    <div class="program-tabs" aria-label="プログラムを選ぶ">${D.programs.map(x=>programCard(x,x.id===p.id)).join('')}</div>
    <section class="panel program-panel">
      <div class="program-feature ${p.color}"><div class="program-feature-copy"><span class="eyebrow">${p.en}</span><h2>${p.name}</h2><p>${p.day}のルーティン</p><div class="program-metrics"><div><strong>${p.exercises.length}</strong><span>種目</span></div><div><strong>${total}</strong><span>セット</span></div><div><strong>${minRest===maxRest?minRest:minRest+'–'+maxRest}</strong><span>休憩 / 秒</span></div></div></div><img src="assets/${p.id}.png" alt="${p.name}のトレーニングイメージ" width="320" height="320"></div>
      ${Routines.controls(p)}
      <details class="program-origin"><summary>原本メニューの補足を確認</summary><p>${p.note}</p><a href="https://intriguing-snake-5bf.notion.site/${p.source}" target="_blank" rel="noopener noreferrer">Notionの原本を見る ↗</a></details>
      ${p.warmup?`<div class="warmup"><strong>ウォーミングアップ</strong><ul>${p.warmup.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''}
      <div class="exercise-toolbar"><div><h3>今日のエクササイズ</h3><p>「編集」で今回の重量・回数・セット数を変更できます。数字をタップしてセット完了を記録。</p></div><label class="auto-rest"><input type="checkbox" id="auto-rest" ${autoRest?'checked':''}><span>完了後に休憩タイマー</span></label></div>
      <div class="exercise-list">${p.exercises.map((e,i)=>{const done=checks.filter(k=>k.startsWith(i+'-')).length;return `
        <article class="exercise-item ${e.artWide?'has-pair':''} ${done===e.sets?'completed':''}" data-exercise="${i}"><div class="exercise-art ${p.color}"><span class="exercise-index" aria-hidden="true">${String(i+1).padStart(2,'0')}</span><img src="${esc(e.image)}" alt="${esc(e.name)}のイラスト" loading="lazy" width="320" height="320"></div><div class="exercise-body"><div class="exercise-title" style="flex-wrap:wrap"><div><h3>${esc(e.name)}</h3>${e.alt?`<p>${e.alt}</p>`:''}</div><button type="button" data-session-edit="${i}" aria-label="${esc(e.name)}の重量・回数・セット数を編集" style="align-self:flex-start;color:#345edb;background:#f0f5ff;border:0;border-radius:9px;padding:10px 13px;white-space:nowrap;font-weight:600">編集</button><span class="exercise-completion" data-completion="${i}">${done===e.sets?'完了 ✓':`${done} / ${e.sets}`}</span></div>
          <div class="exercise-prescription"><span><small>重量</small><strong>${esc(goalWeight(e.weight))}</strong></span><span><small>回数</small><strong>${esc(e.reps)}<em> 回</em></strong></span><span><small>セット</small><strong>${e.sets}<em> set</em></strong></span></div>
          ${e.targets?.some(t=>t.weight||t.reps)?`<p style="font-size:14px;line-height:1.8;overflow-wrap:anywhere">${e.targets.map((t,i)=>t.weight||t.reps?esc((i+1)+'セット目　'+goalWeight(t.weight||e.weight)+' × '+(t.reps||e.reps)+'回'):'').filter(Boolean).join('<br>')}</p>`:''}
          <div class="exercise-controls"><div class="set-buttons">${Array.from({length:e.sets},(_,n)=>`<label class="set-check"><input type="checkbox" data-set="${i}-${n}" data-seconds="${e.rest}" aria-label="${esc(e.name)} セット${n+1}完了" ${checks.includes(`${i}-${n}`)?'checked':''}><span><b>${n+1}</b><i>✓</i></span></label>`).join('')}</div><button class="rest-button" data-rest="${e.rest}" aria-label="${esc(e.name)} 休憩${e.rest}秒を開始">${icon('clock')} <span>${e.rest}秒 休憩</span></button></div>
        </div></article>`;}).join('')}</div>
      <div class="session-bottom"><div class="session-progress-copy"><span class="session-label">今日の進捗</span><div class="session-count"><strong id="checked-count">${checks.length}</strong> / ${total} <span>セット完了</span></div><div class="progress-track" role="progressbar" aria-label="セットの完了状況" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${checks.length}"><i id="session-progress" style="width:${checks.length/total*100}%"></i></div></div><div class="session-actions"><button class="muted-button" data-action="reset-draft">リセット</button><button class="button primary" data-action="save-session" ${checks.length?'':'disabled'}>セッションを保存 ${icon('check')}</button></div></div>
      <p class="session-caption">チェックは端末に保存されます。「セッションを保存」で種目ごとの実績を入力できます。</p>
    </section>`;
}
function renderCalendar(){
  const start=calendarMonth+'-01', first=plusDays(start,-dow(start));
  const end=new Date(Number(calendarMonth.slice(0,4)),Number(calendarMonth.slice(5)),0).getDate(), cells=Math.ceil((dow(start)+end)/7)*7;
  const dayRecords=records().filter(r=>r.date===selectedDay);
  return heading('トレーニングカレンダー','日付を選んで、その日の記録を確認。新しい記録もここから。')+`
    <section class="panel calendar-panel"><div class="calendar-heading"><h2>${monthLabel(calendarMonth)}</h2><div class="calendar-controls"><button class="icon-button" data-month="-1" aria-label="前の月">‹</button><button class="button secondary small" data-action="calendar-today">今月</button><button class="icon-button" data-month="1" aria-label="次の月">›</button></div></div>
    <div class="calendar-grid">${['日','月','火','水','木','金','土'].map(d=>`<div class="calendar-dow">${d}</div>`).join('')}${Array.from({length:cells},(_,i)=>{const d=plusDays(first,i), list=records().filter(r=>r.date===d);return `<div class="calendar-cell ${d.startsWith(calendarMonth)?'':'outside'} ${d===today?'is-today':''} ${d===selectedDay?'selected-day':''}"><button class="cal-day" data-calendar-day="${d}" aria-pressed="${d===selectedDay}" aria-label="${dateLabel(d)}の記録${list.length}件を表示">${Number(d.slice(8))}</button>${list.map(r=>`<button class="cal-event ${r.type}" data-record="${esc(r.id)}" aria-label="${dateLabel(d)} ${esc(r.name)}${isPlanned(r)?' 予定':''}">${isPlanned(r)?'予定 · ':''}${esc(r.name)}</button>`).join('')}<div class="cal-dots" aria-hidden="true">${list.map(r=>`<i class="${r.type}"></i>`).join('')}</div></div>`;}).join('')}</div>
    <div class="legend">${Object.entries(typeNames).filter(([k])=>k!=='recovery').map(([k,v])=>`<span class="${k}"><i></i>${v}</span>`).join('')}</div></section>
    <section class="panel calendar-day-detail"><div class="section-head"><div><h2>${dateLabel(selectedDay)}の記録</h2><p>${dayRecords.length}件のトレーニング</p></div><button class="button primary small" data-add-date="${selectedDay}">＋ 記録を追加</button></div>${dayRecords.length?dayRecords.map(recordRow).join(''):'<div class="empty">この日の記録はまだありません。</div>'}</section>
    <p class="source-caption">${sourceSummary()}</p>`;
}
function filteredRecords(){const q=recordFilter.q.toLowerCase();return records().filter(r=>(!q||(r.name+' '+(r.note||'')+' '+(r.exercises||[]).map(ex=>ex.name).join(' ')).toLowerCase().includes(q))&&(!recordFilter.type||r.type===recordFilter.type)&&(!recordFilter.month||r.date.startsWith(recordFilter.month)));}
function recordTable(){const r=filteredRecords();return r.length?`<div class="mobile-record-list">${r.map(recordRow).join('')}</div><div class="table-wrap"><table class="records-table"><thead><tr><th>日付</th><th>メニュー</th><th>種別</th><th>時間</th><th>保存元</th></tr></thead><tbody>${r.map(x=>`<tr><td>${x.date.slice(0,4)} / ${dateLabel(x.date)}</td><td><button class="record-name" data-record="${esc(x.id)}">${esc(x.name)} ${plannedBadge(x)}${Analysis.brief(x)}</button></td><td>${tag(x.type)}</td><td>${x.duration?x.duration+' 分':'—'}</td><td><span class="tag">${x.origin==='notion'?'Notion':'D1'}</span></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">条件に合う記録がありません。条件を変更するか、新しい記録を追加してください。</div>';}
function renderLogs(){return heading('トレーニング記録','メニューや種目から、これまでの記録と予定を確認。',`${records().length}件 · うち予定${records().filter(isPlanned).length}件`)+`<div class="toolbar"><input class="search-input" id="record-search" aria-label="記録を検索" placeholder="メニュー・種目・メモで検索…" value="${esc(recordFilter.q)}"><select id="type-filter" aria-label="種別で絞り込む"><option value="">すべての種別</option>${Object.entries(typeNames).map(([k,v])=>`<option value="${k}" ${recordFilter.type===k?'selected':''}>${v}</option>`).join('')}</select><input type="month" id="month-filter" aria-label="月で絞り込む" value="${recordFilter.month}"><button class="button secondary small" data-action="clear-filters">解除</button></div><section class="panel" id="records-container">${recordTable()}</section><p class="source-caption">予定は実施回数に含めません。実施後に記録を編集して「実施済み」にしてください。原本の同日・同名の別ページも掲載しています。このサイトで追加した記録は、詳細画面から編集できます。</p>`;}
function renderGuide(){return heading('ガイド & データ','メニューの使い方と、記録を長く使い続けるための設定。')+`<div class="guide-grid"><section class="panel"><span class="eyebrow">QUICK START</span><h2>今日のセッションを始める</h2><ol class="steps-list"><li><b>01</b><div><strong>プログラムを選ぶ</strong>胸上部、背中・肩、脚・上腕の3メニューから選択。</div></li><li><b>02</b><div><strong>セットをチェックする</strong>各セットの数字を押して完了。自動タイマーをオンにすると、セット完了後に休憩が始まります。</div></li><li><b>03</b><div><strong>セッションを記録する</strong>「完了チェックから入力欄を作る」で実際の重量・回数を入力できます。チェックのみの保存も可能です。</div></li></ol><a class="button primary" href="#programs">プログラムを開く →</a><h3>週間ルーティン（2026 Q3）</h3><dl class="schedule-list">${D.schedule.map(s=>`<dt>${s.day}</dt><dd>${s.name}${['personal','recovery','hybrid'].includes(s.type)?' · '+s.detail:''}</dd>`).join('')}</dl></section><section class="panel"><span class="eyebrow">YOUR DATA</span><h2>記録の保存とバックアップ</h2><p>記録は本人専用のD1に保存されます。各端末で再読み込みすると最新の記録を取得します。未保存のセットチェックは端末ごとに保持します。</p><button class="button secondary" data-action="export">バックアップを書き出す ↓</button><label class="button secondary file-label" for="import-file">バックアップを読み込む ↑</label><input class="import-input" type="file" id="import-file" accept="application/json,.json"><p class="guide-note">各ブラウザの旧記録は初回接続時に統合します。同じIDは削除履歴を含めD1を優先します。旧サイトはJSONを書き出してここで読み込んでください。保存済みのトレーニング記録を定期的にJSONファイルへ書き出してください。Notion取込分へのセット追記はD1の日次バックアップにのみ含まれます。未保存セッションのチェックは書き出し対象外です。読み込み時は、同じIDの記録を重複させず統合します。</p><h3>週間レポートとInBody</h3><p><a class="text-button" href="#weekly">週間レポート</a>では月曜日から日曜日までの実施回数と日数を確認できます。<a class="text-button" href="#inbody">InBody</a>はサイト所有者がログインして利用します。測定値はサーバーに保存し、トレーニング記録のバックアップには含めません。</p><h3>Notionから取り込んだ範囲</h3><p>プログラム確認日：${sourceDateLabel}<br>プログラム：2026年Q3の3メニュー。Q4欄は内容未登録のため、Q3を継続掲載しています。<br>実績カレンダーは2026年12月12日に再確認。全${D.records.length}件（9月2件・10月22件・11月9件）。11月22日の空白ページは除外し、11月30日の「胸」は実施未確認のため予定のままです。12月は12日まで名前のある記録はありません。<br>同日・同名でも別のNotionページは別件として表示します。「朝」は種別の記載がないため未分類としています。時間・実施セットの詳細は取り込んでいません。</p><a class="text-button" href="${D.sourceUrl}" target="_blank" rel="noopener noreferrer">Notionの原本を確認する ↗</a></section><section class="panel full-span"><span class="eyebrow">RUNNING REFERENCE</span><h2>ペース走の基本構成</h2>${runningLink()}<p>元ページのペース走ガイドから、セッションの時間構成を整理しています。</p><div class="pace-box"><div><strong>3 min</strong><span>ウォームアップ / 軽いジョグ</span></div><div><strong>20–40 min</strong><span>本練習 / 一定ペース</span></div><div><strong>3 min</strong><span>クールダウン / 軽いジョグ</span></div></div><div class="source-caption"><span>負荷やペースの詳細は原本を参照してください。</span><a href="https://intriguing-snake-5bf.notion.site/3c7406b659bd8023ba97eb500d381927" target="_blank" rel="noopener noreferrer">ペース走ガイドライン ↗</a></div><div class="source-caption"><span>その他の原本資料</span><a href="https://intriguing-snake-5bf.notion.site/1-13a406b659bd809580dff053a271ba04" target="_blank" rel="noopener noreferrer">1日目標身体活動量 ↗</a></div></section></div>`;}
function render(){const hash=location.hash.slice(1).split('/');currentView=routes.some(r=>r[0]===hash[0])?hash[0]:'overview';if(hash[1]&&D.programs.some(p=>p.id===hash[1]))activeProgram=hash[1];document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===currentView);if(a.dataset.nav===currentView)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});document.body.dataset.view=currentView;$('#page-crumb').textContent=routes.find(r=>r[0]===currentView)[2];$('#main').innerHTML=(syncError?'<div class="storage-warning">'+syncError+'</div>':'')+(storageError?'<div class="storage-warning">保存済みデータを読み込めない、または保存領域が利用できない状態です。バックアップをご確認ください。</div>':'')+(currentView==='programs'&&hash[1]==='running'?renderRunning():({overview:renderOverview,programs:renderPrograms,calendar:renderCalendar,weekly:Progress.weekly,inbody:Progress.bodyView,analysis:Analysis.view,logs:renderLogs,guide:renderGuide}[currentView])());Progress.afterRender();const tabs=$('.program-tabs'),active=tabs?.querySelector('.active');if(tabs&&active&&tabs.scrollWidth>tabs.clientWidth)tabs.scrollLeft=Math.max(0,active.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-active.clientWidth)/2);$('#sidebar').classList.remove('open');$('#mobile-menu').setAttribute('aria-expanded','false');}
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
function openRecord(opts={}){
  pendingSession=opts.session||null;
  const f=$('#record-form'), fields=f.elements;
  const annotation=opts.origin==='notion';
  f.querySelector('[data-picker]')?.remove();
  f.reset();
  f.classList.toggle('annotation',annotation);
  for(const field of f.querySelectorAll('.form-grid>label>*'))field.disabled=annotation;
  fields.recordId.value=opts.id||'';
  fields.date.value=opts.date||today;
  fields.status.value=isPlanned(opts)?'planned':'recorded';
  fields.status.options[0].disabled=fields.date.value>today;
  fields.name.value=opts.name||D.schedule[dow(opts.date||today)].name;
  fields.type.value=opts.type||D.schedule[dow(opts.date||today)].type;
  fields.duration.value=opts.duration||'';
  fields.effort.value=opts.effort||'';
  fields.note.value=opts.note||'';
  $('#record-title').textContent=annotation?opts.date+'　'+opts.name:opts.id?'記録を編集':'トレーニングを記録';
  $('#session-summary').hidden=!pendingSession;
  $('#session-summary').textContent=pendingSession?`${pendingSession.count}セットの完了チェックを一緒に保存します。`:'';
  LiftEditor.start(opts);
  CustomMenus.configure(opts);
  $('#record-dialog').showModal();
  $('#record-dialog').scrollTop=0;
  if(opts.quickLift)$('#lift-blocks .lift-kg')?.focus();
}
function annotationFor(r){
  if(r.origin!=='notion'||isPlanned(r)||r.type==='other')return null;
  const key=name=>name.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  return Progress.sessions().find(x=>x.origin==='notion'&&x.date===r.date&&key(x.name)===key(r.name));
}
function openDetail(id){const r=records().find(r=>r.id===id);if(!r)return;const annotation=annotationFor(r);$('#detail-content').innerHTML=`<div class="dialog-heading"><div><span class="eyebrow">TRAINING RECORD</span><h2 id="detail-title">${esc(r.name)}</h2></div><button class="icon-button" data-close aria-label="閉じる">×</button></div><div class="detail-meta"><span>${r.date.slice(0,4)}年 ${dateLabel(r.date)}</span>${tag(r.type)}${plannedBadge(r)}</div>${isPlanned(r)?'<p class="planned-notice">予定のため、実施回数には含まれません。</p>':''}<div class="detail-meta"><span>時間：${r.duration?esc(r.duration)+'分':'未記録'}</span><span>体感強度：${esc(r.effort||'未記録')}</span></div>${LiftEditor.detail(annotation||r)}<p class="detail-note">${esc(annotation?.exercises?.length?'セット実績はこの日誌で追記しています。Notionの原本は変更していません。':r.note||'メモはありません。')}</p>${Array.isArray(r.sets)?`<div class="detail-sets">完了セット<ul>${r.sets.map(s=>`<li>${esc(s.name)}：${esc(s.done)} / ${esc(s.total)}セット（目標 ${esc(s.weight)} × ${esc(s.reps)}回）</li>`).join('')}</ul><p>目標の指定値は総負荷量に含みません。</p></div>`:''}<div class="dialog-actions">${r.origin==='notion'&&isPlanned(r)&&r.date<=today?'<button class="button secondary" data-copy-plan="'+esc(r.id)+'">実施を記録</button>':''}${annotation?`<button class="button secondary" data-edit="${esc(annotation.id)}">${annotation.exercises?.length?'セットを編集':'セットを追記'}</button>`:''}${r.origin==='notion'?`<a class="button secondary" href="${esc(r.source)}" target="_blank" rel="noopener noreferrer">Notionの記録を見る ↗</a>`:`<button class="muted-button" data-delete="${esc(r.id)}">記録を削除</button><button class="button secondary" data-edit="${esc(r.id)}">記録を編集</button>`}<button class="button primary" data-close>閉じる</button></div>`;$('#detail-dialog').showModal();$('#detail-dialog').scrollTop=0;}
$('#record-form').elements.date.addEventListener('change',e=>{
  const status=$('#record-form').elements.status;
  status.options[0].disabled=e.target.value>today;
  if(status.options[0].disabled)status.value='planned';
});
$('#record-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const form=new FormData(e.target);
  const id=form.get('recordId'), old=records().find(r=>r.id===id);
  if(id&&!old)return LiftEditor.error('記録が見つかりません。再読み込みしてください。');
  const exercises=LiftEditor.collect(old?.origin==='notion'?old.type:form.get('type'));
  if(!exercises)return;
  if(CustomMenus.isDraft())return CustomMenus.save(form,exercises);
  const record=old?.origin==='notion'?{...old,exercises}:{
    ...(old||{}),id:id||'local-'+(crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')),
    origin:'local',status:form.get('date')>today?'planned':form.get('status'),
    date:form.get('date'),name:form.get('name').trim(),type:form.get('type'),
    duration:form.get('duration')?Number(form.get('duration')):null,
    effort:form.get('effort'),note:form.get('note').trim(),exercises
  };
  if(!validRecord(record))return LiftEditor.error('日付・メニュー名・時間を確認してください。');
  if(pendingSession)record.sets=pendingSession.sets;
  if(JSON.stringify(record).length>32000)return LiftEditor.error('記録が大きすぎます。種目やセットを分けて保存してください。');
  if(!await changeWorkout(record,old))return;
  if(pendingSession){saved.drafts[pendingSession.program]={date:today,checks:[]};persist();}
  $('#record-dialog').close();pendingSession=null;render();
  toast(id?'記録を更新しました。':'トレーニングを記録しました。');
});
document.addEventListener('click',async e=>{const b=e.target.closest('button,a,[data-close]');if(!b)return;if(b.hasAttribute('data-close')){b.closest('dialog').close();return;}if(b.dataset.program){activeProgram=b.dataset.program;const next='#programs/'+activeProgram;if(location.hash===next)render();else location.hash=next;}if(b.dataset.record)openDetail(b.dataset.record);if(b.dataset.delete){if(b.dataset.confirm!=='yes'){b.dataset.confirm='yes';b.textContent='削除を確定';return;}const old=saved.records.find(r=>r.id===b.dataset.delete);if(!old||!await changeWorkout(old,old,true))return;$('#detail-dialog').close();render();toast('記録を削除しました。');}if(b.dataset.edit){const r=records().find(r=>r.id===b.dataset.edit);$('#detail-dialog').close();if(r)openRecord(r);}if(b.dataset.rest)startTimer(Number(b.dataset.rest));if(b.dataset.addDate)openRecord({date:b.dataset.addDate});if(b.dataset.day){selectedDay=b.dataset.day;calendarMonth=b.dataset.day.slice(0,7);location.hash='calendar';}if(b.dataset.calendarDay){selectedDay=b.dataset.calendarDay;render();}if(b.dataset.month){const d=new Date(Number(calendarMonth.slice(0,4)),Number(calendarMonth.slice(5))-1+Number(b.dataset.month),1,12);calendarMonth=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;selectedDay=calendarMonth+'-01';render();}const a=b.dataset.action;if(a==='new-record')openRecord(currentView==='analysis'?{type:'strength',name:'筋力トレーニング'}:{});if(a==='calendar-today'){calendarMonth=today.slice(0,7);selectedDay=today;render();}if(a==='clear-filters'){recordFilter={q:'',type:'',month:''};render();}if(a==='reset-draft'){draft().checks=[];persist();render();toast('セットのチェックをリセットしました。');}if(a==='save-session'){const p=sessionProgram(),c=draft().checks;if(!c.length)return;const exercises=p.exercises.every(e=>e.targets)?p.exercises.flatMap((e,i)=>e.name.split(' / ').map(name=>({name,mode:name==='チンニング'?'added':e.name.includes('ダンベル')?'pair':'total',sets:e.targets.flatMap((t,n)=>c.includes(i+'-'+n)?[{kg:sessionKg(t.weight||e.weight),reps:/^\d+$/.test(t.reps||e.reps)?Number(t.reps||e.reps):''}]:[])})).filter(x=>x.sets.length)):[];openRecord({name:p.name,type:'strength',exercises,session:{program:p.id,count:c.length,sets:p.exercises.map((x,i)=>({name:x.name,done:c.filter(k=>k.startsWith(i+'-')).length,total:x.sets,weight:x.weight,reps:x.reps}))}});}if(a==='export'){if(!ready||syncing||writing){toast('同期後に再試行してください。');return;}const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),records:saved.records},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),link=document.createElement('a');link.href=u;link.download=`training-journal-${today}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(u),1000);toast('バックアップを書き出しました。');}});
document.addEventListener('change',async e=>{const el=e.target;if(el.id==='auto-rest')autoRest=el.checked;if(el.dataset.set){const d=draft(),key=el.dataset.set;d.checks=el.checked?[...new Set([...d.checks,key])]:d.checks.filter(k=>k!==key);persist();const total=sessionProgram().exercises.reduce((n,x)=>n+x.sets,0);$('#checked-count').textContent=d.checks.length;$('#session-progress').style.width=d.checks.length/total*100+'%';$('.progress-track').setAttribute('aria-valuenow',d.checks.length);document.querySelector('[data-action="save-session"]').disabled=!d.checks.length;const p=sessionProgram();p.exercises.forEach((x,i)=>{const n=d.checks.filter(k=>k.startsWith(i+'-')).length;document.querySelector('[data-completion="'+i+'"]').textContent=n===x.sets?'完了 ✓':n+' / '+x.sets;document.querySelector('[data-exercise="'+i+'"]').classList.toggle('completed',n===x.sets);});if(el.checked&&autoRest)startTimer(Number(el.dataset.seconds));}if(el.id==='type-filter'||el.id==='month-filter'){recordFilter[el.id==='type-filter'?'type':'month']=el.value;$('#records-container').innerHTML=recordTable();}if(el.id==='import-file'){if(!navigator.onLine){el.value='';toast('接続が戻ってから読み込んでください。');return;}const file=el.files[0];if(!file)return;try{if(file.size>2*1024*1024)throw Error('large');const v=JSON.parse(await file.text());if(v.version!==1||!Array.isArray(v.records)||v.records.length>10000||!v.records.every(validRecord))throw Error('invalid');const existing=new Set(saved.records.map(r=>r.id));const fresh=v.records.filter(r=>{if(existing.has(r.id)||!r.id.startsWith('local-'))return false;existing.add(r.id);return true;}).map(r=>({...r,origin:'local'}));if(!ready||syncing||writing){toast('同期後に再試行してください。');return;}writing=true;try{const added=await mergeWorkouts(fresh);await refreshWorkouts();toast(added+'件追加。重複・削除済みは除外しました。');}catch{toast('取込を完了できません。再読み込みして件数を確認してください。');}finally{writing=false;}render();}catch(err){toast('このバックアップは読み込めません。書き出したJSONファイルを選んでください。');}el.value='';}});
document.addEventListener('input',e=>{if(e.target.id==='record-search'){recordFilter.q=e.target.value;$('#records-container').innerHTML=recordTable();}});
$('#mobile-menu').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#mobile-menu').setAttribute('aria-expanded',String(open));});
document.addEventListener('click',e=>{if(innerWidth<=760&&!e.target.closest('#sidebar')&&!e.target.closest('#mobile-menu')){$('#sidebar').classList.remove('open');$('#mobile-menu').setAttribute('aria-expanded','false');}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#sidebar').classList.remove('open');$('#mobile-menu').setAttribute('aria-expanded','false');}});
let timerEnd=0,timerRemaining=0,timerRunning=false,timerInterval;
function paintTimer(){if(timerRunning)timerRemaining=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));$('#timer-display').textContent=String(Math.floor(timerRemaining/60)).padStart(2,'0')+':'+String(timerRemaining%60).padStart(2,'0');if(timerRemaining===0&&timerRunning){timerRunning=false;clearInterval(timerInterval);$('#timer-pause').textContent='↻';$('#timer-pause').setAttribute('aria-label','タイマーを再開');toast('休憩時間が終わりました。');}}
function startTimer(seconds){timerRemaining=seconds;timerEnd=Date.now()+seconds*1000;timerRunning=true;$('#timer').hidden=false;$('#timer-pause').textContent='Ⅱ';$('#timer-pause').setAttribute('aria-label','タイマーを一時停止');clearInterval(timerInterval);timerInterval=setInterval(paintTimer,250);paintTimer();}
$('#timer-pause').addEventListener('click',()=>{if(timerRunning){paintTimer();timerRunning=false;clearInterval(timerInterval);$('#timer-pause').textContent='▷';$('#timer-pause').setAttribute('aria-label','タイマーを再開');}else startTimer(timerRemaining||60);});
$('#timer-close').addEventListener('click',()=>{clearInterval(timerInterval);timerRunning=false;$('#timer').hidden=true;});
$('#record-dialog').addEventListener('cancel',e=>{if(writing)e.preventDefault();});
document.addEventListener('close',()=>{
  if(!ready||syncError)syncWorkouts();
},true);
Progress.init();
render();

syncWorkouts();
