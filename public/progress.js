'use strict';
const Progress = (()=>{
  const coachMode=document.body.hasAttribute('data-coach');
  const outsideShare=d=>coachMode&&(d<D.start||d>D.end);

  let reportStart, metric=1, period=90, page=0;
  let bodyState='loading', readings=[], fetching=false;
  const signout='/cdn-cgi/access/logout';
  const monday=d=>plusDays(d,-((dow(d)+6)%7));
  const md=d=>`${+d.slice(5,7)}/${+d.slice(8)}`;
  const current=()=>monday(today);
  const weekRange=d=>`${md(d)}〜${md(plusDays(d,6))}`;
  const readable=()=>bodyState==='owner'||bodyState==='shared';
  const sharedMetrics=[1,2,6];
  function shared(rows){
    if(!coachMode)return;
    bodyState=D.shareBody?'shared':'excluded';
    // The server orders same-day readings newest first. Do not invent a time of day.
    readings=rows.map(r=>[r.date.replaceAll('-',''),r.weight,r.muscle,null,null,null,r.fat]);
    if(!reportStart||reportStart<monday(D.start||today)||reportStart>current())reportStart=current();
  }
  function sessions() {
    const seen=new Set();
    return records().filter(r=>{
      if(isPlanned(r)||r.type==='recovery')return false;
      if(r.origin!=='notion')return true;
      if(r.type==='other')return false;
      const key=r.date+':'+r.name.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
      if(seen.has(key))return false;
      seen.add(key);
      return true;
    });
  }
  function count(d) { return sessions().filter(r=>r.date===d).length; }
  function week(d,all=sessions()){
    const end=plusDays(d,6);
    const entries=all.filter(r=>r.date>=d&&r.date<=end);
    const days=Array.from({length:7},(_,i)=>{
      const date=plusDays(d,i);
      return {date,items:entries.filter(r=>r.date===date)};
    });
    return {start:d,end,entries,days,total:entries.length,active:days.filter(day=>day.items.length).length};
  }
  function sessionsLabel(w){
    return `<div class="week-total"><strong>${w.total}</strong>回<span></span><b>${w.active}</b>日${!w.total?'<small>記録なし</small>':''}</div>`;
  }
  function dayStrip(w){
    return `<div class="week-days">${w.days.map(({date,items})=>`<button type="button" class="${date===today?'is-today ':''}${items.length?'trained':date>today?'later':''}" data-day="${date}" ${outsideShare(date)?'disabled':''} aria-label="${dateLabel(date)} ${items.length?items.length+'回 '+esc(items.map(r=>r.name).join('、')):outsideShare(date)?'共有期間外':date>today?'予定を確認':'記録なし'}のカレンダーを開く"><span>${weekday(date)}</span><b>${items.length||'–'}</b></button>`).join('')}</div>`;
  }
  function shortSummary(w) {
    const prev=week(plusDays(w.start,-7));
    return `<div class="week-hero"><div>${sessionsLabel(w)}${coachMode&&prev.start<D.start?'<p>共有期間内の実績</p>':`<p>前週 ${prev.total}回${prev.total&&w.total?`<span>（${w.total>prev.total?'+':''}${w.total-prev.total}回）</span>`:''}</p>`}</div>${dayStrip(w)}</div>`;
  }
  function summary(monthCount,days,planned){
    const w=week(current());
    return `<div class="progress-row">
      <section class="panel week-home">
        <div class="progress-heading"><h2>${icon('weekly')}今週のトレーニング</h2><a class="go-link" href="#weekly">週間レポート ${icon('arrow')}</a></div>
        <p class="progress-date">${weekRange(w.start)}（月〜日）</p>
        ${shortSummary(w)}
        <div class="progress-foot"><span>${+today.slice(5,7)}月の記録　<b>${monthCount}件</b> ・ ${days}日${planned?`　予定 ${planned}件`:""}</span><a href="#logs">記録一覧 ›</a></div>
      </section>${coachMode&&!D.shareBody?'':`<section class="panel body-home" id="body-home">${homeBody()}</section>`}</div>`;
  }
  function scaleBadge() {
    return `<span class="body-badge">${icon('lock')}${coachMode?'閲覧専用':'本人専用'}</span>`;
  }
  function homeBody(){
    const latest=readings[0];
    return `<div class="progress-heading"><h2>${icon('inbody')}InBody</h2>${scaleBadge()}</div>
      ${readable()&&latest?`<p class="progress-date">${measurementDate(latest[0])} 測定</p>
      <div class="body-trio">${[1,2,6].map(i=>`<div>${fields[i][0]}<strong>${fmt(i,latest[i])}<small>${latest[i]==null?'':fields[i][1]}</small></strong></div>`).join('')}</div>`:
      `<div class="body-welcome"><strong>体組成の変化を追う</strong><p>体重・骨格筋量・体脂肪率など、<br>測定ごとの変化をグラフで確認。</p></div>`}
      <a class="go-link" href="#inbody">${readable()?'測定履歴を見る':'InBodyを開く'} ${icon('arrow')}</a>`;
  }
  function weekly(){
    const all=sessions(),w=week(reportStart,all);
    const thisWeek=current(),anchor=reportStart<plusDays(thisWeek,-49)?reportStart:thisWeek;
    const weeks=Array.from({length:8},(_,i)=>week(plusDays(anchor,(i-7)*7),all)).filter(w=>!coachMode||w.end>=D.start);
    const max=Math.max(1,...weeks.map(a=>a.total));
    const kinds=Object.entries(typeNames).map(([k,v])=>({key:k,name:v,n:w.entries.filter(r=>r.type===k).length})).filter(t=>t.n);
    return heading('週間レポート','月曜日から日曜日までのトレーニングを、実施回数と日数で振り返る。')+`
      <div class="report-grid">
        <section class="panel week-screen">
          <div class="progress-heading">
            <div><p class="overline">${reportStart===thisWeek?'今週':reportStart===plusDays(thisWeek,-7)?'先週':reportStart.slice(0,4)+'年'}</p>
            <h2>${weekRange(reportStart)}</h2></div>
            <div class="week-controls"><button class="icon-button" aria-label="前の週" data-week="${plusDays(reportStart,-7)}" ${coachMode&&reportStart<=monday(D.start)?'disabled':''}>‹</button><button class="button secondary small" data-week="${thisWeek}" ${reportStart===thisWeek?'disabled':''}>今週</button><button class="icon-button" aria-label="次の週" data-week="${plusDays(reportStart,7)}" ${reportStart>=thisWeek?'disabled':''}>›</button></div>
          </div>
          ${shortSummary(w)}
          ${kinds.length?`<div class="week-types">${kinds.map(t=>`<span class="tag ${t.key}">${t.name}　${t.n}回</span>`).join('')}</div>`:''}
          <div class="week-log-head"><h3>実施したメニュー</h3>${coachMode?'':`<button class="text-button" data-add-date="${w.end>today?today:w.end}">＋ 記録を追加</button>`}</div>
          ${w.total?`<div class="week-list">${w.days.map(({date,items})=>items.map(r=>`<button data-record="${esc(r.id)}"><span>${dateLabel(date)}</span><b>${esc(r.name)}</b><span>${r.duration?esc(r.duration)+'分':''}　›</span></button>`).join('')).join('')}</div>`:`<div class="week-empty"><p>この週の実施記録はありません。</p>${coachMode?'':`<span>「記録を追加」から過去のトレーニングも入力できます。</span>`}</div>`}
        </section>
        <section class="panel week-history"><h2>${coachMode?'共有期間の週間実績':anchor===thisWeek?'直近8週間':'選択週までの8週間'}</h2><p>週を選ぶとメニューを確認できます。</p>
          <div class="week-bars">${weeks.slice().reverse().map(a=>`<button data-week="${a.start}" aria-pressed="${a.start===reportStart}" aria-label="${weekRange(a.start)} ${a.total}回 ${a.active}日"><span>${a.start===thisWeek?'今週':weekRange(a.start)}</span><i><em style="width:${a.total/max*100}%"></em></i><strong>${a.total}回</strong><small>${a.active}日</small></button>`).join('')}</div>
        </section>
      </div>
      ${Analysis.link()}
      <details class="panel count-notes"><summary>実施回数の数え方と記録の範囲</summary>
        ${coachMode?'<p>日本時間の月曜始まりです。共有期間に含まれる日の実績だけを集計しています。同日・同名のNotion記録は1回にまとめています。</p>':`<p>日本時間の月曜始まりです。同じ日に筋トレとランニングを行った場合は「2回・1日」と表示します。予定・未来日・休養／リカバリー・Notionの未分類「朝」は除きます。InBodyの測定やルーティンの表示だけでは増えません。</p>
        <p>Notionの同日・同名のページは、実施回数では1回にまとめ、記録一覧ではすべて残しています。アプリで入力した実施記録は1件ずつ数えます。0回は実施記録がないことを表します。</p>
        <p>${sourceSummary()} アプリで追加したトレーニング記録も集計に含みます。</p>`}
      </details>`;
  }


  // Keep field order aligned with server validation. A dash means no measurement.
  const fields=[
    null,
    ['体重','kg',700],['骨格筋量','kg',400],['筋肉量','kg',600],['体脂肪量','kg',650],
    ['BMI','kg/m²',200],['体脂肪率','%',100],['基礎代謝量','kcal',20000,0],['InBody点数','点',250,0],
    ['腹囲','cm',400],['内臓脂肪レベル','',100,0],['体水分量','L',500],['骨格筋指数','kg/m²',100]
  ];
  const order=[1,2,6,8,3,4,5,7,9,10,11,12];
  const dateKey=s=>`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
  const clockKey=s=>`${s.slice(8,10)}:${s.slice(10,12)}`;
  const measurementDate=s=>coachMode?dateKey(s).replaceAll('-','/'):`${dateKey(s).replaceAll('-','/')} ${clockKey(s)}`;
  const fmt=(i,v)=>v==null?'—':v.toLocaleString('ja-JP',{minimumFractionDigits:fields[i][3]??1,maximumFractionDigits:fields[i][3]??1});
  function diffText(i,n){
    const rounded=+n.toFixed(fields[i][3]??1);
    return `${rounded>0?'+':''}${fmt(i,rounded)} ${i===6?'pt':fields[i][1]}`;
  }
  function dateDelta(i,row){
    const previous=readings.find(r=>r[0]<row[0]&&r[i]!=null);
    if(row[i]==null||!previous)return '比較データなし';
    return `${md(dateKey(previous[0]))}比　${diffText(i,row[i]-previous[i])}`;
  }
  function privateEntry() {
    const isError=bodyState==='unavailable', restricted=bodyState==='restricted';
    return `<section class="panel private-intro">
        <span class="private-mark">${icon('inbody')}</span>
        <div>${scaleBadge()}<h2>${isError?'測定記録を読み込めませんでした':restricted?'このアカウントでは表示できません':'InBodyの測定記録を開く'}</h2>
          <p>${isError?'接続を確認して、もう一度お試しください。':'測定値を表示・編集できるのは、サイトを作成した本人だけです。所有者のCloudflareアカウントでログインしてください。'}</p>
          ${isError?'<button class="button primary" data-ib="retry">再読み込み</button>':`<a class="button primary" href="${signout}" target="_top">${restricted?'いったんログアウト':'Cloudflareでログイン'} ${icon('arrow')}</a>`}
        </div>
      </section>
      <section class="panel private-features">
        <div>${icon('weekly')}<h3>体組成の推移</h3><p>体重、骨格筋量、体脂肪率など12項目を期間ごとに比較。</p></div>
        <div>${icon('calendar')}<h3>測定履歴</h3><p>同じ日でも測定時刻ごとに数値を表示。前回からの変化も確認できます。</p></div>
        <div>${icon('logs')}<h3>測定値の追加</h3><p>新しい測定値を追加すると、次回から別の端末でも確認できます。</p></div>
      </section>`;
  }
  function plotted(){
    if(!readings.length)return [];
    const end=dateKey(readings[0][0]), start=period?plusDays(end,1-period):'';
    return readings.filter(r=>r[metric]!=null&&dateKey(r[0])>=start).reverse();
  }
  function plotLabel(r) {
    return `<span>${measurementDate(r[0])}</span><b>${fmt(metric,r[metric])} ${fields[metric][1]}</b>`;
  }
  function chart(){
    const rows=plotted(),[label,unit]=fields[metric];
    const values=rows.map(r=>r[metric]);
    const header=`<div class="plot-heading"><label><span>推移</span><select id="plot-select" aria-label="グラフの項目">${(coachMode?sharedMetrics:order).map(i=>`<option value="${i}" ${metric===i?'selected':''}>${fields[i][0]}</option>`).join('')}</select></label>
      <div class="period-picker">${[[30,'30日'],[90,'90日'],[180,'180日'],[0,'全期間']].map(([n,t])=>`<button data-period="${n}" aria-pressed="${period===n}">${t}</button>`).join('')}</div></div>`;
    if(!rows.length)return header+'<div class="week-empty">この期間に測定値がありません。期間か項目を変更してください。</div>';
    const min=Math.min(...values),max=Math.max(...values);
    const step=fields[metric][3]===0?Math.max(1,Math.ceil((max-min)/3)):Math.max(0.1,Math.ceil((max-min)*10/3)/10);
    const factor=fields[metric][3]===0?1:10;
    const lo=Math.max(0,Math.round(((min+max)/2-step*2)*factor)/factor), hi=lo+step*4;
    const ms=s=>coachMode?Date.parse(dateKey(s)):Date.parse(dateKey(s)+'T'+clockKey(s)+':'+s.slice(12,14)+'+09:00');
    const start=ms(rows[0][0]),end=ms(rows.at(-1)[0]);
    const pts=rows.map(r=>[start===end?50:1+98*(ms(r[0])-start)/(end-start),100*(hi-r[metric])/(hi-lo)]);
    const line=pts.map(([x,y])=>`${x.toFixed(3)},${y.toFixed(3)}`).join(' ');
    return header+`<div class="plot-info"><span id="plot-output">${plotLabel(rows.at(-1))}</span><span>${rows.length}回の測定${rows.length>1?'　期間差 '+diffText(metric,values.at(-1)-values[0]):''}</span></div>
      <div class="plot-container">
        <div class="scale-ticks">${Array.from({length:5},(_,j)=>`<span style="top:${j*25}%">${fmt(metric,hi-step*j)}</span>`).join('')}</div>
        <div class="plot" id="plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${label}の推移 ${fmt(metric,min)}〜${fmt(metric,max)}${unit}">
            <defs><linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#3762ed" stop-opacity=".19"/><stop offset="100%" stop-color="#3762ed" stop-opacity=".012"/></linearGradient></defs>
            <polygon fill="url(#trend-fill)" stroke="none" points="${pts[0][0]},100 ${line} ${pts.at(-1)[0]},100"/>
            <polyline stroke="#365fe7" stroke-width="2.6" vector-effect="non-scaling-stroke" points="${line}"/>
          </svg>
          ${pts.map(([x,y],j)=>`<i data-point="${j}" style="left:${x}%;top:${y}%" class="${j===pts.length-1?'selected':''}"></i>`).join('')}
          <input type="range" aria-label="${label}の測定日時を選択" aria-valuetext="${measurementDate(rows.at(-1)[0])} ${fmt(metric,values.at(-1))} ${unit}" min="0" max="${pts.length-1}" value="${pts.length-1}" id="plot-cursor" ${pts.length===1?'disabled':''}>
        </div><div class="axis-dates">${[...new Set([dateKey(rows[0][0]),dateKey(rows.at(-1)[0])])].map(d=>`<span>${d.replaceAll('-','/')}</span>`).join('')}</div>
      </div>
      <div class="plot-note">直近の測定日を基準に集計。グラフをなぞると各測定の値を確認できます。</div>`;
  }
  function moveCursor(index){
    const rows=plotted(), r=rows[index];
    if(!r)return;
    $('#plot-output').innerHTML=plotLabel(r);
    $('#plot .selected')?.classList.remove('selected');
    $(`[data-point="${index}"]`).classList.add('selected');
    const control=$('#plot-cursor');control.value=index;
    control.setAttribute('aria-valuetext',`${measurementDate(r[0])} ${fmt(metric,r[metric])} ${fields[metric][1]}`);
  }
  const pageSize=10;
  function historyRows(){
    const pages=Math.max(1,Math.ceil(readings.length/pageSize));page=Math.min(page,pages-1);
    return `<div class="progress-heading"><h2>測定履歴 <span>${readings.length}件</span></h2>
      <div class="week-controls"><button class="icon-button" aria-label="新しい測定記録" data-history="${page-1}" ${page===0?'disabled':''}>‹</button><span>${page+1} / ${pages}</span><button class="icon-button" aria-label="古い測定記録" data-history="${page+1}" ${page>=pages-1?'disabled':''}>›</button></div></div>
      ${coachMode?`<div class="measure-line measure-labels"><span>測定日</span>${sharedMetrics.map(i=>`<span>${fields[i][0]}</span>`).join('')}</div>
        ${readings.slice(page*pageSize,(page+1)*pageSize).map(r=>`<div class="measure-line"><span>${measurementDate(r[0])}</span>
          ${sharedMetrics.map(i=>`<span>${fmt(i,r[i])}<small>${r[i]==null?'':fields[i][1]}</small></span>`).join('')}</div>`).join('')}`:`<div class="measure-line measure-labels"><span>測定日時</span>${[1,2,3,6,8].map(i=>`<span>${fields[i][0]}</span>`).join('')}<span></span></div>
      ${readings.slice(page*pageSize,(page+1)*pageSize).map(r=>`<button class="measure-line" data-open-measure="${r[0]}"><span>${dateKey(r[0]).replaceAll('-','/')} <small>${clockKey(r[0])}</small></span>${[1,2,3,6,8].map(i=>`<span>${fmt(i,r[i])}<small>${r[i]==null?'':fields[i][1]}</small></span>`).join('')}<span>›</span></button>`).join('')}
      <p class="plot-note">行を選択すると全項目を確認・編集できます。「—」は測定値がない項目です。筋肉量と骨格筋量は分けて表示しています。</p>`}`;
  }
  function fullBody(){
    if(bodyState==='loading')return '<section class="panel load-body" role="status">測定記録を確認しています…</section>';
    if(!readable())return coachMode?'':privateEntry();
    const row=readings[0];
    return `<div class="body-owner-head"><div>${scaleBadge()} <span>${row?'最新測定　'+measurementDate(row[0]):'まだ測定記録がありません'}</span></div>
      ${coachMode?'':`<button class="button primary" data-ib="add">＋ 測定を追加</button>`}</div>
      ${row?`<div class="body-metrics">${(coachMode?sharedMetrics:[1,2,6,8]).map(i=>`<button data-metric="${i}" aria-pressed="${metric===i}"><span>${fields[i][0]}</span><strong>${fmt(i,row[i])}<small>${row[i]==null?'':fields[i][1]}</small></strong><span>${dateDelta(i,row)}</span></button>`).join('')}</div>
      <section class="panel trend-card" id="trend">${chart()}</section>
      <section class="panel measure-history" id="measure-history">${historyRows()}</section>`:''}
      ${coachMode?'':`<p class="body-security">${icon('lock')}測定記録は所有者のアカウントで保存されます。<a href="${signout}" target="_top">ログアウト</a></p>`}`;
  }
  function bodyView(){
    return heading('InBody 体組成','最新の測定結果と、これまでの変化。')+Analysis.link()+`<div id="body-content">${fullBody()}</div>`;
  }


  const nowTime=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  function editMeasurement(row) {
    const dialog=$('#measure-dialog');
    const isEdit=!!row;
    dialog.innerHTML=`<form id="measure-form">
      <div class="dialog-heading"><div><span class="eyebrow">INBODY</span><h2 id="measure-title">${isEdit?'測定の詳細・編集':'測定を追加'}</h2></div><button type="button" class="icon-button" data-close aria-label="閉じる">×</button></div>
      <input name="stamp" type="hidden" value="${row?.[0]||''}">
      <div class="form-grid">
        <label>測定日<input type="date" min="1900-01-01" max="${today}" name="date" value="${isEdit?dateKey(row[0]):today}" required></label>
        <label>測定時刻（日本時間）<input type="time" name="time" value="${isEdit?clockKey(row[0]):nowTime()}" required></label>
        ${order.map(i=>{
          const [label,unit,max,places]=fields[i];
          return `<label>${label}${unit?'（'+unit+'）':''}${i===1?' *':''}<input type="number" inputmode="${places===0?'numeric':'decimal'}" min="${i===1?0.1:0}" max="${max}" step="${places===0?1:0.1}" name="field${i}" value="${row?.[i]??''}" ${i===1?'required':''} placeholder="—"></label>`;
        }).join('')}
      </div>
      <p class="form-caption">日付・時刻・体重は必須です。測定していない項目は空欄のまま保存できます。</p>
      <div id="measure-error" role="alert"></div>
      <div class="dialog-actions">${isEdit?'<button class="muted-button" type="button" data-ib="remove">削除</button>':''}
        <button type="button" class="button secondary" data-close>キャンセル</button><button class="button primary" type="submit">保存する</button></div>
    </form>`;
    dialog.showModal();dialog.scrollTop=0;
  }
  function paintBody(){
    if($('#analysis-content'))Analysis.refresh();
    if($('#body-content')) $('#body-content').innerHTML=fullBody();
    if($('#body-home')) $('#body-home').innerHTML=homeBody();
  }
  let revision=0;
  function clearMeasurements(state){
    readings=[]; bodyState=state;
    const dialog=$('#measure-dialog');
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
    paintBody();
  }
  async function loadBody(){
    if(fetching||!navigator.onLine||$('#measure-dialog').open)return;
    fetching=true;
    const rev=++revision;
    try {
      const response=await fetch('/api/inbody',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(15000)});
      const data=await response.json();
      if(rev!==revision)return;
      if(response.ok&&data.state==='owner'&&Array.isArray(data.rows)){
        readings=data.rows;bodyState='owner';paintBody();
      }else clearMeasurements(['anonymous','restricted'].includes(data.state)?data.state:'unavailable');
    } catch {
      if(rev===revision)clearMeasurements('unavailable');
    } finally { if(rev===revision)fetching=false; }
  }
  async function saveMeasurement(form,remove=false){
    if(!navigator.onLine){
      $('#measure-error').textContent='オフラインです。接続が戻ったら、もう一度操作してください。';
      return;
    }
    const stamp=form.elements.stamp.value||null;
    const values=new FormData(form);
    const key=values.get('date').replaceAll('-','')+values.get('time').replace(':','');
    const row=[key+(key===stamp?.slice(0,12)?stamp.slice(12):'00'),...fields.slice(1).map((_,n)=>{
      const value=values.get('field'+(n+1));return value===''?null:Number(value);
    })];
    if(!remove&&stamp!==row[0]&&readings.some(r=>r[0]===row[0])){
      $('#measure-error').textContent='この日時にはすでに測定記録があります。';return;
    }
    if(form.dataset.busy)return;
    form.dataset.busy='1';
    const rev=++revision;fetching=false;
    form.querySelectorAll('button').forEach(b=>b.disabled=true);
    $('#measure-error').textContent='保存しています…';
    try{
      const response=await fetch('/api/inbody',{method:remove?'DELETE':'PUT',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-Journal-Action':'measurement'},body:JSON.stringify({stamp,row:remove?null:row}),signal:AbortSignal.timeout(15000)});
      const data=await response.json();
      if(rev!==revision)return;
      if(!response.ok||!Array.isArray(data.rows)){
        if(data.state==='anonymous'||data.state==='restricted'){clearMeasurements(data.state);toast('ログイン状態をご確認ください。');return;}
        $('#measure-error').textContent=({duplicate:'この日時はすでに登録されています。',missing:'履歴が更新されました。再読み込みしてください。',invalid:'入力した日付と数値を確認してください。'})[data.state]||'変更を保存できませんでした。もう一度お試しください。';return;
      }
      readings=data.rows;page=0;
      $('#measure-dialog').close();paintBody();
      toast(remove?'測定記録を削除しました。':'測定記録を保存しました。');
    }catch{
      if($('#measure-error'))$('#measure-error').textContent='通信できませんでした。再読み込みして保存状態を確認してください。';
    }finally{
      delete form.dataset.busy;form.querySelectorAll('button').forEach(b=>b.disabled=false);
    }
  }
  function updateChart(){
    $('#trend').innerHTML=chart();
    document.querySelectorAll('[data-metric]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.metric===metric)));
  }
  function afterRender(){
    const w=week(current());
    $('#quick-week').innerHTML=`${icon('weekly')}今週 <b>${w.total}回</b>`;
    $('#quick-week').setAttribute('aria-label',`今週のトレーニング ${w.total}回、週間レポートへ`);
    if(!coachMode&&(['overview','inbody','analysis'].includes(currentView))&&bodyState==='loading')loadBody();
  }
  function refreshDay(){
    const updated=toDate(new Date());
    if(updated===today||document.querySelector('dialog[open]'))return;
    const wasCurrent=reportStart===current();today=updated;
    if(wasCurrent)reportStart=current();
    refreshDateLabel();render();
  }
  function init(){
    reportStart=current();
    if(!coachMode&&new URLSearchParams(location.search).get('open')==='inbody')history.replaceState(null,'','/#inbody');
    $('#quick-body').innerHTML=icon('inbody')+'InBody';
    document.addEventListener('click',e=>{
      const b=e.target.closest('button,a');if(!b)return;
      const d=b.dataset;
      if(b.id==='quick-week'||(b.dataset.nav==='weekly'&&currentView!=='weekly')||b.matches('.go-link[href="#weekly"]')){
        reportStart=current();if(currentView==='weekly')render();
      }
      if(d.week&&d.week<=current()){
        reportStart=d.week;render();
        if(innerWidth<980)window.scrollTo({top:0,behavior:'instant'});
      }
      if(coachMode&&(d.copyPlan||d.ib||d.openMeasure))return;
      if(d.copyPlan){
        const plan=D.records.find(r=>r.id===d.copyPlan);
        if(plan){$('#detail-dialog').close();openRecord({date:plan.date,name:plan.name,type:plan.type});}
      }
      if(d.ib==='retry'){bodyState='loading';paintBody();loadBody();}
      if(!readable())return;
      if(d.ib==='add')editMeasurement(null);
      if(d.openMeasure)editMeasurement(readings.find(r=>r[0]===d.openMeasure));
      if(d.ib==='remove'){
        if(d.sure!=='yes'){d.sure='yes';b.textContent='削除を確定';$('#measure-error').textContent='この測定記録を削除しますか？';}
        else saveMeasurement($('#measure-form'),true);
      }
      if(d.metric){metric=+d.metric;updateChart();}
      if('period' in d){period=+d.period;updateChart();$(`[data-period="${period}"]`).focus({preventScroll:true});}
      if('history' in d){page=+d.history;$('#measure-history').innerHTML=historyRows();}
    });
    document.addEventListener('change',e=>{
      if(e.target.id==='plot-select'){metric=+e.target.value;updateChart();$('#plot-select').focus({preventScroll:true});}
    });
    document.addEventListener('input',e=>{if(e.target.id==='plot-cursor')moveCursor(+e.target.value);});
    function pointTo(e){
      if(e.target.id!=='plot-cursor'||e.target.disabled)return;
      if(e.type==='pointermove'&&e.pointerType==='touch'&&!e.buttons)return;
      const rect=e.target.getBoundingClientRect(),pct=100*(e.clientX-rect.left)/rect.width;
      const dots=Array.from(document.querySelectorAll('#plot i'));
      const best=dots.reduce((best,dot)=>Math.abs(parseFloat(dot.style.left)-pct)<Math.abs(parseFloat(best.style.left)-pct)?dot:best);
      if(!best.classList.contains('selected'))moveCursor(+best.dataset.point);
    }
    document.addEventListener('pointerdown',e=>{
      if(e.target.id==='plot-cursor'&&!e.target.disabled){
        e.preventDefault();e.target.focus({preventScroll:true});e.target.setPointerCapture(e.pointerId);pointTo(e);
      }
    });
    document.addEventListener('pointermove',pointTo);
    if(coachMode)return;
    $('#measure-dialog').addEventListener('submit',e=>{e.preventDefault();saveMeasurement(e.target);});
    $('#measure-dialog').addEventListener('cancel',e=>{if($('#measure-form')?.dataset.busy)e.preventDefault();});
    $('#measure-dialog').addEventListener('close',e=>{if(!e.target.open)e.target.replaceChildren();});
    window.addEventListener('pagehide',()=>{revision++;fetching=false;clearMeasurements('loading');});
    window.addEventListener('pageshow',e=>{if(e.persisted){refreshDay();afterRender();}});
    window.addEventListener('online',()=>{
      if(['overview','inbody','analysis'].includes(currentView))loadBody();
    });
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden){
        refreshDay();
        if((['overview','inbody','analysis'].includes(currentView))&&!$('#measure-form')?.dataset.busy)loadBody();
      }
    });
    setInterval(refreshDay,60000);
  }
  return {init,shared,afterRender,summary,weekly,bodyView,count,sessions,
    composition:()=>({readings:readable()?readings:[],bodyState,fields})};

})();
