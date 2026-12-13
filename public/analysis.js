'use strict';
const Analysis = (() => {
  const coachMode=document.body.hasAttribute('data-coach');
  const M=LiftModel;
  let length=12, field=2, series='sessions', exercise=M.big[1], cursor=length-1;
  const metrics={
    sessions:['実施回数','回'],volume:['総負荷量','kg'],count:['本セット数','セット'],
    weight:['BIG3 最高重量の合計','kg'],estimated:['BIG3 推定1RMの合計','kg'],
    estimate:['種目別 推定1RM','kg'],best:['種目別 最高重量','kg'],
    load:['種目別 総負荷量','kg'],sets:['種目別 セット数','セット']
  };
  const includeBody=()=>!coachMode||D.shareBody;
  function spans(){
    if(!coachMode)return [4,12,26,52];
    const n=Math.floor((Date.parse(today)-Date.parse(D.start)+86400000*((dow(D.start)+6)%7))/604800000)+1;
    return [...[4,12].filter(x=>x<n),n];
  }
  const single=()=>['estimate','best','load','sets'].includes(series);
  const triad=()=>['weight','estimated'].includes(series);
  const md=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8));
  const range=w=>md(w.from)+'〜'+md(w.end);
  const format=(n,digits=2,min=0)=>n==null?'—':n.toLocaleString('ja-JP',{maximumFractionDigits:digits,minimumFractionDigits:min});
  const unit=(n,u,digits=2)=>n==null?'—':format(n,digits)+' '+u;
  const loadText=n=>unit(n,metrics[series][1],series.startsWith('est')?1:2);
  const point=(x,u)=>x==null?'—':format(x,1,1)+' '+u;
  const diff=(n,suffix,places=1)=>{
    const v=Number(n.toFixed(places));
    return (v>0?'+':'')+format(v,places)+' '+suffix;
  };
  const link=()=>`<a href="#analysis" class="analysis-link">${icon('analysis')}<strong>トレーニング分析</strong><span>BIG3・総負荷量${includeBody()?'・InBody':''}</span></a>`;
  function brief(r) {
    if(!r.exercises?.length)return '';
    const v=M.totals(M.rows([r]));
    return `<span class="lift-brief">${r.exercises.length}種目 · ${v.count||0}セット · ${unit(v.volume||0,'kg')}</span>`;
  }
  function exerciseOptions(){
    return LiftEditor.library().map(n=>`<option value="${esc(n)}" ${M.exerciseKey(n)===M.exerciseKey(exercise)?'selected':''}>${esc(n)}</option>`).join('');
  }
  function view(){
    return `<div id="analysis-content">${content()}</div>`;
  }
  function refresh(focus){
    const root=$('#analysis-content');
    if(!root)return;
    root.innerHTML=content();
    if(focus)root.querySelector(focus)?.focus({preventScroll:true});
  }
  function data(){
    const {readings,fields,bodyState}=Progress.composition();
    const stats=M.analyze(Progress.sessions(),readings,today,length,exercise,field);
    if(coachMode&&stats.start<D.start){
      stats.start=stats.weeks[0].from=D.start;
    }
    return {...stats,fields,bodyState};
  }
  function content(){
    const options=spans();
    if(coachMode&&(!options.includes(length)||!D.analysisStarted)){
      D.analysisStarted=true;
      length=options.at(-1);cursor=length-1;
    }
    const head=`<div class="an-heading">
      <div><h1>トレーニング分析</h1><p>筋力・運動量${includeBody()?'と体組成':''}を週ごとに比較</p></div>
      <div class="an-switch" aria-label="表示期間">${options.map(n=>`<button data-span="${n}" aria-pressed="${length===n}">${coachMode&&n===options.at(-1)?'共有期間':n+'週'}</button>`).join('')}</div>
    </div>`;
    if(!ready||syncError)return head+`<section class="panel" role="status">${syncError?'同期後に分析を再開します。':'実施記録を確認しています…'}</section>`;
    if(!LiftEditor.library().some(n=>M.exerciseKey(n)===M.exerciseKey(exercise)))exercise=M.big[1];
    const a=data();
    const {activity,start,summary,work,weeks,fields,bodyState}=a;
    const measured=weeks.filter(w=>w.value!=null), latest=measured.at(-1);
    const [label,symbol]=fields[field];
    const waiting=bodyState==='loading';
    const totalDays=new Set(activity.map(r=>r.date)).size;
    const coverage=new Set(work.map(s=>s.id)).size;
    const change=measured.length>1 ? diff(latest.value-measured[0].value,field===6?'pt':symbol).replace(' ','') : null;
    const kpi=(name,value,u,note,action)=>`<button class="an-kpi" ${action}><span>${name}</span>
      <strong>${value}<small>${value==='—'?'':u}</small></strong><span>${note}</span></button>`;
    return head+`<div class="an-kpis">
      ${kpi('実施回数',format(activity.length),'回',`${md(start)}〜${md(today)} · 実施 ${totalDays}日`,'data-show="sessions"')}
      ${kpi('総負荷量',format(summary.volume),'kg',coverage?`本セット記録あり ${coverage}件`:'重量・回数の入力待ち','data-show="volume"')}
      ${kpi('本セット数',format(summary.count),'セット',summary.count?`合計 ${format(summary.reps)}回`:'準備セットを除く','data-show="count"')}
      ${!includeBody()?'':kpi(label+'・週平均',format(latest?.value,1,1),symbol,latest?range(latest)+(change?' · '+change:''):waiting?'同期中…':'測定データなし','data-body-select')}
    </div>
    <div class="an-grid">
      <section class="panel an-charts" id="an-chart">
        <div class="an-title"><h2>実績${includeBody()?'とInBody':''}の推移</h2><span>${start.replaceAll('-','/')} 〜 ${md(today)}</span></div>
        <div class="an-controls">
          <label><span class="an-dot"></span>トレーニング<select id="an-series">${Object.entries(metrics).map(([k,v])=>`<option value="${k}" ${k===series?'selected':''}>${v[0]}</option>`).join('')}</select></label>
          ${!includeBody()?'':`<label><span class="an-dot body"></span>InBody<select id="an-field">${(coachMode?[2,1,6]:[2,1,6,4,3,8,9,5,7,10,11,12]).map(i=>`<option value="${i}" ${i===field?'selected':''}>${fields[i][0]}</option>`).join('')}</select></label>`}
        </div>
        ${single()?`<select id="an-pick" aria-label="グラフの種目">${exerciseOptions()}</select>`:''}
        <div class="an-week-nav">
          <button class="icon-button" data-step="-1" aria-label="前の週" ${cursor===0?'disabled':''}>‹</button>
          <strong id="an-selected">${weekTitle(weeks[cursor])}</strong>
          <button class="icon-button" data-step="1" aria-label="次の週" ${cursor===length-1?'disabled':''}>›</button>
        </div>
        <div class="an-plot" style="--week:${(cursor+.5)*100/length}%;--n:${length}">
          ${plot(weeks,series,metrics[series][0],metrics[series][1],false)}
          ${!includeBody()?'':bodyState==='owner'||bodyState==='shared'?plot(weeks,'value',label+'・週平均',symbol,true):
            `<p class="an-empty">${waiting?'測定記録を確認しています…':'InBodyの測定記録を取得できません。'} <a href="#inbody">InBodyを開く</a></p>`}
          <div class="an-axis">${weeks.map((w,i)=>i===0||i===length-1||i===Math.floor((length-1)/2)&&length>4?
            `<span style="left:${(i+.5)*100/length}%">${md(w.from)}</span>`:'').join('')}</div>
        </div>
        <p class="an-note">${triad()?'各週末（今週は今日）までの28日間の最高値を合計。':'月曜始まりで今週は今日まで。'} グラフをタップすると、その週の数値と記録が表示されます。</p>
        <div id="an-compare">${comparison(a)}</div>
      </section>
      ${bigCard(a)}
    </div>
    ${!includeBody()?'':`<section class="panel an-insight">
      <h2>期間内の変化</h2>
      ${insight(a)}
    </section>`}
    ${history(a)}
    <details class="panel an-notes"><summary>集計方法と記録の範囲</summary>
      <p>実施回数は週間レポートと同じ基準です。未来日・予定・休養は除き、Notionの同日同名の記録は1回にまとめます。今週は途中経過です。</p>
      <p>本セット数は重量と回数を入力したセットのうち、準備を除いた数です。総負荷量は各本セットの外部重量（kg）× 回数の合計です。自重への加重分のみを入力した場合、体重は加えません。ダンベルの片手入力は2倍して集計します。</p>
      <p>推定1RMは2〜10回でEpley式「重量 ×（1 ＋ 回数 ÷ 30）」を使い、1回の場合は実際の挙上重量を表示します。11回以上・0 kg・自重への加重は推定対象外です。余力があるセットの推定値は目安です。種目別の最高重量と推定1RMは週ごとの最大値です。</p>
      <p>BIG3はスクワット・ベンチプレス・デッドリフトの総重量入力が対象です。インクラインやルーマニアンなどの別種目は含めません。各種目のベストは別日でも合算し、3種目がそろうまで合計は表示しません。</p>
      ${!includeBody()?'':`<p>InBodyは日本時間の各日最終測定を使い、項目ごとに記録のある日の平均を取ります。欠測は補完しません。週平均のカードには期間中の最初の測定週との差を表示します。期間内の変化は実施記録と測定の両方がある最初と最後の週を比較します。測定条件や記録の頻度による差があり、因果関係は判定できません。</p>`}
    </details>`;
  }
  function weekTitle(w){return w.from.slice(0,4)+'年 '+range(w)+(w.end===today?'（今週）':'');}
  function plot(weeks,k,title,u,body) {
    const values=weeks.map(w=>w[k]), defined=values.filter(v=>v!=null);
    const line=body||triad()||k==='best'||k==='estimate';
    const selected=values[cursor],display=body?point(selected,u):loadText(selected);
    const header=`<div class="an-plot-head"><span>${title}</span><strong data-output="${k}">${display}</strong></div>`;
    if(!defined.length)return header+`<div class="an-empty">${body?'この期間に測定値がありません。':triad()?'28日以内に3種目分の記録がある週はありません。':'該当するセットの記録がありません。'}</div>`;
    const max=Math.max(...defined),min=Math.min(...defined);
    const pad=Math.max(.1, (max-min)*.18, max===min?max*.02:0);
    const lo=line?Math.max(0,Math.floor((min-pad)*10)/10):0;
    const hi=line?Math.ceil((max+pad)*10)/10:Math.max(1,Math.ceil(max*1.08));
    const tick=v=>v>=1000000?format(v/1000000,1)+'M':v>=10000?format(v/1000,1)+'k':format(v,1);
    const x=i=>(i+.5)*100/length;
    const y=v=>100*(hi-v)/(hi-lo);
    let path='';
    const marks=values.map((v,i)=>{
      if(v==null)return '';
      if(line) {
        path+=(i>0&&values[i-1]!=null?'L':'M')+x(i)+','+y(v)+' ';
        return `<i class="an-point" style="left:${x(i)}%;top:${y(v)}%"></i>`;
      }
      return v>0?`<i class="an-bar" style="left:${x(i)}%;height:${100-y(v)}%"></i>`:'';
    }).join('');
    return `<div class="an-track ${body?'body':''}">${header}
      <div class="an-graph"><span class="an-hi">${tick(hi)}</span><span class="an-lo">${tick(lo)}</span>
        ${line?`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" vector-effect="non-scaling-stroke"/></svg>`:''}
        ${marks}<span class="an-indicator"></span>
        <input class="an-scrub" type="range" aria-label="${title}の週を選ぶ" min="0" max="${length-1}" value="${cursor}" aria-valuetext="${range(weeks[cursor])} ${display}" data-axis="${k}">
      </div></div>`;
  }
  function comparison(a){
    const w=a.weeks[cursor], prev=a.weeks[cursor-1];
    const [label,u]=a.fields[field];
    const delta=(k,suffix)=>prev && prev[k]!=null && w[k]!=null ?
      '前週比 '+diff(w[k]-prev[k],suffix,k==='volume'||k==='load'?2:1):'前週比較なし';
    return `<div class="an-comp">
      <div><span>${metrics[series][0]}</span><b>${loadText(w[series])}</b><small>${delta(series,metrics[series][1])}</small></div>
      ${!includeBody()?'':`<div><span>${label}（測定${w.days}日）</span><b>${point(w.value,u)}</b><small>${delta('value',field===6?'pt':u)}</small></div>`}
    </div>
    <details class="an-week-list"><summary>この週の記録　${w.sessions}回</summary>
      ${w.events.map(r=>`<button data-record="${esc(r.id)}"><span>${md(r.date)}</span><b>${esc(r.name)}</b>${brief(r)}</button>`).join('')||'<p>実施記録がありません。</p>'}
      ${coachMode?'':`<button data-add-date="${w.end}">＋ この週に記録を追加</button>`}
    </details>`;
  }
  function insight(a) {
    const {weeks,fields}=a;
    const [name,u]=fields[field], [metric,suffix]=metrics[series];
    const matched=weeks.filter(w=>w.value!=null && w[series]!=null && (series!=='sessions'||w.sessions>0));
    if(matched.length<2)return `<p>${metric}と${name}の記録がそろった週は${matched.length}週です。2週以上そろうと変化量を表示します。</p>`;
    const first=matched[0], last=matched.at(-1);
    const stats=(label,key,unitName,fmt)=>`<div><span>${label}</span><b>${diff(last[key]-first[key],unitName,key==='volume'||key==='load'?2:1)}</b>
      <span>${fmt(first[key])} から ${fmt(last[key])}</span></div>`;
    return `<p>${range(first)} と ${range(last)} を比較（両方の記録がある${matched.length}週のうち、最初と最後の週）</p>
      <div class="an-deltas">
        ${stats((single()?esc(exercise)+'・':'')+metric,series,suffix,loadText)}
        ${stats(name+'の週平均','value',field===6?'pt':u,v=>point(v,u))}
      </div><p class="an-note">測定日数は${first.days}日と${last.days}日です。${last.end===today?'今週の集計は今日までです。':''}記録のない運動は含みません。</p>`;
  }
  function bigCard(a){
    const b=a.recent;
    const n=b.lifts.filter(l=>l.max).length;
    return `<section class="panel an-big"><div class="an-title"><h2>BIG3</h2><span>${coachMode&&D.start>plusDays(today,-27)?'共有期間内':'直近28日間'}</span></div>
      <div class="an-big-total">
        ${[['weight','最高重量の合計',b.weight],['estimated','推定1RMの合計',b.estimated]].map(([k,t,v])=>
          `<button data-show="${k}" aria-pressed="${series===k}"><span>${t}</span><strong>${format(v,k==='estimated'?1:2)}<small>kg</small></strong>${icon('analysis')}</button>`).join('')}
      </div>
      <div class="an-lifts">${M.big.map((name,i)=>{
        const {max,peak}=b.lifts[i];
        return `<div class="an-lift">
          <div class="an-lift-head"><h3>${name}</h3>${coachMode?'':`<button data-log-lift="${i}" aria-label="${name}を記録">＋ 記録</button>`}</div>
          <div class="an-values">
            <button data-single="best" data-index="${i}"><span>最高重量</span><b>${unit(max?.kg,'kg')}</b><small>${max?md(max.date)+' · '+max.reps+'回':'未記録'}</small></button>
            <button data-single="estimate" data-index="${i}"><span>推定1RM</span><b>${unit(peak?.estimate,'kg',1)}</b><small>${peak?format(peak.kg)+' kg × '+peak.reps+'回':'対象なし'}</small></button>
          </div></div>`;
      }).join('')}</div>
      <p class="an-note">${n<3?`${n} / 3 種目を記録。3種目がそろうと合計を表示します。`:'各種目の期間ベストを合算。推定には1〜10回のセットが必要です。'}数値を選ぶと推移を確認できます。</p>
    </section>`;
  }
  function history(a) {
    const filtered=a.work.filter(r=>r.key===M.exerciseKey(exercise)), t=M.totals(filtered);
    const logs=new Map();
    for(const r of filtered){
      if(!logs.has(r.id))logs.set(r.id,[]);
      logs.get(r.id).push(r);
    }
    const historyRows=Array.from(logs.entries()).map(([id,rows])=>{
      const stats=M.totals(rows);
      const labels=[];
      for(const row of rows){
        const label=`${format(row.kg)} kg × ${row.reps}回`;
        if(labels.at(-1)?.label===label)labels.at(-1).n++;
        else labels.push({label,n:1});
      }
      return `<button class="an-row" data-record="${esc(id)}">
        <span>${rows[0].date.replaceAll('-','/')}</span>
        <span>${labels.map(x=>x.label+(x.n>1?' × '+x.n+'セット':'')).join('、')}</span>
        <b>${unit(stats.peak?.estimate,'kg',1)}</b><b>${unit(stats.volume,'kg')}</b></button>`;
    });
    return `<section class="panel an-history">
      <div class="an-title"><h2>種目別の記録</h2><span>${length}週間 · ${t.count||0}セット</span></div>
      <div class="an-hist-controls"><select id="an-exercise" aria-label="履歴の種目">${exerciseOptions()}</select>
        ${coachMode?'':`<button class="button primary" data-log-lift="selected">＋ この種目を記録</button>`}</div>
      <div class="an-hist-stats">${[['best','最高重量',unit(t.max?.kg,'kg')],['estimate','推定1RM',unit(t.peak?.estimate,'kg',1)],
        ['load','総負荷量',unit(t.volume,'kg')],['sets','セット数',unit(t.count,'セット')]].map(([k,n,v])=>
          `<button data-single="${k}"><span>${n}${icon('analysis')}</span><b>${v}</b></button>`).join('')}</div>
      ${historyRows.length?`<div class="an-row an-labels"><span>実施日</span><span>総重量 × 回数</span><span>推定1RM</span><span>総負荷量</span></div>
        ${historyRows.slice(0,6).join('')}${historyRows.length>6?`<details><summary>さらに${historyRows.length-6}件を表示</summary>${historyRows.slice(6).join('')}</details>`:''}`:
        `<p class="an-empty">この期間に「${esc(exercise)}」の本セットがありません。<a href="#logs">${coachMode?'記録一覧を見る':'過去の記録に追記する'}</a></p>`}
    </section>`;
  }
  function selectWeek(index){
    if(index===cursor)return;
    cursor=Math.max(0,Math.min(length-1,index));
    const a=data(), w=a.weeks[cursor];
    $('.an-plot').style.setProperty('--week',(cursor+.5)*100/length+'%');
    $('#an-selected').textContent=weekTitle(w);
    $('[data-step="-1"]').disabled=cursor===0;
    $('[data-step="1"]').disabled=cursor===length-1;
    for(const slider of document.querySelectorAll('.an-scrub')) {
      const k=slider.dataset.axis;
      const value=k==='value'?point(w.value,a.fields[field][1]):loadText(w[k]);
      slider.value=cursor;
      slider.setAttribute('aria-valuetext',range(w)+' '+value);
      $('[data-output="'+k+'"]').textContent=value;
    }
    $('#an-compare').innerHTML=comparison(a);
  }
  function goToChart(){
    refresh();
    $('#an-chart').scrollIntoView({block:'start'});
  }
  document.addEventListener('click',event=>{
    const b=event.target.closest('#analysis-content button');
    if(!b)return;
    const d=b.dataset;
    if(d.span){
      length=Number(d.span);
      cursor=length-1;
      refresh('[data-span="'+length+'"]');
    }
    if(d.step)selectWeek(cursor+Number(d.step));
    if(!coachMode&&d.logLift) {
      const name=d.logLift==='selected'?exercise:M.big[Number(d.logLift)];
      openRecord({type:'strength',name,quickLift:name});
    }
    if(d.show){series=d.show;goToChart();}
    if('bodySelect' in d){
      $('#an-chart').scrollIntoView({block:'start'});
      $('#an-field').focus({preventScroll:true});
    }
    if(d.single){
      if(d.index!=null)exercise=M.big[Number(d.index)];
      series=d.single;
      goToChart();
    }
  });
  document.addEventListener('change',event=>{
    const el=event.target;
    if(el.id==='an-field')field=Number(el.value);
    else if(el.id==='an-series')series=el.value;
    else if(el.id==='an-exercise'||el.id==='an-pick')exercise=el.value;
    else return;
    refresh('#'+el.id);
  });
  document.addEventListener('input',e=>{
    if(e.target.matches('.an-scrub'))selectWeek(+e.target.value);
  });
  return {view,refresh,link,brief};
})();
