(() => {
  const el = name => document.getElementById('coach-'+name);
  const dialog=el('dialog'), issue=el('create'), revoke=el('revoke');
  const preview=document.createElement('button');
  preview.type='button';
  preview.className='button secondary';
  preview.textContent='共有中の画面を確認（3分間）';
  preview.hidden=true;
  el('status').after(preview);
  let seq=0, busy=false, link='', timer;
  function clear(){
    clearTimeout(timer);
    el('result').hidden=el('url').hidden=el('confirm').hidden=true;
    link=el('url').value='';
    el('copy').textContent='リンクをコピー';
  }
  function display(active,message){
    el('status').textContent=active
      ? `共有中 · 直近${active.days}日${active.body?'（InBody含む）':'（実績のみ）'} · ${new Date(active.expires).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})} JSTまで`
      : message;
    issue.textContent=active?'リンクを再発行':'リンクを発行';
    revoke.hidden=!active;
    preview.hidden=!active;
    issue.disabled=revoke.disabled=false;
    if(active){
      const check=()=>{
        const ms=active.expires-Date.now();
        if(ms<=0){clear();display(null,'有効期限が切れました');}
        else timer=setTimeout(check,Math.min(86400000,ms));
      };
      check();
    }
  }
  async function run(method){
    if(busy)return;
    const n=++seq;
    busy=true;
    clear();
    preview.hidden=true;
    issue.disabled=revoke.disabled=true;
    el('status').textContent='確認中…';
    try{
      const res=await fetch('/api/coach',{
        method,signal:AbortSignal.timeout(15000),cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json','X-Journal-Action':'coach'},
        body:method==='POST'?JSON.stringify({days:+el('days').value,minutes:+el('minutes').value,body:el('body').checked}):undefined
      });
      if(!res.ok)throw Error();
      const {active,url}=await res.json();
      if(n!==seq)return;
      display(active,method==='DELETE'?'共有を停止しました':'共有リンクはありません');
      if(url){
        link=url;
        el('result').hidden=false;
        el('copy').scrollIntoView({block:'nearest'});
      }
    }catch{
      if(n===seq)el('status').textContent='共有状態を確認できません。接続とログインを確認して開き直してください。';
    }finally{if(n===seq)busy=false;}
  }
  preview.onclick=async()=>{
    if(busy)return;
    const n=++seq;
    busy=true;
    issue.disabled=revoke.disabled=preview.disabled=true;
    try{
      const res=await fetch('/api/coach',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json','X-Journal-Action':'coach'},
        body:JSON.stringify({preview:true}),signal:AbortSignal.timeout(15000)});
      if(!res.ok)throw Error();
      const {url}=await res.json();
      if(n===seq&&dialog.open)location.assign(url);
    }catch{
      if(n===seq)el('status').textContent='プレビューを開けませんでした。共有状態を再確認してください。';
    }finally{
      if(n===seq)busy=issue.disabled=revoke.disabled=preview.disabled=false;
    }
  };
  el('open').onclick=()=>{
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('mobile-menu').setAttribute('aria-expanded','false');
    el('body').checked=false;
    el('days').value='28';
    el('minutes').value='10080';
    revoke.hidden=true;
    dialog.showModal();
    run('GET');
  };
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  dialog.querySelector('form').onsubmit=e=>{if(busy)e.preventDefault();};
  dialog.onclose=()=>{seq++;busy=preview.disabled=false;clear();};
  window.addEventListener('pagehide',()=>{if(dialog.open)dialog.close();clear();});
  function confirmChange(stop){
    el('confirm').hidden=false;
    el('question').textContent=stop?'今のリンクからの閲覧を停止しますか？':'今のリンクを無効にして、選択した条件で再発行しますか？';
    el('yes').textContent=stop?'停止する':'再発行する';
    el('yes').onclick=()=>run(stop?'DELETE':'POST');
    el('no').onclick=()=>{el('confirm').hidden=true;};
    el('no').focus();
  }
  issue.onclick=()=>revoke.hidden?run('POST'):confirmChange(false);
  revoke.onclick=()=>confirmChange(true);
  el('preview').onclick=()=>{if(link)window.open(link,'_blank','noopener,noreferrer');};
  el('copy').onclick=async()=>{
    if(!link)return;
    try{await navigator.clipboard.writeText(link);el('copy').textContent='コピーしました';}
    catch{el('url').value=link;el('url').hidden=false;el('url').select();el('copy').textContent='選択したURLをコピーしてください';}
  };
})();
