'use strict';
const LiftEditor = (() => {
  const M=LiftModel;
  const modeNames={total:'総重量',pair:'片手の重量 × 2',added:'自重への加重分'};
  const number=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:2});
  const spec=(name)=>name.split(' / ').map(x=>M.canonical(x));
  const line=(s,mode)=>`${number(s.kg)} kg${mode==='pair'?' × 2':''} × ${s.reps}回${s.warmup?'（準備）':''}`;
  const section=document.querySelector('#lift-editor');
  const form=document.querySelector('#record-form');
  let template=[], suggestedType=false;
  const uniqueNames=(items)=>Array.from(new Map(items.map(n=>[M.exerciseKey(n),n])).values());
  function library() {
    return uniqueNames([...M.big,...records().flatMap(r=>(r.exercises||[]).map(e=>M.canonical(e.name))),
      ...D.programs.flatMap(p=>p.exercises.flatMap(e=>spec(e.name)))]);
  }
  function last(name) {
    if(!name.trim())return;
    const key=M.exerciseKey(name);
    for(const r of records()) {
      if(isPlanned(r)||r.id===form.elements.recordId.value||r.date>form.elements.date.value)continue;
      const ex=r.exercises?.find(e=>M.exerciseKey(e.name)===key);
      if(ex)return {date:r.date,ex};
    }
  }
  function updateHint(block) {
    const input=block.querySelector('.lift-name');
    const previous=last(input.value);
    const mode=block.querySelector('select');
    const isBig=M.big.includes(M.canonical(input.value));
    if(!isBig && ![...block.querySelectorAll('input[type=number]')].some(i=>i.value)){
      mode.value=previous?.ex.mode || (input.value==='チンニング'?'added':'total');
    }
    if(isBig)mode.value='total';
    mode.disabled=isBig;
    block.querySelector('.lift-last').textContent=previous?
      `前回（${previous.date.slice(5).replace('-','/')}） ${line(previous.ex.sets.at(-1),previous.ex.mode)} ／ 全${previous.ex.sets.length}セット`:'';
    block.querySelector('[data-repeat]').hidden=!previous;
  }
  function setRow(row={}) {
    return `<div class="lift-set">
      <span class="set-no"></span>
      <input type="number" class="lift-kg" inputmode="decimal" required min="0" max="2000" step="0.01" placeholder="kg" value="${row.kg??''}">
      <input type="number" class="lift-reps" inputmode="numeric" required min="1" max="1000" step="1" placeholder="回" value="${row.reps??''}">
      <label><input type="checkbox" class="lift-warm" ${row.warmup?'checked':''}><span>準備</span></label>
      <button type="button" data-drop-set>×</button></div>`;
  }
  function add(name='',sets=[{}],mode='total',focus=true) {
    if(focus && suggestedType && !$('#lift-blocks').childElementCount){
      form.elements.type.value='strength';
      if(form.elements.name.value===D.schedule[dow(form.elements.date.value)].name){
        form.elements.name.value=name||'筋力トレーニング';
      }
    }
    $('#lift-blocks').insertAdjacentHTML('beforeend',`<div class="lift-block">
      <div class="lift-head"><input type="text" required maxlength="80" class="lift-name" list="lift-names" autocomplete="off" placeholder="種目名を選択・入力" value="${esc(name)}">
        <button type="button" class="lift-remove" data-drop-ex>削除</button></div>
      <div class="lift-options"><select aria-label="重量の入力方法">${Object.entries(modeNames).map(([v,l])=>
        `<option value="${v}" ${v===mode?'selected':''}>${l}</option>`).join('')}</select>
        <button type="button" data-repeat hidden>前回をコピー</button></div>
      <div class="lift-last"></div>
      <div class="lift-set lift-labels"><span>#</span><span>重量 (kg)</span><span>回数</span><span>準備</span><span></span></div>
      <div class="lift-rows">${sets.map(setRow).join('')}</div>
      <div class="lift-buttons"><button type="button" data-add-set>＋ セット</button><button type="button" data-clone>直前を複製</button></div>
      <div class="lift-sub"></div></div>`);
    const block=$('#lift-blocks').lastElementChild;
    updateHint(block);
    refresh();
    if(focus)block.querySelector(name?'.lift-kg':'.lift-name').focus();
  }
  function read(block) {
    const mode=block.querySelector('select').value;
    return {name:M.canonical(block.querySelector('.lift-name').value),mode,
      sets:Array.from(block.querySelectorAll('.lift-rows .lift-set'),row=>({
        kg:row.querySelector('.lift-kg').valueAsNumber,
        reps:row.querySelector('.lift-reps').valueAsNumber,
        warmup:row.querySelector('.lift-warm').checked
      }))};
  }
  function refresh() {
    const blocks=section.querySelectorAll('.lift-block');
    $('#lift-help').hidden=!blocks.length;
    let volume=0, count=0;
    blocks.forEach((block,i)=>{
      const exercise=read(block);
      const name=block.querySelector('.lift-name');
      name.setCustomValidity(name.value.trim()?'':'種目名を入力してください。');
      name.setAttribute('aria-label','種目名 '+(i+1));
      block.querySelectorAll('.lift-rows .lift-set').forEach((row,j)=>{
        const label=(exercise.name || '種目'+(i+1))+' セット'+(j+1);
        row.querySelector('.set-no').textContent=j+1;
        for(const [sel,n] of [['.lift-kg','重量 kg'],['.lift-reps','回数'],['.lift-warm','準備'],['button','削除']]){
          row.querySelector(sel).setAttribute('aria-label',label+' '+n);
        }
      });
      const complete=exercise.sets.filter(s=>Number.isFinite(s.kg)&&s.kg>=0&&s.kg<=2000&&Number.isInteger(s.reps)&&s.reps>0&&s.reps<=1000&&!s.warmup);
      const stats=M.totals(complete.map(s=>M.setStats(exercise,s)));
      volume+=stats.volume||0; count+=complete.length;
      block.querySelector('.lift-sub').textContent=`${exercise.sets.length}セット　負荷量 ${stats.volume==null?'—':number(stats.volume)+' kg'}${stats.peak?'　推定1RM '+number(+stats.peak.estimate.toFixed(1))+' kg':''}`;
    });
    $('#lift-total').textContent=blocks.length?`本セット ${count}　合計 ${number(M.round(volume))} kg`:'';
    $('#lift-error').textContent='';
  }
  function start(opts) {
    suggestedType=!opts.id && !opts.type;
    template=(opts.session?.sets||opts.sets||[]).filter(s=>s.done>0&&s.done<=100);
    section.innerHTML=`<div class="lift-title"><strong>種目・セット</strong><span id="lift-total"></span></div>
      <datalist id="lift-names">${library().map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>
      <button type="button" data-template ${!template.length||opts.exercises?.length?'hidden':''}>完了チェックから入力欄を作る</button>
      <p class="lift-hint">同じセッションの種目はまとめて追加できます。</p>
      <div class="lift-picks">${M.big.map((n,i)=>`<button type="button" data-preset="${i}">＋ ${n}</button>`).join('')}</div>
      <p id="lift-help" hidden>バーを含む総重量を入力します。自重のみは0 kg、ダンベル2個は「片手の重量 × 2」を選択。準備セットは集計から除きます。</p>
      <div id="lift-blocks"></div>
      <button type="button" data-add-ex>＋ 種目を追加</button>
      <div id="lift-error" role="alert"></div>`;
    for(const ex of opts.exercises||[])add(ex.name,ex.sets,ex.mode,false);
    if(opts.quickLift)add(opts.quickLift,[{}],last(opts.quickLift)?.ex.mode||'total',false);
  }
  section?.addEventListener('input',e=>{
    if(e.target.matches('.lift-name'))updateHint(e.target.closest('.lift-block'));
    refresh();
  });
  form?.elements.type.addEventListener('change',()=>{suggestedType=false;});
  form?.elements.date.addEventListener('change',()=>section.querySelectorAll('.lift-block').forEach(updateHint));
  section?.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset, block=b.closest('.lift-block');
    if('addEx' in d || 'preset' in d){
      add(M.big[d.preset]||'');
      return;
    }
    if('template' in d){
      for(const s of template) for(const n of spec(s.name)) {
        add(n,Array.from({length:s.done},()=>({})),n==='チンニング'?'added':'total',false);
      }
      b.hidden=true;
      $('#lift-blocks .lift-kg')?.focus();
      return;
    }
    if(!block)return;
    const rows=block.querySelector('.lift-rows');
    if('dropEx' in d || ('dropSet' in d && rows.children.length===1)) {
      if(![...rows.querySelectorAll('input[type=number]')].some(i=>i.value) || confirm('この種目の入力欄を削除しますか？'))block.remove();
    } else if('dropSet' in d)b.closest('.lift-set').remove();
    else if('clone' in d||'addSet' in d){
      const s='clone' in d ? read(block).sets.at(-1) : {};
      rows.insertAdjacentHTML('beforeend',setRow(Number.isFinite(s.kg)&&Number.isFinite(s.reps)?s:{}));
      if('addSet' in d)rows.lastElementChild.querySelector('.lift-kg').focus();
    } else if('repeat' in d){
      const previous=last(block.querySelector('.lift-name').value);
      if(!previous)return;
      if([...rows.querySelectorAll('input[type=number]')].some(i=>i.value) && !confirm('この種目を前回のセットで上書きしますか？'))return;
      rows.innerHTML=previous.ex.sets.map(setRow).join('');
      block.querySelector('select').value=previous.ex.mode;
      updateHint(block);
    }
    refresh();
  });
  function error(msg){
    $('#lift-error').textContent=msg;
    $('#lift-error').scrollIntoView({block:'center'});
    return null;
  }
  function collect(type) {
    const exercises=Array.from(section.querySelectorAll('.lift-block'),read);
    if(type==='recovery'&&exercises.length)return error('種目を記録する場合は「休養」以外の種別を選んでください。');
    if(exercises.length>40||exercises.reduce((n,e)=>n+e.sets.length,0)>250||JSON.stringify(exercises).length>25000)
      return error('記録が大きすぎます。種目やセットを分けて保存してください。');
    return exercises;
  }
  function detail(r){
    if(!r.exercises?.length)return '';
    const totals=M.totals(M.rows([r]));
    return `<div class="lift-detail"><h3>${isPlanned(r)?'予定':'実績'}　${totals.count||0}セット　${number(totals.volume||0)} kg</h3>
      ${r.exercises.map(ex=>`<div><b>${esc(ex.name)}</b> · ${modeNames[ex.mode]}<ol>${ex.sets.map(s=>{
        const v=M.setStats(ex,s);
        return `<li>${line(s,ex.mode)}${v.estimate!=null?'　推定1RM '+number(+v.estimate.toFixed(1))+' kg':''}</li>`;
      }).join('')}</ol></div>`).join('')}</div>`;
  }
  form?.closest('dialog').addEventListener('close',()=>{
    if(!form.closest('dialog').open)section.replaceChildren();
  });
  return {start,collect,detail,library,error};
})();
