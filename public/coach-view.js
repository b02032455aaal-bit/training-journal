'use strict';
// Keep the bearer in memory only. Subsequent fragments are ordinary journal routes.
window.TRAINING_DATA={shared:true,records:[],programs:[],sourceDate:''};
const CoachView=(()=>{
  let token=location.hash.slice(1);
  history.replaceState(null,'',location.pathname);
  return function start(show,discard){
    const refresh=$('#coach-refresh'), retry=$('#coach-retry');
    let sequence=0, timer, expiry, previous='';
    function clear(message,canRetry=false){
      sequence++;
      clearTimeout(timer);
      previous='';
      $('#coach-journal').hidden=true;
      $('#coach-gate').hidden=false;
      $('#coach-message').textContent=message;
      retry.hidden=!canRetry;
      discard();
    }
    function expired(){
      token='';
      clearTimeout(expiry);
      clear('リンクの有効期限が切れたか、共有が停止されました。');
    }
    async function load(){
      if(!token)return expired();
      const n=++sequence, started=performance.now();
      clearTimeout(timer);
      refresh.disabled=retry.disabled=true;
      try{
        const res=await fetch('/api/coach-view',{headers:{Authorization:'Bearer '+token},
          credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
        if(n!==sequence)return;
        if(res.status===401)return expired();
        if(!res.ok)throw Error();
        const {remaining,...data}=await res.json();
        if(n!==sequence)return;
        const ttl=remaining-(performance.now()-started);
        if(!(ttl>0))return expired();
        clearTimeout(expiry);
        if(ttl<2147483647)expiry=setTimeout(expired,ttl);
        const snapshot=JSON.stringify(data);
        if(previous!==snapshot){
          const until=new Date(data.expires).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
          $('#coach-dates').textContent=`共有期間 ${data.start.replaceAll('-','/')} 〜 ${data.end.replaceAll('-','/')}　閲覧期限 ${until} JST`;
          $('#coach-gate').hidden=true;
          $('#coach-journal').hidden=false;
          show(data);
          previous=snapshot;
        }
        timer=setTimeout(load,60000);
      }catch{
        if(n===sequence)clear('記録を取得できません。接続を確認して再試行してください。',true);
      }finally{
        if(n===sequence)refresh.disabled=retry.disabled=false;
      }
    }
    if(!/^(?:preview-)?[0-9a-f]{64}$/.test(token))return clear('共有されたリンクを末尾まで含めて開いてください。');
    refresh.onclick=retry.onclick=load;
    const hide=()=>clear('共有リンクを確認しています…');
    document.addEventListener('visibilitychange',()=>document.hidden?hide():load());
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden)load();});
    if(!document.hidden)load();
  };
})();
