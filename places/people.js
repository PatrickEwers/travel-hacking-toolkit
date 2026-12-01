// Walkabout People: names of people you met at a place, shown on the place card (and on the
// "You are here" card), plus a searchable People page. Self-contained: app.html only loads this file.
// Data: place.people = [{ name, role, note, met:'YYYY-MM-DD', gone:true }] in data/places.json.
// Names added in the app are saved on this device like stars and travel in Export → My changes.
(() => {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const sheetEl = () => document.getElementById('sheet');
const place = id => allPlaces().find(p => p.id === id);
const peopleOf = p => (p && Array.isArray(p.people) ? p.people : []);
const today = () => new Intl.DateTimeFormat('en-CA').format(new Date());
const fmtDate = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '';
const save = (id, list) => setField(id, 'people', list);

const css = document.createElement('style');
css.textContent = `
  .ppl { margin-top:10px; padding:10px 12px; border-radius:12px; background:var(--bg2); }
  .ppl h3 { margin:0 0 6px; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); display:flex; align-items:center; }
  .ppl h3 button { margin-left:auto; min-height:30px; padding:0 12px; border-radius:999px; font-size:13px; font-weight:600; text-transform:none; letter-spacing:0; }
  .ppl-row { display:flex; align-items:baseline; gap:8px; padding:6px 0; border-top:1px solid var(--line); }
  .ppl-row:first-of-type { border-top:0; }
  .ppl-row b { font-size:18px; }
  .ppl-row .meta { flex:1; min-width:0; }
  .ppl-row.gone b { color:var(--muted); text-decoration:line-through; font-weight:600; }
  .ppl-row button { border:0; background:none; min-height:32px; padding:0 6px; color:var(--muted); font-size:15px; }
  .ppl-none { color:var(--muted); font-size:14px; }
  .ppl-form input { width:100%; margin-top:6px; padding:10px; border:1px solid var(--line); border-radius:8px; background:var(--bg); color:var(--fg); font-size:16px; }
  .ppl-form label { display:flex; align-items:center; gap:8px; margin-top:8px; font-size:14px; color:var(--fg); }
  .ppl-form label input { width:20px; height:20px; margin:0; min-height:0; }
  .ppl-place { padding:10px 0; border-bottom:1px solid var(--line); cursor:pointer; }
  .ppl-place:last-child { border-bottom:0; }
`;
document.head.appendChild(css);

const line = x => [x.role, x.gone ? (x.note || 'no longer here') : x.note, x.met && 'met ' + fmtDate(x.met)].filter(Boolean).join(' · ');
function block(p) {
  const list = peopleOf(p);
  return `<div class="ppl" data-ppl="${esc(p.id)}"><h3>👥 People here<button data-ppl-add>＋ Add</button></h3>
    ${list.length ? list.map((x, i) => `<div class="ppl-row ${x.gone ? 'gone' : ''}"><b>${esc(x.name)}</b><span class="meta">${esc(line(x))}</span><button data-ppl-edit="${i}" aria-label="Edit ${esc(x.name)}">✎</button></div>`).join('')
      : '<div class="ppl-none">No names saved yet.</div>'}</div>`;
}
// Put the block on the place card: right under "You are here" when you are standing there, otherwise after the status buttons.
function inject(id, isHere) {
  const p = place(id), s = sheetEl(); if (!p || !s) return;
  const old = s.querySelector('.ppl'); if (old) old.remove();
  const anchor = (isHere && s.querySelector('h2')) || s.querySelector('.seg') || s.querySelector('h2');
  if (!anchor) return;
  anchor.insertAdjacentHTML('afterend', block(p));
  const el = s.querySelector('.ppl');
  el.querySelector('[data-ppl-add]').onclick = () => form(id, -1, isHere);
  el.querySelectorAll('[data-ppl-edit]').forEach(b => b.onclick = () => form(id, +b.dataset.pplEdit, isHere));
}
function form(id, i, isHere) {
  const p = place(id), list = peopleOf(p).slice(), x = list[i] || { met: today() };
  const el = sheetEl().querySelector('.ppl');
  el.innerHTML = `<h3>${i < 0 ? 'Add a person' : 'Edit ' + esc(x.name)}</h3><div class="ppl-form">
    <input id="ppl-name" placeholder="Name" value="${esc(x.name || '')}" autocomplete="off" autocapitalize="words">
    <input id="ppl-role" placeholder="Role (waitress, owner, regular…)" value="${esc(x.role || '')}" autocomplete="off">
    <input id="ppl-note" placeholder="Note (how to remember them)" value="${esc(x.note || '')}" autocomplete="off">
    <label><input type="checkbox" id="ppl-gone" ${x.gone ? 'checked' : ''}> No longer here</label>
    <div class="row"><button class="primary" id="ppl-save">Save</button><button id="ppl-cancel">Cancel</button>${i >= 0 ? '<button id="ppl-del">Remove</button>' : ''}</div></div>`;
  const v = k => el.querySelector('#ppl-' + k).value.trim();
  el.querySelector('#ppl-name').focus();
  el.querySelector('#ppl-cancel').onclick = () => inject(id, isHere);
  el.querySelector('#ppl-save').onclick = () => {
    if (!v('name')) return el.querySelector('#ppl-name').focus();
    const next = { name: v('name'), role: v('role') || undefined, note: v('note') || undefined, met: x.met || today(), gone: el.querySelector('#ppl-gone').checked || undefined };
    if (i < 0) list.push(next); else list[i] = next;
    save(id, list); inject(id, isHere);
  };
  const del = el.querySelector('#ppl-del');
  if (del) del.onclick = () => { list.splice(i, 1); save(id, list); inject(id, isHere); };
}

// People page: every place that has names, with a search box. Opens from More → People, or #people.
function showPeople() {
  if (typeof setView === 'function' && typeof view !== 'undefined' && view !== 'map') setView('map');
  const withPeople = allPlaces().filter(p => peopleOf(p).length).sort((a, b) => a.name.localeCompare(b.name));
  open(`<h2>👥 People</h2><input id="ppl-q" type="search" placeholder="Search a name or a place" autocomplete="off" style="width:100%;margin-top:8px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--fg);font-size:16px">
    <div id="ppl-list"></div>`);
  const s = sheetEl(), draw = () => {
    const q = s.querySelector('#ppl-q').value.trim().toLowerCase();
    const rows = withPeople.map(p => ({ p, list: peopleOf(p).filter(x => !q || (x.name + ' ' + p.name + ' ' + (x.role || '') + ' ' + (x.note || '')).toLowerCase().includes(q)) })).filter(r => r.list.length);
    s.querySelector('#ppl-list').innerHTML = rows.map(r => `<div class="ppl-place" data-id="${esc(r.p.id)}"><div class="meta">${esc(r.p.name)}${r.p.city ? ' · ' + esc(r.p.city) : ''}</div>
      ${r.list.map(x => `<div class="ppl-row ${x.gone ? 'gone' : ''}"><b>${esc(x.name)}</b><span class="meta">${esc(line(x))}</span></div>`).join('')}</div>`).join('')
      || `<div class="ppl-none" style="margin-top:12px">${withPeople.length ? 'No match.' : 'No names saved yet. Open a place and tap ＋ Add under People here.'}</div>`;
    s.querySelectorAll('.ppl-place').forEach(el => el.onclick = () => showPlace(el.dataset.id));
  };
  s.querySelector('#ppl-q').oninput = draw; draw();
}
window.showPeople = showPeople;

// Hook the app: add the block to every place card, and a People entry to the More menu.
const appShowPlace = window.showPlace;
window.showPlace = (id, isHere, keepView) => { appShowPlace(id, isHere, keepView); inject(id, isHere); };
const appShowMore = window.showMore;
window.showMore = () => {
  appShowMore();
  const menu = sheetEl().querySelector('.menu'), n = allPlaces().reduce((s, p) => s + peopleOf(p).filter(x => !x.gone).length, 0);
  if (menu) { menu.insertAdjacentHTML('afterbegin', `<button id="ppl-menu">👥 People${n ? ' · ' + n : ''}</button>`); menu.querySelector('#ppl-menu').onclick = showPeople; }
};
document.querySelectorAll('.nav [data-nav="more"]').forEach(b => b.onclick = () => window.showMore());
if (decodeURIComponent(location.hash.slice(1)) === 'people') showPeople();
// A place opened by a #place-id link is drawn before this file loads: add the block to that card too.
else if (typeof shownId !== 'undefined' && shownId && sheetEl().classList.contains('show') && sheetEl().querySelector('.seg')) inject(shownId, typeof shownHere !== 'undefined' && shownHere);
})();
