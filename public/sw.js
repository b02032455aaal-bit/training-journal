'use strict';

// Never persist protected pages, auth redirects, or API data. Only a failed
// navigation to the journal itself gets this self-contained, data-free screen.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname !== '/') return;
  event.respondWith(fetch(req).catch(() => new Response(offline, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
    }
  })));
});

const offline = `<!doctype html>
<html lang="ja"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#365fe7"><title>オフライン | Training Journal</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:20px;background:#f5f7fb;color:#25334b;font:16px/1.7 system-ui,sans-serif;
display:grid;place-items:center;min-height:100vh;min-height:100dvh}
main{width:min(100%,380px);background:white;border:1px solid #e4e9f2;border-radius:20px;padding:24px}
b{color:#365fe7;letter-spacing:1.5px;font-size:14px}h1{font-size:23px;margin:12px 0 8px}
p{margin:0 0 20px}button{min-height:48px;font:inherit;font-weight:600;color:#2149bd;background:#edf2ff;border:0;border-radius:10px;cursor:pointer}
#retry{color:white;background:#365fe7;width:100%}section{border-top:1px solid #e4e9f2;margin-top:24px;padding-top:18px;text-align:center}
output{display:block;font:600 46px/1.5 system-ui;font-variant-numeric:tabular-nums}
div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
</style></head>
<body><main><b>TRAINING JOURNAL</b><h1>接続できません</h1>
<p>記録の表示と保存には通信が必要です。接続を確認してから再度お試しください。</p>
<button id="retry">再読み込み</button>
<section>休憩タイマー<output aria-live="off">01:00</output>
<div><button>60秒</button><button>90秒</button><button>120秒</button></div>
</section></main>
<script>
const clock = document.querySelector('output');
let timer;
document.querySelector('#retry').onclick = () => location.reload();
for (const button of document.querySelectorAll('section button')) {
  button.onclick = () => {
    clearInterval(timer);
    const end = Date.now() + parseInt(button.textContent, 10) * 1000;
    function paint() {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      clock.textContent = '0' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (!left) clearInterval(timer);
    }
    timer = setInterval(paint, 250);
    paint();
  };
}
</script></body></html>`;
