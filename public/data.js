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
  records: [
    ['2026-09-27','パーソナル','personal','3ed406b659bd80d8b866e8930f8918b6'],
    ['2026-09-28','脚 / 腕','strength','3ed406b659bd80d9ae71eb5a18625615'],
    ['2026-10-03','HYROX training','hybrid','HYROX-training-3f1406b659bd80a38b27eab4c16150b9'],
    ['2026-10-06','胸上部','strength','3f1406b659bd807fa10cef933d76c341'],
    ['2026-10-09','脚','strength','3f4406b659bd80b3a9c4e88cda5966e4'],
    ['2026-10-10','F45','hybrid','F45-3f1406b659bd80e6b623f15034779557'],
    ['2026-10-11','HYROX Training','hybrid','HYROX-Training-3f5406b659bd80bfaa44c1b4bc284c36'],
    ['2026-10-12','背中','strength','3f8406b659bd80a78a34ec718504a2f4'],
    ['2026-10-13','胸','strength','3f8406b659bd80fd8135f39416ff2dd3'],
    ['2026-10-16','脚','strength','3fb406b659bd8054b050d766b2f064f7'],
    ['2026-10-17','HYROX Half','hybrid','HYROX-Half-3fd406b659bd803cb580cb9af1238812'],
    ['2026-10-18','Personal','personal','Personal-3fd406b659bd8047a45ff9c9b95056fa'],
    ['2026-10-23','胸上部','strength','402406b659bd8062bb92f5d1aac98a09'],
    ['2026-10-23','ペース走','running','403406b659bd80378ed6db5585446348'],
    ['2026-10-24','F45','hybrid','F45-402406b659bd8003828dcb2fe065661e'],
    ['2026-10-25','Personal','personal','Personal-403406b659bd80609094cd38a4d034b2'],
    ['2026-10-25','ペース走','running','404406b659bd8034b953f910edd3f572'],
    ['2026-10-28','背中','strength','407406b659bd80d3bfc1f4654438bcda'],
    ['2026-10-31','F45','hybrid','F45-40a406b659bd80ac8538e402b846d7aa'],
    ['2026-10-18','ペース走','running','40b406b659bd8066acbbd5b4eea2184e'],
    ['2026-10-25','ペース走','running','40b406b659bd80bc838de80bfa84c13a'],
    ['2026-10-25','personal','personal','personal-40b406b659bd802082c0d7b12fd1a8a7'],
    ['2026-10-28','背中','strength','40b406b659bd8006bfa0da9b277ad926'],
    ['2026-10-31','F45','hybrid','F45-40b406b659bd80b8ba1fe426ed4cbc52'],
    ['2026-11-01','personal','personal','personal-40b406b659bd80e4a640e637d61df7a8'],
    ['2026-11-01','ペース走','running','40b406b659bd80029777dad5c1d60ac6'],
    ['2026-11-03','HYROX','hybrid','HYROX-410406b659bd8045a2b2f51b4c73259a'],
    ['2026-11-07','HYROX','hybrid','HYROX-413406b659bd8029b1e9e275a5874655'],
    ['2026-11-09','朝','other','413406b659bd8081a9acdb5143b6638b'],
    ['2026-11-18','胸上部','strength','41c406b659bd803483e0d6315f6aea48'],
    ['2026-11-20','背中','strength','41e406b659bd8043a4b0f712cbf33102'],
    ['2026-11-21','F45','hybrid','F45-41f406b659bd8072b60ef7bad21d2833'],
    ['2026-11-30','胸','strength','410406b659bd80158115d6913b181790']
  ].map((r,i)=>({id:'notion-'+i,date:r[0],name:r[1],type:r[2],source:'https://intriguing-snake-5bf.notion.site/'+r[3],origin:'notion',status:r[0]>'2026-11-21'?'planned':'recorded',duration:null,note:r[2]==='other'?'原本のタイトルは「朝」です。種別・時間・実施セットの詳細は未登録です。':'Notionカレンダーから取り込んだ記録です。時間・実施セットの詳細は未登録です。'}))
};
