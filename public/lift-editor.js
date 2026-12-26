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
      mode.value=previous?.ex.mode || catalog.find(row=>row[1]===input.value)?.[3] || (input.value==='チンニング'?'added':'total');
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
  function bulkEdit(block){
    const rows=block.querySelector('.lift-rows');
    const work=[...rows.children].filter(row=>!row.querySelector('.lift-warm').checked);
    const popup=document.createElement('dialog');
    popup.setAttribute('aria-labelledby','bulk-title');
    popup.style.cssText='width:min(430px,94vw);padding:20px;border:0;border-radius:18px;color:#172b49;margin:auto';
    popup.innerHTML=`<form style="display:grid;gap:14px">
      <h3 id="bulk-title" style="margin:0;overflow-wrap:anywhere">${esc(read(block).name||'種目')}の一括設定</h3>
      <small>${modeNames[read(block).mode]} · 準備セットは変更しません。</small>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
      ${[['重量 (kg)','kg',0,2000,0.01],['回数','reps',1,1000,1],['セット数','count',1,250,1]].map(([title,key,min,max,step])=>
        `<label style="font-size:13px">${title}<input style="display:block;width:100%;box-sizing:border-box;border:1px solid #becde1;border-radius:8px;padding:10px 5px;font-size:16px;margin-top:6px" name="${key}" type="number" inputmode="${key==='kg'?'decimal':'numeric'}" required min="${min}" max="${max}" step="${step}"></label>`).join('')}
      </div>
      <small>指定した内容で本セットをすべて置き換えます。適用後も1セットずつ変更できます。</small>
      <div role="alert" style="color:#a12a30"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
        <button class="button secondary" type="button">キャンセル</button>
        <button class="button primary" type="submit">適用する</button>
      </div></form>`;
    document.body.append(popup);
    const editor=popup.querySelector('form'), fields=editor.elements;
    for(const key of ['kg','reps']){
      const values=new Set(work.map(row=>row.querySelector('.lift-'+key).value));
      if(values.size===1)fields[key].value=[...values][0];
      else if(values.size>1)fields[key].placeholder='複数';
    }
    fields.count.value=work.length===1 && !fields.kg.value && !fields.reps.value?3:work.length||3;
    popup.querySelector('button').onclick=()=>popup.close();
    popup.onclose=()=>popup.remove();
    editor.onsubmit=event=>{
      event.preventDefault();
      const count=fields.count.valueAsNumber;
      if(section.querySelectorAll('.lift-rows .lift-set').length-work.length+count>250){
        popup.querySelector('[role=alert]').textContent='全種目の合計を250セット以内にしてください。';
        return;
      }
      const row=setRow({kg:fields.kg.valueAsNumber,reps:fields.reps.valueAsNumber});
      for(let i=0;i<work.length;i++){
        if(i<count)work[i].outerHTML=row;
        else work[i].remove();
      }
      if(count>work.length)rows.insertAdjacentHTML('beforeend',row.repeat(count-work.length));
      refresh();
      popup.close();
    };
    popup.showModal();
    fields.kg.focus();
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
      <button type="button" data-bulk style="width:100%;padding:11px 4px;margin:8px 0;background:#eaf1ff;color:#214a92;font-weight:700;border-radius:9px;white-space:normal">重量・回数・セット数を一括設定</button>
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
  // Curated Japanese labels and related muscle groups. Guides stay on MuscleWiki.
  const catalog=[
    ['胸筋','ベンチプレス','barbell-bench-press'],
    ['胸筋','インクラインバーベルベンチプレス','barbell-incline-bench-press'],
    ['胸筋','ダンベルベンチプレス','dumbbell-bench-press','pair'],
    ['胸筋','インクラインダンベルプレス','dumbbell-incline-bench-press','pair'],
    ['広背筋','ラットプルダウン','machine-pulldown'],
    ['広背筋','ベントオーバーロウ','barbell-bent-over-row'],
    ['僧帽筋','ダンベルシュラッグ','dumbbell-shrug','pair'],
    ['腰・臀筋・ハムストリングス','デッドリフト','barbell-deadlift'],
    ['肩','ダンベルサイドレイズ','dumbbell-lateral-raise','pair'],
    ['肩','ダンベルショルダープレス','dumbbell-overhead-press','pair'],
    ['上腕二頭筋','バーベルカール','barbell-curl'],
    ['上腕二頭筋','ダンベルカール','dumbbell-curl'],
    ['上腕二頭筋','ダンベルハンマーカール','dumbbell-hammer-curl'],
    ['上腕三頭筋','バーベルスカルクラッシャー','barbell-skullcrusher'],
    ['上腕三頭筋・胸筋','ケーブルベンチプレス','cable-bench-press'],
    ['腹筋','クランチ','crunches'],
    ['腹筋','プレートシットアップ','plate-situp'],
    ['腹筋','バンドクランチ','band-crunch'],
    ['大腿四頭筋・臀筋','スクワット','barbell-squat'],
    ['大腿四頭筋','レッグエクステンション','machine-leg-extension'],
    ['大腿四頭筋・臀筋','ゴブレットスクワット','dumbbell-goblet-squat'],
    ['臀筋','バーベルヒップスラスト','barbell-hip-thrust'],
    ['ハムストリングス・臀筋','ルーマニアンデッドリフト','barbell-romanian-deadlift'],
    ['ハムストリングス・臀筋','ダンベルルーマニアンデッドリフト','dumbbell-romanian-deadlift','pair'],
    ['ハムストリングス','バンドレッグカール','band-leg-curl'],
    ['ふくらはぎ','スタンディングカーフレイズ','machine-standing-calf-raises'],
    ['ふくらはぎ','シーテッドカーフレイズ','machine-seated-calf-raises']
  ];
  const groups=['胸筋','広背筋','僧帽筋','腰','肩','上腕二頭筋','上腕三頭筋','腹筋','大腿四頭筋','臀筋','ハムストリングス','ふくらはぎ'];
  function browse(){
    return `<details style="background:#f4f7fe;border-radius:12px;padding:12px;margin:12px 0" id="exercise-browser">
      <summary style="cursor:pointer;font-weight:700;color:#204889">部位から種目を選ぶ</summary>
      <select id="muscle-filter" aria-label="トレーニング部位" style="width:100%;margin:12px 0 8px;font-size:16px">
        <option value="">全部位</option>${groups.map(g=>`<option>${g}</option>`).join('')}
      </select>
      <input type="search" id="exercise-query" aria-label="種目検索" placeholder="種目名で検索（例：ダンベル）" style="width:100%;font-size:16px">
      <div id="exercise-options" style="max-height:245px;overflow:auto;margin:8px 0"></div>
      <a href="https://musclewiki.com/ja-jp" target="_blank" rel="noopener noreferrer">MuscleWiki の筋肉マップ ↗</a>
    </details>`;
  }
  function filterCatalog(){
    const group=$('#muscle-filter').value;
    const query=$('#exercise-query').value.normalize('NFKC').trim().toLowerCase();
    const results=$('#exercise-options');
    results.innerHTML=catalog.map(([parts,name,slug],i)=>{
      if(group && !parts.split('・').includes(group))return '';
      if(![name,parts,slug.replaceAll('-',' ')].some(x=>x.toLowerCase().includes(query)))return '';
      return `<div style="display:flex;align-items:center;gap:8px;border-bottom:1px solid #dae2f2;padding:6px 0">
        <button type="button" data-lift-choice="${i}" style="flex:1;text-align:left;white-space:normal;min-height:44px;background:white;border-radius:8px;padding:8px;color:#183664">
          ＋ ${name}<small style="display:block;color:#526485">${parts}</small></button>
        <a style="white-space:nowrap;font-size:13px" aria-label="${name}の解説をMuscleWikiで開く" href="https://musclewiki.com/ja-jp/exercise/${slug}" target="_blank" rel="noopener noreferrer">解説 ↗</a>
      </div>`;
    }).join('') || '<p>該当なし。「＋ 種目を追加」から自由に入力できます。</p>';
    results.scrollTop=0;
  }
  section?.addEventListener('change',e=>{if(e.target.id==='muscle-filter')filterCatalog();});
  section?.addEventListener('keydown',e=>{if(e.target.id==='exercise-query' && e.key==='Enter')e.preventDefault();});
  function start(opts) {
    suggestedType=!opts.id && !opts.type;
    template=(opts.session?.sets||opts.sets||[]).filter(s=>s.done>0&&s.done<=100);
    section.innerHTML=`<div class="lift-title"><strong>種目・セット</strong><span id="lift-total"></span></div>
      <datalist id="lift-names">${library().map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>
      <button type="button" data-template ${!template.length||opts.exercises?.length?'hidden':''}>完了チェックから入力欄を作る</button>
      <p class="lift-hint">同じセッションの種目はまとめて追加できます。</p>
      <div class="lift-picks">${M.big.map((n,i)=>`<button type="button" data-preset="${i}">＋ ${n}</button>`).join('')}</div>
      ${browse()}
      <p id="lift-help" hidden>バーを含む総重量を入力します。自重のみは0 kg、ダンベル2個は「片手の重量 × 2」を選択。準備セットは集計から除きます。</p>
      <div id="lift-blocks"></div>
      <button type="button" data-add-ex>＋ 種目を追加</button>
      <div id="lift-error" role="alert"></div>`;
    filterCatalog();
    for(const ex of opts.exercises||[])add(ex.name,ex.sets,ex.mode,false);
    if(opts.quickLift)add(opts.quickLift,[{}],last(opts.quickLift)?.ex.mode||'total',false);
  }
  section?.addEventListener('input',e=>{
    if(e.target.id==='exercise-query')return filterCatalog();
    if(e.target.matches('.lift-name'))updateHint(e.target.closest('.lift-block'));
    refresh();
  });
  form?.elements.type.addEventListener('change',()=>{suggestedType=false;});
  form?.elements.date.addEventListener('change',()=>section.querySelectorAll('.lift-block').forEach(updateHint));
  section?.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset, block=b.closest('.lift-block');
    if('liftChoice' in d){
      const [,name,,mode]=catalog[Number(d.liftChoice)];
      $('#exercise-browser').open=false;
      add(name,[{}],mode);
      return;
    }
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
    if('bulk' in d)return bulkEdit(block);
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
