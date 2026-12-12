window.TRAINING_DATA = {
  sourceDate: '2026-11-21',
  calendarDate: '2026-12-12',
  sourceCoverage: '2026年10〜12月のカレンダー（9月末の2件を含み、無題の空ページを除く）',
  sourceUrl: 'https://intriguing-snake-5bf.notion.site/24829078737c47509997f047b063c847',
  running: {
    profileDate:'2026-11-21', zoneMin:136, zoneMax:147, alert:145, cruiseMin:138, cruiseMax:143,
    lthr:169, racePeak:200, raceAverage:179, raceTime:'1:20:48', racePace:'4:30',
    phases:[
      {start:0,end:10,name:'導入・ウォームアップ',speed:'9.0 → 10.0',incline:'0.5 → 1.0',cue:'最初の3〜5分は9.0 km/h・傾斜0.5%から。心拍が130 bpm前後に上がり、体調に余裕があれば10.0 km/h・1.0%へ徐々に調整。'},
      {start:10,end:35,name:'巡航',speed:'10.0〜10.5',incline:'1.0',cue:'138〜143 bpmを目安に、会話できる楽さを確認。145 bpmに近づいたら負荷を上げず、10.0 km/hへ戻すなど調整。'},
      {start:35,end:60,name:'後半の心拍上昇に対応',speed:'9.5〜10.0',incline:'0.5 または 0.0',cue:'145 bpmから早めに負荷を調整。まず傾斜を下げ、それでも上がる場合は速度を0.2〜0.3 km/hずつ下げる。'}
    ]
  },
  programs: [
    {id:'chest',name:'胸上部 / ペース走',en:'UPPER CHEST',tag:'胸・肩',day:'水曜日',color:'blue',source:'376406b659bd8081974fe6d737a84230',note:'2026年Q3の原本メニュー。種目名の「or」は元ページの代替表記です。ランの時間は別のペース走ガイドを参照してください。',exercises:[
      {name:'インクラインバーベルベンチプレス',alt:'またはインクラインダンベルプレス',weight:'70 kg',reps:'8',sets:5,rest:90,image:'assets/exercises/incline-barbell.png'},
      {name:'インクラインダンベルプレス',alt:'またはインクラインバーベルベンチプレス',weight:'26〜30 kg',reps:'8',sets:5,rest:90,image:'assets/chest.png'},
      {name:'バーベルオーバーヘッドプレス',weight:'25 kg',reps:'10',sets:4,rest:60,image:'assets/exercises/overhead-press.png'},
      {name:'インクラインダンベルフライ',weight:'14 kg',reps:'15',sets:4,rest:60,image:'assets/exercises/incline-fly.png'}
    ]},
    {id:'back',name:'背中 / 肩',en:'BACK & SHOULDERS',tag:'背中・肩',day:'火曜日',color:'green',source:'3c6406b659bd802fa492c9fdb4441472',note:'2026年Q3の原本メニュー。ラットプルダウンの重量は原本に数値指定がありません。スーパーセットは1組を1セットとして表示しています。',exercises:[
      {name:'チンニング',weight:'加重 +5 kg',reps:'8〜10',sets:3,rest:60,image:'assets/exercises/chin-up.png'},
      {name:'ラットプルダウン',weight:'未指定（重め）',reps:'10〜12',sets:5,rest:60,image:'assets/back.png'},
      {name:'ベントオーバーロウ',weight:'60〜70 kg',reps:'12',sets:4,rest:60,image:'assets/exercises/barbell-row.png'},
      {name:'ダンベルサイドレイズ / リアレイズ',alt:'スーパーセット',weight:'サイド 8 kg / リア 6 kg',reps:'15',sets:5,rest:60,image:'assets/exercises/raise-superset.png',artWide:true}
    ]},
    {id:'legs',name:'脚 / 上腕',en:'LEGS & ARMS',tag:'脚・腕',day:'木曜日',color:'orange',source:'3c6406b659bd8009a520e5b2d2029e45',note:'2026年Q3の原本メニュー。表示セット数は本運動のみです。EZバーの重量表記は片側の追加重量を示します。',warmup:['レッグスイング：前後・横 各10回','GG：20 kg × 10回（原本表記）','サイドスクワット（ゴブレットスタンス）：10 kg × 20回 × 3セット'],exercises:[
      {name:'バーベルスクワット',weight:'90〜95 kg',reps:'10',sets:3,rest:90,image:'assets/legs.png'},
      {name:'バーベルスクワット（高レップ）',weight:'60 kg',reps:'15',sets:3,rest:60,image:'assets/legs.png'},
      {name:'ルーマニアンデッドリフト',weight:'90 kg',reps:'12',sets:3,rest:60,image:'assets/exercises/romanian-deadlift.png'},
      {name:'トライセプスエクステンション / EZバーカール',weight:'EZバー + 片側7.5 kg',reps:'12',sets:4,rest:60,image:'assets/exercises/arm-superset.png',artWide:true}
    ]}
  ],
  schedule: [
    {day:'日',name:'パーソナル',detail:'脚 / クロスフィット',type:'personal'},
    {day:'月',name:'休養 / ペース走',detail:'ペース走 & 腹筋は任意',type:'recovery'},
    {day:'火',name:'背中 / 肩',detail:'4種目 · 17セット',type:'strength',program:'back'},
    {day:'水',name:'胸上部 / ペース走',detail:'4種目 · 18セット',type:'strength',program:'chest'},
    {day:'木',name:'脚 / 上腕',detail:'4種目 · 13セット',type:'strength',program:'legs'},
    {day:'金',name:'休養 / ペース走',detail:'ペース走 & 腹筋は任意',type:'recovery'},
    {day:'土',name:'F45',detail:'HIIT / コンディショニング',type:'hybrid'}
  ],
  records: []
};
