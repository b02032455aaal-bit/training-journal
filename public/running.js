'use strict';

function runPhase(minute){return D.running.phases.find(p=>minute<p.end)||D.running.phases[2];}
function runFeedback(minute,raw){
  const hr=Number(raw),p=runPhase(minute);
  if(raw===''||!Number.isInteger(hr)||hr<40||hr>240)return {tone:'neutral',title:'心拍数を入力して目安を確認',text:'心拍は時計で確認して手入力してください。Zeppとの自動連携や通知機能はありません。'};
  if(hr>D.running.zoneMax)return {tone:'high',title:'Zone 2の上限を超えています',text:'負荷を下げて様子を見ましょう。傾斜があれば下げ、必要に応じて速度も落とします。数値だけでなく体調・呼吸も確認してください。'};
  if(hr>=D.running.alert)return {tone:'alert',title:'145 bpm以上：早めに負荷を調整',text:minute<35?'負荷を上げず、速度が10.0 km/hを超えていれば戻すなど調整。心拍が上がり続ける場合は傾斜・速度を下げましょう。':'まず傾斜を0.5%または0.0%へ。それでも上昇する場合は速度を0.2〜0.3 km/hずつ下げる目安です。'};
  if(minute>=60)return {tone:'neutral',title:'60分のプラン終了',text:'急に止まらず、楽な歩行などで徐々にクールダウン。実際の時間・平均心拍・ゾーン内時間を記録しましょう。'};
  if(hr>=D.running.zoneMin)return {tone:'target',title:'設定したZone 2の範囲内',text:hr>=138&&hr<=143?'巡航の目安138〜143 bpmに入っています。会話できる楽さと心拍の推移を確認して続けましょう。':'設定範囲136〜147 bpm内です。上限へ近づける必要はありません。体調や心拍の推移を見ながら調整しましょう。'};
  return {tone:'neutral',title:minute<10?'導入はゆっくり':'設定したZone 2より低め',text:minute<10?p.cue:'数値だけに合わせて無理に上げず、呼吸と体調を確認。余裕があれば少しずつ調整し、心拍の反応を見ましょう。'};
}
function runMonitor(){
  const p=runPhase(runElapsed),f=runFeedback(runElapsed,runHeartRate);
  return `<div class="run-current-phase"><span class="tiny-label">${runElapsed>=60?'FINISH':'CURRENT PHASE'}</span><h3>${runElapsed>=60?'クールダウンへ':p.name}</h3><div class="run-settings"><div><small>速度の目安</small><strong>${runElapsed>=60?'徐々に減速':p.speed}<em>${runElapsed>=60?'':' km/h'}</em></strong></div><div><small>傾斜の目安</small><strong>${runElapsed>=60?'楽な設定':p.incline}<em>${runElapsed>=60?'':' %'}</em></strong></div></div><p>${runElapsed>=60?'予定時間と実際の走行時間を分けて振り返りましょう。':p.cue}</p></div><div class="run-feedback ${f.tone}" role="status" aria-live="polite"><strong>${f.title}</strong><p>${f.text}</p></div><p class="run-water">${runElapsed<20?'20分・40分に給水と暑さを確認。':runElapsed<40?'20分の給水チェック。次は40分に確認。':'40分の給水チェック。体調・暑さを確認。'} 送風を使い、喉の渇きや発汗に合わせて補給。</p>`;
}
function runProfile(){const r=D.running;return `<details class="panel run-profile"><summary>あなたの基準データ <span>2026.11.21 提供</span></summary><div class="run-profile-grid"><div><small>Zepp LTHR · アプリ推定</small><strong>${r.lthr} <em>bpm</em></strong></div><div><small>レース最高心拍 · 申告値</small><strong>${r.racePeak} <em>bpm</em></strong></div><div><small>レース平均心拍 · 申告値</small><strong>${r.raceAverage} <em>bpm</em></strong></div><div><small>HYROXタイム · 申告値</small><strong>${r.raceTime}</strong></div><div><small>HYROXラン平均 · 申告値</small><strong>${r.racePace} <em>/km</em></strong></div><div><small>Zepp Zone 2 · 設定値</small><strong>${r.zoneMin}–${r.zoneMax} <em>bpm</em></strong></div></div><p>提供いただいた数値を設定の目安として使用しています。レース最高心拍は、検査で測定した最大心拍数とは区別して表示しています。レース心拍だけからLTHRを175〜180 bpmへ変更したり、競技能力の順位を判定したりはしていません。</p><p>年齢からの心拍数推定は一般的な目安です。暑さ・疲労・水分状態でも心拍は変わるため、体感と合わせて判断してください。</p><div class="run-references"><a href="https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/target-heart-rates/" target="_blank" rel="noopener noreferrer">AHA：心拍数の目安</a><a href="https://support.polar.com/uk-en/heart_rate_based_training" target="_blank" rel="noopener noreferrer">Polar：心拍に影響する条件</a><a href="https://www.polar.com/us-en/guide/heart-rate-data-analysis" target="_blank" rel="noopener noreferrer">Polar：乳酸閾値の測定</a></div></details>`;}
function renderRunning(){
  const r=D.running;
  const intro=heading('自分の心拍で、走りを整える。','Zone 2のベース走と、原本のペース走を目的に合わせて選択。','RUNNING')+programTypeNav(true);
  const modes=`<div class="run-mode-tabs" aria-label="ランニングの目的"><button data-run-mode="zone2" aria-pressed="${runMode==='zone2'}">Zone 2 · 60分</button><button data-run-mode="pace" aria-pressed="${runMode==='pace'}">ペース走 · 原本</button></div>`;
  if(runMode==='pace')return intro+modes+`<section class="panel run-original"><div class="run-original-heading"><div><span class="eyebrow">NOTION REFERENCE</span><h2>原本のペース走</h2><p>2026年Q3のガイドにある、一定ペースのランニング。</p></div><img src="assets/exercises/treadmill-run.png" alt="トレッドミルで走るイラスト" width="240" height="200"></div><div class="run-original-metrics"><div><small>原本の心拍目安</small><strong>152–167 <em>bpm</em></strong></div><div><small>原本の速度目安</small><strong>10.6–11.0 <em>km/h</em></strong></div><div><small>頻度の目安</small><strong>週1 <em>回</em></strong></div></div><div class="pace-box"><div><strong>3 min</strong><span>ウォームアップ</span></div><div><strong>20–40 min</strong><span>一定ペースの本練習</span></div><div><strong>3 min</strong><span>クールダウン</span></div></div><p>この原本の心拍帯は、ZeppのZone 2設定136〜147 bpmとは異なります。数値を混ぜず、その日の目的に合わせて選択してください。原本の強度は、提供されたレース最高心拍200 bpmから再計算していません。</p><div class="run-actions"><button class="button primary" data-action="log-run">ペース走の記録フォームを開く</button><a class="text-button" href="https://intriguing-snake-5bf.notion.site/3c7406b659bd8023ba97eb500d381927" target="_blank" rel="noopener noreferrer">原本ガイドを確認</a></div></section>`+runProfile();
  return intro+modes+`<section class="run-hero panel"><div><span class="eyebrow">YOUR AEROBIC BASE</span><h2>Zone 2 トレッドミル走</h2><p>速度は出発点。心拍と体感を見ながら、60分を調整。</p><div class="run-targets"><div><small>Zeppの目標帯</small><strong>${r.zoneMin}–${r.zoneMax} <em>bpm</em></strong></div><div><small>早めに調整</small><strong>${r.alert} <em>bpm</em></strong></div><div><small>巡航時の目安</small><strong>${r.cruiseMin}–${r.cruiseMax} <em>bpm</em></strong></div></div></div><img src="assets/exercises/treadmill-run.png" alt="トレッドミルで楽なペースで走るイラスト" width="320" height="280"></section>
    <section class="panel run-console"><div class="section-head"><div><h2>いまの設定を確認</h2><p>経過時間と時計の心拍を手入力すると、目安が切り替わります。</p></div><span class="run-manual">手動チェック</span></div><div class="run-inputs"><label for="run-elapsed">経過時間 <output id="run-minute" for="run-elapsed">${runElapsed}分</output><input type="range" id="run-elapsed" min="0" max="60" step="1" value="${runElapsed}"><span class="run-range-labels"><span>0分</span><span>30分</span><span>60分</span></span></label><label for="run-heart-rate">心拍数（手入力）<div class="run-hr-field"><input id="run-heart-rate" type="number" inputmode="numeric" min="40" max="240" step="1" placeholder="例：142" value="${esc(runHeartRate)}"><span>bpm</span></div></label></div><div id="run-monitor">${runMonitor()}</div></section>
    <section class="run-plan"><div class="section-head"><div><h2>60分を、3つのフェーズに</h2><p>提供いただいた0〜10分・10〜35分・35〜60分の時間割を採用。</p></div></div><div class="run-phase-grid">${r.phases.map((p,i)=>`<button class="run-phase-card" data-run-minute="${p.start}" aria-label="${p.start}分の設定を見る"><span class="run-phase-number">0${i+1}</span><span class="run-phase-time">${p.start}–${p.end} <small>min</small></span><strong>${p.name}</strong><span class="run-phase-spec">${p.speed} km/h<br>傾斜 ${p.incline}%</span><span class="run-phase-cue">${p.cue}</span></button>`).join('')}</div><p class="run-note">10.0 km/hは6:00/km。速度・傾斜は試すための初期目安で、必ず目標心拍になる設定ではありません。20分・40分は給水と暑さを確認するタイミングです。</p></section>
    <section class="panel run-review"><div><h2>走ったあとは、心拍の推移も残す</h2><p>平均心拍140〜143 bpmは振り返りの参考値。平均だけでは範囲外の時間が分からないため、136〜147 bpmの滞在時間、前半・後半の心拍、速度・傾斜の変更も記録しましょう。</p><p class="run-note">クールダウンは60分の後に別途。胸の痛み・めまいなどがあるときは運動を中止してください。</p></div><button class="button primary" data-action="log-run">このランの記録フォームを開く</button></section>`+runProfile();
}
function paintRun(){
  if(!$('#run-monitor'))return;
  $('#run-monitor').innerHTML=runMonitor();
  $('#run-minute').textContent=runElapsed+'分';
}
document.addEventListener('input',e=>{
  if(e.target.id==='run-elapsed'){runElapsed=Number(e.target.value);paintRun();}
  if(e.target.id==='run-heart-rate'){runHeartRate=e.target.value;paintRun();}
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.runMode){runMode=b.dataset.runMode;render();}
  if(b.hasAttribute('data-run-minute')){runElapsed=Number(b.dataset.runMinute);$('#run-elapsed').value=runElapsed;paintRun();$('#run-elapsed').focus();}
  if(b.dataset.action==='log-run')openRecord({name:runMode==='zone2'?'Zone 2 トレッドミル走':'ペース走',type:'running',duration:runMode==='zone2'?60:null,note:runMode==='zone2'?'目標：Zepp Zone 2 136〜147 bpm（予定60分。実際の時間へ修正）\n実測平均心拍：\n136〜147 bpmの滞在時間：\n前半 / 後半の心拍：\n速度・傾斜の変更：\n体感・給水・室温：':'原本のペース走ガイドを参照\n実際の時間・速度・傾斜：\n平均心拍・心拍の推移：\n体感：'});
});
