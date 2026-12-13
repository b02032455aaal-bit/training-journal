'use strict';
const D = window.TRAINING_DATA;
const coachMode = document.body.hasAttribute('data-coach');
const outsideShare = d => coachMode && (d < D.start || d > D.end);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = {
    analysis: '<path d="M3 3v18h18M6 15l5-6 4 4 6-8"/><path d="M16 5h5v5"/>',
    weekly: '<path d="M4 20h16M5 16v-5m5 5V4m5 12V8m5 8v-3"/>',
    inbody: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8a10 10 0 0 1 10 0l-2 4a6 6 0 0 0-6 0L7 8zm5 3 1-3"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    home: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>', program: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>', calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h1M15 14h1M8 17h1"/>', logs: '<path d="M8 4H5a2 2 0 0 0-2 2v14h15V6a2 2 0 0 0-2-2h-3"/><rect x="7" y="2" width="7" height="4" rx="1"/><path d="M7 10h7M7 14h7M7 18h4"/>', guide: '<path d="M12 5c-4-3-8-2-9-1v15c4-1 6 0 9 2 3-2 5-3 9-2V4c-1-1-5-2-9 1v16"/>', check: '<path d="m5 12 4 4L19 6"/>', arrow: '<path d="M5 12h14M14 7l5 5-5 5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[n] || icons.program}</svg>`;
const typeNames = { strength: '筋力トレーニング', running: 'ランニング', hybrid: 'HYROX / F45', personal: 'パーソナル', recovery: 'リカバリー', other: '未分類' };
let today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
const dateObj = d => new Date(d + 'T12:00:00+09:00');
const toDate = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(d);
const plusDays = (d, n) => { const x = dateObj(d); x.setDate(x.getDate() + n); return toDate(x); };
const weekday = d => new Intl.DateTimeFormat('ja-JP', { weekday: 'short', timeZone: 'Asia/Tokyo' }).format(dateObj(d));
const dow = d => ['日', '月', '火', '水', '木', '金', '土'].indexOf(weekday(d));
const monthLabel = m => `${Number(m.slice(0, 4))}年${Number(m.slice(5))}月`;
const dateLabel = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}（${weekday(d)}）`;
const tag = t => `<span class="tag ${esc(t)}">${esc(typeNames[t] || t)}</span>`;
const isPlanned = r => r.status === 'planned' || r.date > today;
const plannedBadge = r => isPlanned(r) ? '<span class="planned-badge">予定</span>' : '';
// Only the scoped API projection is in memory. This page has no owner sync or form handlers.
let ready = false, selectedDay = today, calendarMonth = today.slice(0, 7), currentView = 'overview';
let recordFilter = { q: '', type: '', month: '' };
const syncError = '';
const records = () => D.records;
let routes = [];
function navigation() {
    routes = [['overview', 'home', 'ホーム'], ['calendar', 'calendar', 'カレンダー'], ['weekly', 'weekly', '週間レポート'], ['analysis', 'analysis', 'トレーニング分析'], ['logs', 'logs', 'トレーニング記録'], ['inbody', 'inbody', 'InBody 体組成']].filter(([id]) => id !== 'inbody' || D.shareBody);
    $('#mobile-nav').innerHTML = routes.filter(([id]) => id !== 'inbody').map(([id, i, label]) => `<a href="#${id}" data-nav="${id}">${icon(i)}<span>${({ overview: 'ホーム', calendar: '予定表', logs: '記録', weekly: '週間', analysis: '分析' })[id]}</span></a>`).join('');
    $('#nav').innerHTML = routes.map(([id, i, label]) => `<a href="#${id}" data-nav="${id}">${icon(i)}<span>${label}</span></a>`).join('');
}
function refreshDateLabel() { $('#today-label').textContent = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short', timeZone: 'Asia/Tokyo' }).format(dateObj(today)); }
refreshDateLabel();
function heading(title, subtitle, label = '') { return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div>${label ? `<span class="heading-tag">${label}</span>` : ''}</div>`; }
function recordRow(r) { return `<button class="record-row" data-record="${esc(r.id)}"><div class="record-date"><strong>${r.date.slice(8)}</strong><span>${r.date.slice(5, 7)}月 ${weekday(r.date)}</span></div><div><h3>${esc(r.name)} ${plannedBadge(r)}</h3>${Analysis.brief(r)}<p>${r.duration ? `${r.duration}分` : '時間未記録'}</p></div>${tag(r.type)}<span class="arrow">›</span></button>`; }
function latestShared() {
    const latest = records()[0];
    return `<span class="section-label"><span class="dot"></span>直近のトレーニング</span>
    ${latest ? `<h3>${esc(latest.name)}</h3><p>${dateLabel(latest.date)}${latest.duration ? ' · ' + esc(latest.duration) + '分' : ''}</p>
      ${tag(latest.type)}<button class="text-button" data-record="${esc(latest.id)}">詳細を見る <span>→</span></button>` :
        '<h3>記録なし</h3><p>共有期間内の実績はありません。</p>'}`;
}
function sharedDay(date) {
    const first = records().find(r => r.date === date);
    return { day: weekday(date), name: first ? esc(first.name) : '—' };
}
function renderOverview() {
    const m = today.slice(0, 7), monthRecords = records().filter(r => r.date.startsWith(m) && !isPlanned(r));
    const dates = new Set(monthRecords.map(r => r.date));
    const monday = plusDays(today, -((dow(today) + 6) % 7));
    return heading('今日も、一歩ずつ。', '毎日のトレーニングを、ひとつの場所に。', '自分のペースで、着実に。') + `<div class="dashboard-top">
    <section class="hero"><div class="hero-copy"><span class="eyebrow">BUILD YOUR NEXT CHAPTER</span><h2>積み重ねを、<br>次の強さに。</h2><p>共有期間の実績と週ごとの変化を確認できます。</p><a class="button primary" href="#weekly">週間レポートを見る <span>→</span></a></div><div class="hero-art"><img src="assets/chest.png" alt="インクラインダンベルプレスをするトレーニングイラスト" width="512" height="512" fetchpriority="high"></div></section>
    <section class="today-card">${latestShared()}</section></div>
    ${Progress.summary(monthRecords.length, dates.size, 0)}${Analysis.link()}<section><div class="section-head"><div><h2>今週のトレーニング実績</h2><p>日付を選ぶと記録を確認できます</p></div><a class="text-button" href="#calendar">カレンダーへ <span>→</span></a></div>
    <div class="week-strip">${Array.from({ length: 7 }, (_, i) => { const d = plusDays(monday, i), s = sharedDay(d), n = Progress.count(d); return `<button class="day-card ${d === today ? 'today' : ''}" data-day="${d}" ${outsideShare(d) ? 'disabled' : ''} aria-label="${dateLabel(d)} ${s.name} 実施${n}回"><span class="day-top"><span>${s.day}</span><strong class="day-number">${Number(d.slice(8))}</strong>${d === today ? '<span class="today-pill">TODAY</span>' : ''}</span><span class="day-name">${s.name}</span><span class="day-type ${n ? 'has-record' : ''}"><i></i>${outsideShare(d) ? '期間外' : n ? `実施 ${n}回` : '記録なし'}</span></button>`; }).join('')}</div></section>
    <div class="dashboard-bottom"><section><div class="section-head"><div><h2>最近の記録</h2><p>小さな積み重ねを振り返る</p></div><a class="text-button" href="#logs">すべて見る <span>→</span></a></div><div class="recent-list">${records().filter(r => !isPlanned(r)).slice(0, 4).map(recordRow).join('') || ('<div class="empty">共有期間内の記録はありません。</div>')}</div></section></div>`; }
function renderCalendar() {
    const start = calendarMonth + '-01', first = plusDays(start, -dow(start));
    const end = new Date(Number(calendarMonth.slice(0, 4)), Number(calendarMonth.slice(5)), 0).getDate(), cells = Math.ceil((dow(start) + end) / 7) * 7;
    const dayRecords = records().filter(r => r.date === selectedDay);
    return heading('トレーニングカレンダー', '日付を選んで、その日の記録を確認。') + `

    <section class="panel calendar-panel"><div class="calendar-heading"><h2>${monthLabel(calendarMonth)}</h2><div class="calendar-controls"><button class="icon-button" data-month="-1" ${calendarMonth <= D.start.slice(0, 7) ? 'disabled' : ''} aria-label="前の月">‹</button><button class="button secondary small" data-action="calendar-today">今月</button><button class="icon-button" data-month="1" ${calendarMonth >= D.end.slice(0, 7) ? 'disabled' : ''} aria-label="次の月">›</button></div></div>
    <div class="calendar-grid">${['日', '月', '火', '水', '木', '金', '土'].map(d => `<div class="calendar-dow">${d}</div>`).join('')}${Array.from({ length: cells }, (_, i) => { const d = plusDays(first, i), list = records().filter(r => r.date === d); return `<div class="calendar-cell ${d.startsWith(calendarMonth) ? '' : 'outside'} ${d === today ? 'is-today' : ''} ${d === selectedDay ? 'selected-day' : ''}"><button class="cal-day" data-calendar-day="${d}" ${outsideShare(d) ? 'disabled' : ''} aria-pressed="${d === selectedDay}" aria-label="${dateLabel(d)}の記録${list.length}件を表示">${Number(d.slice(8))}</button>${list.map(r => `<button class="cal-event ${r.type}" data-record="${esc(r.id)}" aria-label="${dateLabel(d)} ${esc(r.name)}${isPlanned(r) ? ' 予定' : ''}">${isPlanned(r) ? '予定 · ' : ''}${esc(r.name)}</button>`).join('')}<div class="cal-dots" aria-hidden="true">${list.map(r => `<i class="${r.type}"></i>`).join('')}</div></div>`; }).join('')}</div>
    <div class="legend">${Object.entries(typeNames).filter(([k]) => k !== 'recovery').map(([k, v]) => `<span class="${k}"><i></i>${v}</span>`).join('')}</div></section>

    <section class="panel calendar-day-detail"><div class="section-head"><div><h2>${dateLabel(selectedDay)}の記録</h2><p>${dayRecords.length}件のトレーニング</p></div></div>${dayRecords.length ? dayRecords.map(recordRow).join('') : '<div class="empty">この日の記録はまだありません。</div>'}</section>
    `;
}
function filteredRecords() { const q = recordFilter.q.toLowerCase(); return records().filter(r => (!q || (r.name + ' ' + (r.exercises || []).map(ex => ex.name).join(' ')).toLowerCase().includes(q)) && (!recordFilter.type || r.type === recordFilter.type) && (!recordFilter.month || r.date.startsWith(recordFilter.month))); }
function recordTable() { const r = filteredRecords(); return r.length ? `<div class="mobile-record-list">${r.map(recordRow).join('')}</div><div class="table-wrap"><table class="records-table"><thead><tr><th>日付</th><th>メニュー</th><th>種別</th><th>時間</th></tr></thead><tbody>${r.map(x => `<tr><td>${x.date.slice(0, 4)} / ${dateLabel(x.date)}</td><td><button class="record-name" data-record="${esc(x.id)}">${esc(x.name)} ${plannedBadge(x)}${Analysis.brief(x)}</button></td><td>${tag(x.type)}</td><td>${x.duration ? x.duration + ' 分' : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">条件に合う記録がありません。条件を変更してください。</div>'; }
function renderLogs() { return heading('トレーニング記録', 'メニューや種目から、共有された記録を確認。', `${records().length}件`) + `<div class="toolbar"><input class="search-input" id="record-search" aria-label="記録を検索" placeholder="メニュー・種目で検索…" value="${esc(recordFilter.q)}"><select id="type-filter" aria-label="種別で絞り込む"><option value="">すべての種別</option>${Object.entries(typeNames).map(([k, v]) => `<option value="${k}" ${recordFilter.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select><input type="month" id="month-filter" aria-label="月で絞り込む" value="${recordFilter.month}"><button class="button secondary small" data-action="clear-filters">解除</button></div>
    <section class="panel" id="records-container">${recordTable()}</section>`; }
function render() {
    if (!ready)
        return;
    const route = location.hash.slice(1);
    currentView = routes.some(r => r[0] === route) ? route : 'overview';
    document.querySelectorAll('[data-nav]').forEach(a => {
        const active = a.dataset.nav === currentView;
        a.classList.toggle('active', active);
        if (active)
            a.setAttribute('aria-current', 'page');
        else
            a.removeAttribute('aria-current');
    });
    document.body.dataset.view = currentView;
    $('#page-crumb').textContent = routes.find(r => r[0] === currentView)[2];
    $('#main').innerHTML = ({ overview: renderOverview, calendar: renderCalendar, weekly: Progress.weekly,
        inbody: Progress.bodyView, analysis: Analysis.view, logs: renderLogs }[currentView])();
    Progress.afterRender();
    $('#sidebar').classList.remove('open');
    $('#mobile-menu').setAttribute('aria-expanded', 'false');
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
function openDetail(id) {
    const r = records().find(r => r.id === id);
    if (!r)
        return;
    $('#detail-content').innerHTML = `<div class="dialog-heading">
    <div><span class="eyebrow">TRAINING RECORD</span><h2 id="detail-title">${esc(r.name)}</h2></div>
    <button class="icon-button" data-close aria-label="閉じる">×</button></div>
    <div class="detail-meta"><span>${r.date.slice(0, 4)}年 ${dateLabel(r.date)}</span>${tag(r.type)}</div>
    <div class="detail-meta"><span>時間：${r.duration ? esc(r.duration) + '分' : '未記録'}</span></div>
    ${LiftEditor.detail(r)}
    <div class="dialog-actions"><button class="button primary" data-close>閉じる</button></div>`;
    $('#detail-dialog').showModal();
    $('#detail-dialog').scrollTop = 0;
}
document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!ready || !b)
        return;
    if (b.hasAttribute('data-close')) {
        b.closest('dialog').close();
        return;
    }
    const { record, day, calendarDay, month, action } = b.dataset;
    if (record)
        openDetail(record);
    if (day) {
        selectedDay = day;
        calendarMonth = day.slice(0, 7);
        location.hash = 'calendar';
    }
    if (calendarDay) {
        selectedDay = calendarDay;
        render();
    }
    if (month) {
        const start = calendarMonth + '-01';
        calendarMonth = plusDays(start, month === '1' ? 31 : -1).slice(0, 7);
        selectedDay = calendarMonth + '-01';
        if (selectedDay < D.start)
            selectedDay = D.start;
        render();
    }
    if (action === 'calendar-today') {
        calendarMonth = today.slice(0, 7);
        selectedDay = today;
        render();
    }
    if (action === 'clear-filters') {
        recordFilter = { q: '', type: '', month: '' };
        render();
    }
});
document.addEventListener('change', e => {
    if (e.target.id === 'type-filter' || e.target.id === 'month-filter') {
        recordFilter[e.target.id === 'type-filter' ? 'type' : 'month'] = e.target.value;
        $('#records-container').innerHTML = recordTable();
    }
});
document.addEventListener('input', e => { if (e.target.id === 'record-search') {
    recordFilter.q = e.target.value;
    $('#records-container').innerHTML = recordTable();
} });
$('#mobile-menu').addEventListener('click', () => { const open = $('#sidebar').classList.toggle('open'); $('#mobile-menu').setAttribute('aria-expanded', String(open)); });
document.addEventListener('click', e => { if (innerWidth <= 760 && !e.target.closest('#sidebar') && !e.target.closest('#mobile-menu')) {
    $('#sidebar').classList.remove('open');
    $('#mobile-menu').setAttribute('aria-expanded', 'false');
} });
document.addEventListener('keydown', e => { if (e.key === 'Escape') {
    $('#sidebar').classList.remove('open');
    $('#mobile-menu').setAttribute('aria-expanded', 'false');
} });
Progress.init();
function discardView() {
    ready = false;
    D.records = [];
    Progress.shared([]);
    $('#detail-dialog').close();
    $('#detail-content').replaceChildren();
    $('#main').replaceChildren();
    $('#quick-week').replaceChildren();
    $('#quick-week').removeAttribute('aria-label');
}
CoachView(data => {
    discardView();
    today = data.end;
    D.start = data.start;
    D.end = today;
    D.shareBody = Array.isArray(data.measurements);
    D.records = data.records.map((r, i) => ({ ...r, type: Object.hasOwn(typeNames, r.type) ? r.type : 'other', id: 'shared-' + i, origin: 'shared', status: 'recorded' }));
    if (outsideShare(selectedDay)) {
        selectedDay = today;
        calendarMonth = today.slice(0, 7);
    }
    Progress.shared(data.measurements || []);
    $('#quick-body').hidden = !D.shareBody;
    document.body.classList.toggle('workouts-only', !D.shareBody);
    ready = true;
    navigation();
    refreshDateLabel();
    render();
}, discardView);
