(() => {
'use strict';
const CFG = window.NW_CONFIG || {};
const S = window.Store;
const ICONS = window.ICONS || {};

// ---------- Hilfsfunktionen ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (n) => Number(n || 0).toLocaleString('de-AT', { style: 'currency', currency: 'EUR' });
const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(n * 100) / 100;
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const fmtDate = (d) => (d ? new Date(d + 'T12:00').toLocaleDateString('de-AT') : '');
const norm = (s) => String(s || '').trim().toLowerCase();
const fmtNum = (n) => String(r2(n)).replace('.', ',');
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const rgba = (hex, a) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const EMBLEM = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="#1c1f23" stroke="#ff7a1a" stroke-width="6"/>
  <circle cx="50" cy="50" r="27" fill="none" stroke="#3a3f45" stroke-width="3"/>
  <path d="M35 70 V30 H42 L58 56 V30 H65 V70 H58 L42 44 V70 Z" fill="#ecebe8"/>
</svg>`;
// Für die PDF als Bild (das PDF-Programm zeichnet eingebettete SVG nicht)
const EMBLEM_IMG = `<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(EMBLEM.replace('<svg ', '<svg width="200" height="200" '))}" alt="">`;

const STATUS = { offen: 'Offen', arbeit: 'In Arbeit', fertig: 'Fertig', abgerechnet: 'Bezahlt' };
const DEFAULTS = {
  firma: CFG.firma || 'Naschenweng', zusatz: 'Kfz-Werkstatt', adresse: '', telefon: '', email: '',
  stundensatz: 50, ust: 0, ustHinweis: 'Kostenaufstellung ohne Umsatzsteuerausweis.',
  fusstext: 'Vielen Dank für Ihr Vertrauen!', mitarbeiter: 'Lukas, Kollege', aufschlag: 20, logo: ''
};

// Marken-Abzeichen: Kürzel in einem farbigen Feld (keine Hersteller-Logos)
const MARKEN = {
  'vw': 'VW', 'volkswagen': 'VW', 'audi': 'AUDI', 'bmw': 'BMW', 'mercedes': 'MB', 'mercedes-benz': 'MB', 'skoda': 'ŠK', 'škoda': 'ŠK',
  'seat': 'SEAT', 'cupra': 'CUP', 'opel': 'OPEL', 'ford': 'FORD', 'renault': 'REN', 'peugeot': 'PEU', 'citroen': 'CIT', 'citroën': 'CIT',
  'fiat': 'FIAT', 'alfa': 'ALFA', 'toyota': 'TOY', 'mazda': 'MAZ', 'honda': 'HON', 'hyundai': 'HYU', 'kia': 'KIA', 'nissan': 'NIS',
  'volvo': 'VOL', 'dacia': 'DAC', 'suzuki': 'SUZ', 'mitsubishi': 'MIT', 'subaru': 'SUB', 'tesla': 'TES', 'porsche': 'POR', 'mini': 'MINI',
  'jeep': 'JEEP', 'land': 'LR', 'range': 'LR', 'jaguar': 'JAG', 'lexus': 'LEX', 'smart': 'SMA', 'iveco': 'IVE', 'man': 'MAN',
  'yamaha': 'YAM', 'ktm': 'KTM', 'kawasaki': 'KAW', 'ducati': 'DUC', 'harley': 'HD', 'harley-davidson': 'HD', 'vespa': 'VES',
  'piaggio': 'PIA', 'steyr': 'STEY', 'john': 'JD', 'fendt': 'FEN', 'lindner': 'LIN', 'claas': 'CLA', 'case': 'CASE', 'new': 'NH',
  'deutz': 'DEU', 'massey': 'MF', 'valtra': 'VAL', 'husqvarna': 'HUS', 'stihl': 'STI', 'aprilia': 'APR', 'triumph': 'TRI'
};
const PAL = ['#5aa7ff', '#36c77f', '#b98cff', '#ff7a7a', '#2ec4b6', '#f3c54b', '#ff8fc7', '#9aa7b8', '#a3d65c', '#4fd1e8', '#ffa35c'];
function markeInfo(m) {
  const n = norm(m);
  if (!n) return { t: '–', c: '#9aa7b8' };
  const t = MARKEN[n] || MARKEN[n.split(/\s+/)[0]] || n.replace(/[^a-zäöüß0-9]/gi, '').slice(0, 3).toUpperCase() || '?';
  return { t, c: PAL[hash(t) % PAL.length] };
}
const badgeKa = (f) => { const { t, c } = markeInfo(f && f.marke); return `<span class="brand" style="background:${c};color:#10131a">${esc(t)}</span>`; };
const badge = (f, cls = '') => { const { t, c } = markeInfo(f && f.marke); return `<span class="brand ${cls}" style="background:${rgba(c, 0.16)};color:${c}">${esc(t)}</span>`; };

// ---------- Daten ----------
const DB = { kunden: [], fahrzeuge: [], auftraege: [], artikel: [] };
let settingsDoc = {};
let fotos = [];
let fotoUnsub = null, fotoFor = null;
let subs = [];
const st = () => ({ ...DEFAULTS, ...settingsDoc });
const byId = (col, id) => DB[col].find((x) => x.id === id);
const mitarbeiter = () => st().mitarbeiter.split(',').map((s) => s.trim()).filter(Boolean);
const artikelByName = (name) => DB.artikel.find((a) => norm(a.name) === norm(name));
const fzName = (f) => f ? [f.marke, f.modell].filter(Boolean).join(' ') || 'Fahrzeug' : 'Kein Fahrzeug';
const plate = (f) => f && f.kennzeichen ? `<span class="plate">${esc(f.kennzeichen)}</span>` : '';
const kName = (k) => k ? ([k.vorname, k.nachname].filter(Boolean).join(' ') || k.name || '') : '';
const kSort = (k) => norm(k.nachname || k.name || '');
const kInit = (k) => { const n = kName(k).split(/\s+/).filter(Boolean); return ((n[0] || '?')[0] + (n[1] ? n[1][0] : '')).toUpperCase(); };
const avatar = (k) => { const c = PAL[hash(kName(k)) % PAL.length]; return `<span class="brand av" style="background:${rgba(c, 0.16)};color:${c}">${esc(kInit(k))}</span>`; };
const kundenSortiert = () => [...DB.kunden].sort((a, b) => kSort(a).localeCompare(kSort(b), 'de'));
const statusChip = (s) => `<span class="st st-${s}">${STATUS[s] || ''}</span>`;
const emptyBox = (icon, text) => `<div class="empty">${ic(icon)}<div>${text}</div></div>`;

function summen(a) {
  const arbeit = (a.arbeit || []).reduce((s, x) => s + num(x.std) * num(x.satz), 0);
  const teile = (a.teile || []).reduce((s, x) => s + num(x.menge) * num(x.preis), 0);
  const netto = r2(arbeit + teile);
  const ustSatz = num(st().ust);
  const ust = r2(netto * ustSatz / 100);
  return { arbeit: r2(arbeit), teile: r2(teile), netto, ustSatz, ust, gesamt: r2(netto + ust),
    std: r2((a.arbeit || []).reduce((s, x) => s + num(x.std), 0)) };
}

// Symbole in die festen Teile der Seite setzen
$$('[data-ic]').forEach((el) => { el.innerHTML = ic(el.dataset.ic, el.classList.contains('plusbtn') ? 'l' : ''); });

// ---------- Anmeldung und Start ----------
function showLogin(show) {
  $('#loginView').classList.toggle('hidden', !show);
  $('#appView').classList.toggle('hidden', show);
}
$$('.login .emblem').forEach((e) => { e.innerHTML = EMBLEM; });
$('#loginBtn').addEventListener('click', async () => {
  $('#loginMsg').textContent = '';
  try { await S.login($('#loginMail').value.trim(), $('#loginPw').value); }
  catch (e) { $('#loginMsg').textContent = 'Anmeldung fehlgeschlagen. E-Mail oder Passwort prüfen.'; }
});
$('#loginPw').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#loginBtn').click(); });

S.onUser((user) => {
  subs.forEach((f) => f()); subs = [];
  if (!user) { showLogin(true); return; }
  showLogin(false);
  $('#modeChip').classList.toggle('hidden', S.mode !== 'demo');
  for (const col of Object.keys(DB)) {
    subs.push(S.subscribe(col, (rows) => { DB[col] = rows; dataChanged(); }));
  }
  subs.push(S.subscribe('settings', (rows) => { settingsDoc = rows.find((r) => r.id === 'main') || {}; applyBrand(); dataChanged(); }));
  if (!location.hash) location.hash = '#/auftraege';
  render();
});

function applyBrand() {
  const s = st();
  $('#hdrLogo').innerHTML = s.logo ? `<img src="${s.logo}" alt="">` : EMBLEM;
  $('#hdrName').textContent = s.firma;
  $('#hdrSub').textContent = s.zusatz || 'Werkstatt';
  document.title = s.firma + ' Werkstatt';
}

// Neu zeichnen, aber nicht, während jemand tippt oder ein Finger auf dem Bildschirm ist.
let pending = false, ptrDown = false;
const editing = () => { const a = document.activeElement; return a && $('#main').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
function dataChanged() { pending = true; setTimeout(flush, 0); }
function flush() { if (pending && !editing() && !ptrDown) { pending = false; render(); } }
document.addEventListener('pointerdown', () => { ptrDown = true; }, true);
const up = () => { ptrDown = false; setTimeout(flush, 150); };
document.addEventListener('pointerup', up, true);
document.addEventListener('pointercancel', up, true);
$('#main').addEventListener('focusout', () => setTimeout(flush, 150));

// ---------- Navigation ----------
function route() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  return { name: p[0] || 'auftraege', id: p[1] ? decodeURIComponent(p[1]) : null };
}
window.addEventListener('hashchange', () => { pending = false; render(); window.scrollTo(0, 0); });

function render() {
  if ($('#appView').classList.contains('hidden')) return;
  const r = route();
  const tabOf = { auftrag: 'auftraege', fahrzeug: 'fahrzeuge', kunde: 'kunden' };
  $$('.tabbtn').forEach((t) => t.classList.toggle('on', t.dataset.tab === (tabOf[r.name] || r.name)));
  if (r.name !== 'auftrag' && fotoUnsub) { fotoUnsub(); fotoUnsub = null; fotoFor = null; fotos = []; }
  fillDatalists();
  const views = { auftraege: viewAuftraege, auftrag: viewAuftrag, fahrzeuge: viewFahrzeuge, fahrzeug: viewFahrzeug,
    kunden: viewKunden, kunde: viewKunde, lager: viewLager, einstellungen: viewEinstellungen };
  (views[r.name] || viewAuftraege)(r.id);
}

function fillDatalists() {
  $('#artikelListe').innerHTML = [...DB.artikel].sort((a, b) => a.name.localeCompare(b.name, 'de'))
    .map((a) => `<option value="${esc(a.name)}">${eur(a.preis)}${a.bestand != null ? ' · ' + fmtNum(a.bestand) + ' ' + esc(a.einheit || 'Stk') : ''}</option>`).join('');
  const arb = arbeitsWissen();
  $('#arbeitListe').innerHTML = Object.values(arb).map((x) => `<option value="${esc(x.text)}">Ø ${fmtNum(x.avg)} h</option>`).join('');
}

const pageHead = (title, sub, btn) => `<div class="phead"><div><h1>${title}</h1>${sub ? `<div class="mut">${sub}</div>` : ''}</div>${btn || ''}</div>`;
const searchBox = (id, ph, val) => `<div class="search">${ic('search')}<input id="${id}" type="search" placeholder="${ph}" value="${esc(val)}"></div>`;
const back = (href, label) => `<a class="back" href="${href}">${ic('chevron-left')}${label}</a>`;
const cardHead = (icon, title, right = '') => `<div class="chead"><h2>${ic(icon)}${title}</h2>${right}</div>`;

// ---------- Fenster von unten ----------
function openSheet(html, bind) {
  $('#sheetCard').innerHTML = html;
  $('#sheet').classList.remove('hidden');
  if (bind) bind($('#sheetCard'));
}
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetCard').innerHTML = ''; }
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });

// Eingabefelder für Vor- und Nachname (alte Kunden haben nur "name")
const kundeFelder = (k, p) => {
  const alt = k && !k.vorname && !k.nachname && k.name;
  return `<div class="grid2"><input id="${p}V" placeholder="Vorname" value="${esc((k && k.vorname) || '')}" autocomplete="off">
    <input id="${p}N" placeholder="Nachname" value="${esc((k && k.nachname) || (alt ? k.name : ''))}" autocomplete="off"></div>
    ${alt ? '<div class="hint">Bitte Vor- und Nachnamen prüfen – der Vorname wird für die WhatsApp-Anrede verwendet.</div>' : ''}`;
};
const leseKunde = (c, p) => {
  const vorname = $(`#${p}V`, c).value.trim(), nachname = $(`#${p}N`, c).value.trim();
  return { vorname, nachname, name: [vorname, nachname].filter(Boolean).join(' ') };
};

// ==========================================================
// AUFTRÄGE
// ==========================================================
let aufFilter = 'offen', aufSuche = '';
function viewAuftraege() {
  const m = $('#main');
  const cnt = (f) => DB.auftraege.filter(f).length;
  const laufend = cnt((a) => a.status === 'offen' || a.status === 'arbeit');
  const filters = [['offen', 'Laufend', laufend], ['fertig', 'Fertig', cnt((a) => a.status === 'fertig')],
    ['abgerechnet', 'Bezahlt', cnt((a) => a.status === 'abgerechnet')], ['alle', 'Alle', DB.auftraege.length]];
  m.innerHTML = `
    ${pageHead('Aufträge', laufend ? `${laufend} laufend` : 'Keine laufenden Aufträge', `<button class="btn-add" id="aNeu">${ic('plus', 's')}Neu</button>`)}
    ${searchBox('aSuche', 'Kennzeichen, Kunde, Arbeit …', aufSuche)}
    <div class="seg">${filters.map(([k, l, n]) => `<button data-f="${k}" class="${aufFilter === k ? 'on' : ''}">${l}<span class="n">${n}</span></button>`).join('')}</div>
    <div id="aList" class="list"></div>`;
  $('#aSuche').addEventListener('input', (e) => { aufSuche = e.target.value; listAuftraege(); });
  $('#aNeu').addEventListener('click', () => neuerAuftrag());
  $$('.seg button', m).forEach((b) => b.addEventListener('click', () => { aufFilter = b.dataset.f; viewAuftraege(); }));
  listAuftraege();
}
function auftragText(a) {
  const f = byId('fahrzeuge', a.fahrzeugId), k = byId('kunden', a.kundeId);
  return norm([a.beschreibung, a.kaNr, f && f.kennzeichen, f && f.marke, f && f.modell, kName(k),
    ...(a.arbeit || []).map((x) => x.text), ...(a.teile || []).map((x) => x.name)].join(' '));
}
function auftragItem(a, showKunde = true) {
  const f = byId('fahrzeuge', a.fahrzeugId), k = byId('kunden', a.kundeId);
  return `<a class="item" href="#/auftrag/${a.id}">
    ${badge(f)}
    <div><div class="t">${esc(fzName(f))}</div>
      <div class="s2">${plate(f)}${showKunde && k ? `<span>${esc(kName(k))}</span>` : ''}${a.timer ? '<span class="live"></span>' : ''}</div>
      <div class="d2">${esc(a.beschreibung || '')}${a.beschreibung ? ' · ' : ''}${fmtDate(a.datum)}</div></div>
    <div class="r">${statusChip(a.status)}<div class="amt">${eur(summen(a).gesamt)}</div></div>
  </a>`;
}
function listAuftraege() {
  const q = norm(aufSuche);
  const list = DB.auftraege.filter((a) => {
    if (aufFilter === 'offen' && !(a.status === 'offen' || a.status === 'arbeit')) return false;
    if (aufFilter === 'fertig' && a.status !== 'fertig') return false;
    if (aufFilter === 'abgerechnet' && a.status !== 'abgerechnet') return false;
    return !q || auftragText(a).includes(q);
  }).sort((a, b) => (b.datum || '').localeCompare(a.datum || '') || (b.erstellt || 0) - (a.erstellt || 0));
  $('#aList').innerHTML = list.map((a) => auftragItem(a)).join('') || emptyBox('wrench', 'Keine Aufträge.<br>Mit <b>+</b> legst du einen neuen an.');
}

// ---------- Neuer Auftrag ----------
function neuerAuftrag(preFahrzeugId) {
  let sel = preFahrzeugId || null;
  openSheet(`
    <h2>Neuer Auftrag</h2>
    ${searchBox('nSuche', 'Fahrzeug suchen (Kennzeichen, Kunde …)', '')}
    <div class="pick" id="nPick"></div>
    <details id="nNeu"><summary>${ic('plus', 's')}Neues Fahrzeug / neuer Kunde</summary>
      <div class="stack" style="margin-top:10px">
        <select id="nKunde"><option value="">Neuer Kunde …</option>
          ${kundenSortiert().map((k) => `<option value="${k.id}">${esc(kName(k))}</option>`).join('')}</select>
        <div class="stack" id="nKundeNeu">${kundeFelder(null, 'nK')}<input id="nKTel" type="tel" placeholder="Telefon (für WhatsApp)"></div>
        <div class="grid2"><input id="nMarke" placeholder="Marke (z. B. VW)"><input id="nModell" placeholder="Modell (z. B. Golf 7)"></div>
        <div class="grid2"><input id="nKz" placeholder="Kennzeichen" style="text-transform:uppercase"><input id="nKm" type="number" inputmode="numeric" placeholder="km-Stand"></div>
      </div>
    </details>
    <textarea id="nDesc" rows="3" placeholder="Was ist zu tun? (z. B. Service, Bremsen vorne, Motorlampe)"></textarea>
    <div class="btnbar"><button class="btn s" id="nAbb">Abbrechen</button><button class="btn p" id="nOk">Auftrag anlegen</button></div>
  `, (c) => {
    const pick = () => {
      const q = norm($('#nSuche', c).value);
      const list = DB.fahrzeuge.filter((f) => {
        const k = byId('kunden', f.kundeId);
        return !q || norm([f.kennzeichen, f.marke, f.modell, kName(k)].join(' ')).includes(q);
      }).slice(0, 30);
      $('#nPick', c).innerHTML = list.map((f) => {
        const k = byId('kunden', f.kundeId);
        return `<button data-id="${f.id}" class="${sel === f.id ? 'on' : ''}">${badge(f)}<span><b>${esc(fzName(f))}</b><br><span class="mut">${plate(f)} ${esc(kName(k))}</span></span></button>`;
      }).join('') || `<div class="mut">Noch keine Fahrzeuge – unten neu anlegen.</div>`;
      $$('#nPick button', c).forEach((b) => b.addEventListener('click', () => { sel = sel === b.dataset.id ? null : b.dataset.id; pick(); }));
    };
    pick();
    if (!DB.fahrzeuge.length) $('#nNeu', c).open = true;
    $('#nSuche', c).addEventListener('input', pick);
    $('#nKunde', c).addEventListener('change', (e) => $('#nKundeNeu', c).classList.toggle('hidden', !!e.target.value));
    $('#nAbb', c).addEventListener('click', closeSheet);
    $('#nOk', c).addEventListener('click', () => {
      let fahrzeugId = sel, kundeId = null;
      const neuFz = $('#nMarke', c).value.trim() || $('#nModell', c).value.trim() || $('#nKz', c).value.trim();
      if (neuFz) {
        kundeId = $('#nKunde', c).value;
        if (!kundeId) {
          const kd = leseKunde(c, 'nK');
          if (!kd.name) { alert('Bitte Vor- und Nachnamen eingeben oder einen Kunden wählen.'); return; }
          kundeId = S.add('kunden', { ...kd, telefon: $('#nKTel', c).value.trim(), email: '', adresse: '', notiz: '', erstellt: Date.now() });
        }
        fahrzeugId = S.add('fahrzeuge', { kundeId, marke: $('#nMarke', c).value.trim(), modell: $('#nModell', c).value.trim(),
          kennzeichen: $('#nKz', c).value.trim().toUpperCase(), km: num($('#nKm', c).value) || null, fin: '', baujahr: '', motor: '', notiz: '', erstellt: Date.now() });
      } else if (fahrzeugId) {
        kundeId = (byId('fahrzeuge', fahrzeugId) || {}).kundeId || null;
      } else { alert('Bitte ein Fahrzeug wählen oder neu anlegen.'); return; }
      const f = byId('fahrzeuge', fahrzeugId);
      const id = S.add('auftraege', { fahrzeugId, kundeId, datum: today(), status: 'offen', beschreibung: $('#nDesc', c).value.trim(),
        km: num($('#nKm', c).value) || (f && f.km) || null, arbeit: [], teile: [], fehlercodes: [], notiz: '', erstellt: Date.now() });
      closeSheet();
      location.hash = '#/auftrag/' + id;
    });
  });
}
$('#plusBtn').addEventListener('click', () => neuerAuftrag());

// ---------- Lernen aus früheren Aufträgen ----------
const STOP = new Set(['und', 'oder', 'der', 'die', 'das', 'den', 'dem', 'mit', 'von', 'für', 'bei', 'beim', 'ein', 'eine', 'auf', 'ist', 'nicht', 'bitte', 'neu', 'alle', 'zum', 'zur', 'vom']);
const words = (s) => norm(s).split(/[^a-z0-9äöüß]+/).filter((w) => w.length >= 3 && !STOP.has(w));
function arbeitsWissen() {
  const m = {};
  for (const a of DB.auftraege) for (const x of a.arbeit || []) {
    const k = norm(x.text); if (!k || !num(x.std)) continue;
    m[k] = m[k] || { text: x.text.trim(), sum: 0, n: 0 };
    m[k].sum += num(x.std); m[k].n++;
  }
  Object.values(m).forEach((x) => { x.avg = r2(x.sum / x.n); });
  return m;
}
function vorschlaege(a) {
  const mine = new Set(words([a.beschreibung, ...(a.arbeit || []).map((x) => x.text), ...(a.fehlercodes || []).map((x) => x.code)].join(' ')));
  if (!mine.size) return null;
  const f = byId('fahrzeuge', a.fahrzeugId);
  const myModel = norm(fzName(f));
  const scored = DB.auftraege.filter((p) => p.id !== a.id && ((p.teile || []).length || (p.arbeit || []).length)).map((p) => {
    const pw = new Set(words([p.beschreibung, ...(p.arbeit || []).map((x) => x.text), ...(p.fehlercodes || []).map((x) => x.code)].join(' ')));
    let hit = 0; mine.forEach((w) => { if (pw.has(w)) hit++; });
    const pf = byId('fahrzeuge', p.fahrzeugId);
    return { p, score: hit ? hit * 2 + (pf && norm(fzName(pf)) === myModel ? 1 : 0) : 0 };
  }).filter((x) => x.score > 0).sort((x, y) => y.score - x.score).slice(0, 4);
  if (!scored.length) return null;
  const haveT = new Set((a.teile || []).map((x) => norm(x.name)));
  const haveA = new Set((a.arbeit || []).map((x) => norm(x.text)));
  const teile = new Map(), arbeit = new Map();
  for (const { p } of scored) {
    (p.teile || []).forEach((t) => { const k = norm(t.name); if (k && !haveT.has(k) && !teile.has(k)) teile.set(k, t); });
    (p.arbeit || []).forEach((t) => { const k = norm(t.text); if (k && k !== 'arbeitszeit' && !haveA.has(k) && !arbeit.has(k)) arbeit.set(k, t); });
  }
  if (!teile.size && !arbeit.size) return null;
  return { teile: [...teile.values()].slice(0, 10), arbeit: [...arbeit.values()].slice(0, 6), n: scored.length };
}

// ---------- Auftrag-Detail ----------
function viewAuftrag(id) {
  const a = byId('auftraege', id);
  const m = $('#main');
  if (!a) { m.innerHTML = back('#/auftraege', 'Aufträge') + emptyBox('triangle-alert', 'Auftrag nicht gefunden.'); return; }
  if (fotoFor !== id) {
    if (fotoUnsub) fotoUnsub();
    fotoFor = id; fotos = [];
    fotoUnsub = S.subscribe('fotos', (rows) => { fotos = rows.sort((x, y) => (x.erstellt || 0) - (y.erstellt || 0)); if (route().id === id) dataChanged(); }, ['auftragId', id]);
  }
  const f = byId('fahrzeuge', a.fahrzeugId), k = byId('kunden', a.kundeId);
  const s = summen(a), ma = mitarbeiter();
  const tips = vorschlaege(a);
  const wissen = arbeitsWissen();

  m.innerHTML = `
  ${back('#/auftraege', 'Aufträge')}
  <div class="card">
    <div class="hero">${badge(f, 'lg')}
      <div><h3>${esc(fzName(f))}</h3>
        <div class="meta">${plate(f)}${k ? `<a href="#/kunde/${k.id}">${esc(kName(k))}</a>` : '<span>Kein Kunde</span>'}</div></div></div>
    <div class="stseg">${Object.entries(STATUS).map(([v, l]) => `<button data-st="${v}" class="st-${v} ${a.status === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="grid2">
      <label class="f">Datum<input type="date" data-a="datum" value="${esc(a.datum || '')}"></label>
      <label class="f">km-Stand<input type="number" inputmode="numeric" data-a="km" value="${a.km ?? ''}" placeholder="km"></label>
    </div>
    <label class="f" style="margin-top:12px">Auftrag / Kundenwunsch<textarea rows="2" data-a="beschreibung">${esc(a.beschreibung || '')}</textarea></label>
    <div class="actions">
      ${f ? `<a class="pill" href="#/fahrzeug/${f.id}">${ic('history', 's')}Historie</a>` : ''}
      ${k && k.telefon ? `<a class="pill" href="tel:${esc(k.telefon)}">${ic('phone', 's')}Anrufen</a>` : ''}
      ${a.kaNr ? `<span class="pill">${ic('hash', 's')}${esc(a.kaNr)}</span>` : ''}
    </div>
  </div>

  <div class="card">
    ${cardHead('scan-line', 'Fehlercodes')}
    <div class="lines">${(a.fehlercodes || []).map((x, i) => `
      <div class="line fc"><input data-arr="fehlercodes" data-i="${i}" data-k="code" value="${esc(x.code)}" placeholder="P0420" style="text-transform:uppercase">
      <input data-arr="fehlercodes" data-i="${i}" data-k="text" value="${esc(x.text)}" placeholder="Beschreibung">
      <button class="x" data-del="fehlercodes" data-i="${i}" aria-label="Entfernen">${ic('x')}</button></div>`).join('') || '<div class="mut">Keine Fehlercodes eingetragen.</div>'}</div>
    <button class="pill addrow" data-addrow="fehlercodes">${ic('plus', 's')}Fehlercode</button>
  </div>

  <div class="card">
    ${cardHead('clock', 'Arbeitszeit', `<span class="sumr">${eur(s.arbeit)}</span>`)}
    <div class="timer ${a.timer ? 'run' : ''}">
      <div><div class="clock" id="clock">${a.timer ? clockText(a.timer.start) : '0:00:00'}</div>
        <div class="mut">${a.timer ? 'läuft seit ' + new Date(a.timer.start).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }) + (a.timer.wer ? ' · ' + esc(a.timer.wer) : '') : 'Stoppuhr für diesen Auftrag'}</div></div>
      <button class="btn ${a.timer ? 'p' : 's'}" id="timerBtn">${a.timer ? ic('square', 's') + 'Stopp' : ic('play', 's') + 'Start'}</button>
    </div>
    <div class="lines">${(a.arbeit || []).map((x, i) => `
      <div class="line arb">
        <input list="arbeitListe" data-arr="arbeit" data-i="${i}" data-k="text" value="${esc(x.text)}" placeholder="Arbeit">
        <label class="u"><input class="n" inputmode="decimal" data-arr="arbeit" data-i="${i}" data-k="std" value="${x.std ? fmtNum(x.std) : ''}" placeholder="0"><span>Std</span></label>
        <label class="u"><input class="n" inputmode="decimal" data-arr="arbeit" data-i="${i}" data-k="satz" value="${x.satz ? fmtNum(x.satz) : ''}" placeholder="0"><span>€/h</span></label>
        <button class="x" data-del="arbeit" data-i="${i}" aria-label="Entfernen">${ic('x')}</button>
        <div class="sub"><select data-arr="arbeit" data-i="${i}" data-k="wer"><option value="">wer?</option>${ma.map((n) => `<option ${x.wer === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          ${wissen[norm(x.text)] && wissen[norm(x.text)].n > 1 ? `<span>sonst Ø ${fmtNum(wissen[norm(x.text)].avg)} h</span>` : ''}
          <b>${eur(num(x.std) * num(x.satz))}</b></div>
      </div>`).join('') || '<div class="mut">Noch keine Arbeitszeit.</div>'}</div>
    <button class="pill addrow" data-addrow="arbeit">${ic('plus', 's')}Arbeit</button>
  </div>

  <div class="card">
    ${cardHead('package', 'Teile & Material', `<span class="sumr">${eur(s.teile)}</span>`)}
    <div class="lines">${(a.teile || []).map((x, i) => {
      const art = artikelByName(x.name);
      const q = encodeURIComponent([x.name, f && f.marke, f && f.modell].filter(Boolean).join(' '));
      return `<div class="line teil">
        <input list="artikelListe" data-arr="teile" data-i="${i}" data-k="name" value="${esc(x.name)}" placeholder="Teil / Material">
        <label class="u"><input class="n" inputmode="decimal" data-arr="teile" data-i="${i}" data-k="menge" value="${x.menge ? fmtNum(x.menge) : ''}" placeholder="0"><span>${esc((art && art.einheit) || 'Stk')}</span></label>
        <label class="u"><input class="n" inputmode="decimal" data-arr="teile" data-i="${i}" data-k="preis" value="${x.preis ? num(x.preis).toFixed(2).replace(".", ",") : ''}" placeholder="0"><span>€</span></label>
        <button class="x" data-del="teile" data-i="${i}" aria-label="Entfernen">${ic('x')}</button>
        <div class="sub"><span class="row" style="gap:6px">
          ${x.name ? `<a class="pill sm fix" target="_blank" rel="noopener" href="https://www.ebay.at/sch/i.html?_nkw=${q}">${ic('shopping-cart', 's')}eBay</a>
          <a class="pill sm fix" target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}">${ic('search', 's')}Google</a>` : ''}
          <span class="fix">${art ? `Lager: ${fmtNum(art.bestand || 0)} ${esc(art.einheit || 'Stk')}` : (x.name ? 'neu' : '')}</span>
        </span><b>${eur(num(x.menge) * num(x.preis))}</b></div>
      </div>`;
    }).join('') || '<div class="mut">Noch keine Teile.</div>'}</div>
    <button class="pill addrow" data-addrow="teile">${ic('plus', 's')}Teil / Material</button>
    ${tips ? `<div class="tips"><div class="mut">${ic('lightbulb', 's')}Bei ${tips.n} ähnlichen Aufträgen verwendet – antippen zum Übernehmen</div>
      ${tips.arbeit.map((t, i) => `<button data-tipa="${i}">${ic('wrench', 's')}${esc(t.text)}${t.std ? ' · ' + fmtNum(t.std) + ' h' : ''}</button>`).join('')}
      ${tips.teile.map((t, i) => { const art = artikelByName(t.name); return `<button data-tipt="${i}">${ic('package', 's')}${esc(t.name)} · ${eur(art ? art.preis : t.preis)}</button>`; }).join('')}
    </div>` : ''}
  </div>

  <div class="card">
    ${cardHead('camera', 'Fotos', fotos.length ? `<span class="mut">${fotos.length}</span>` : '')}
    <div class="photos">
      ${fotos.map((p) => `<button class="ph" data-foto="${p.id}"><img src="${p.data}" alt="">${p.aufKA === false ? '<span class="off">nicht auf Kostenaufst.</span>' : ''}</button>`).join('')}
      <label class="addphoto">${ic('camera')}Foto<input type="file" accept="image/*" multiple id="fotoIn" hidden></label>
    </div>
  </div>

  <div class="card">
    ${cardHead('sticky-note', 'Interne Notiz')}
    <textarea rows="2" data-a="notiz" placeholder="Nur für euch, kommt nicht auf die Kostenaufstellung">${esc(a.notiz || '')}</textarea>
  </div>

  <div class="card">
    ${cardHead('receipt', 'Kosten')}
    <div class="sumline"><span>Arbeit (${fmtNum(s.std)} h)</span><b>${eur(s.arbeit)}</b></div>
    <div class="sumline"><span>Teile & Material</span><b>${eur(s.teile)}</b></div>
    ${s.ustSatz ? `<div class="sumline"><span>Netto</span><b>${eur(s.netto)}</b></div><div class="sumline"><span>USt ${fmtNum(s.ustSatz)} %</span><b>${eur(s.ust)}</b></div>` : ''}
    <div class="total"><span>Gesamt</span><b>${eur(s.gesamt)}</b></div>
    <div class="btnbar" style="margin-top:14px">
      <button class="btn p" id="kaBtn" style="flex-basis:100%">${ic('file-text', 's')}Kostenaufstellung</button>
      ${a.status === 'offen' || a.status === 'arbeit' ? `<button class="btn g" id="fertigBtn">${ic('circle-check', 's')}Fertig melden</button>` : ''}
      ${a.status === 'fertig' ? `<button class="btn g" id="abgBtn">${ic('badge-euro', 's')}Bezahlt</button>` : ''}
    </div>
  </div>
  <button class="btn d full" id="delBtn">${ic('trash-2', 's')}Auftrag löschen</button>`;

  bindAuftrag(a, tips);
}

function clockText(start) {
  const sec = Math.max(0, Math.floor((Date.now() - start) / 1000));
  return `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}
setInterval(() => {
  const c = $('#clock'); if (!c) return;
  const a = byId('auftraege', route().id);
  if (a && a.timer) c.textContent = clockText(a.timer.start);
}, 1000);

// Preis merken: Teil mit Preis landet im Lager, ein neuer Preis wird übernommen.
function lernePreis(name, preis) {
  name = String(name || '').trim(); preis = r2(num(preis));
  if (!name || !preis) return;
  const art = artikelByName(name);
  if (!art) {
    S.add('artikel', { name, preis, ek: null, bestand: 0, mindest: 0, einheit: 'Stk', lieferant: '', artNr: '', historie: [{ d: today(), p: preis }], erstellt: Date.now() });
  } else if (num(art.preis) !== preis) {
    S.update('artikel', art.id, { preis, historie: [...(art.historie || []), { d: today(), p: preis }].slice(-20) });
  }
}

function setStatus(a, status) {
  const patch = { status };
  if ((status === 'fertig' || status === 'abgerechnet') && !a.lagerGebucht) {
    // Teile einmalig aus dem Lager ausbuchen (nur Teile, die wirklich am Lager geführt werden)
    for (const t of a.teile || []) {
      const art = artikelByName(t.name);
      if (art && num(t.menge) && (num(art.bestand) > 0 || num(art.mindest) > 0)) S.update('artikel', art.id, { bestand: Math.max(0, r2(num(art.bestand) - num(t.menge))) });
    }
    patch.lagerGebucht = true;
    const f = byId('fahrzeuge', a.fahrzeugId);
    if (f && num(a.km) > num(f.km)) S.update('fahrzeuge', f.id, { km: num(a.km) });
  }
  if (status === 'abgerechnet' && !a.bezahltAm) patch.bezahltAm = today();
  if (a.timer && status !== 'arbeit' && status !== 'offen') {
    patch.arbeit = [...(a.arbeit || []), timerZeile(a)]; patch.timer = null;
  }
  S.update('auftraege', a.id, patch);
}
function timerZeile(a) {
  const h = Math.max(0.1, Math.round((Date.now() - a.timer.start) / 360000) / 10);
  return { text: 'Arbeitszeit', std: h, satz: num(st().stundensatz), wer: a.timer.wer || '' };
}

function bindAuftrag(a, tips) {
  const m = $('#main');
  const cur = () => byId('auftraege', a.id) || a;
  $$('[data-st]', m).forEach((b) => b.addEventListener('click', () => { if (cur().status !== b.dataset.st) setStatus(cur(), b.dataset.st); }));
  $$('[data-a]', m).forEach((el) => el.addEventListener('change', () => {
    const k = el.dataset.a;
    S.update('auftraege', a.id, { [k]: k === 'km' ? (num(el.value) || null) : el.value });
  }));
  $$('[data-arr]', m).forEach((el) => el.addEventListener('change', () => {
    const arr = el.dataset.arr, i = Number(el.dataset.i), k = el.dataset.k;
    const list = (cur()[arr] || []).map((x) => ({ ...x }));
    if (!list[i]) return;
    const numeric = ['std', 'satz', 'menge', 'preis'].includes(k);
    list[i][k] = numeric ? num(el.value) : (k === 'code' ? el.value.trim().toUpperCase() : el.value);
    if (arr === 'teile' && k === 'name') {
      const art = artikelByName(el.value);
      if (art && !num(list[i].preis)) list[i].preis = num(art.preis);
      if (!num(list[i].menge)) list[i].menge = 1;
      if (!art && num(list[i].preis)) lernePreis(el.value, list[i].preis);
    }
    if (arr === 'teile' && k === 'preis') lernePreis(list[i].name, list[i].preis);
    if (arr === 'arbeit' && k === 'text' && !num(list[i].std)) {
      const w = arbeitsWissen()[norm(el.value)]; if (w) list[i].std = w.avg;
    }
    S.update('auftraege', a.id, { [arr]: list });
  }));
  $$('[data-del]', m).forEach((b) => b.addEventListener('click', () => {
    const arr = b.dataset.del; const list = [...(cur()[arr] || [])]; list.splice(Number(b.dataset.i), 1);
    S.update('auftraege', a.id, { [arr]: list });
  }));
  $$('[data-addrow]', m).forEach((b) => b.addEventListener('click', () => {
    const arr = b.dataset.addrow;
    const neu = { arbeit: { text: '', std: 0, satz: num(st().stundensatz), wer: '' }, teile: { name: '', menge: 1, preis: 0 }, fehlercodes: { code: '', text: '' } }[arr];
    S.update('auftraege', a.id, { [arr]: [...(cur()[arr] || []), neu] });
    setTimeout(() => { const ins = $$(`[data-arr="${arr}"]`, $('#main')); const last = ins.filter((x) => x.dataset.k === Object.keys(neu)[0]).pop(); if (last) last.focus(); }, 30);
  }));
  if (tips) {
    $$('[data-tipa]', m).forEach((b) => b.addEventListener('click', () => {
      const t = tips.arbeit[Number(b.dataset.tipa)];
      S.update('auftraege', a.id, { arbeit: [...(cur().arbeit || []), { text: t.text, std: num(t.std), satz: num(st().stundensatz), wer: '' }] });
    }));
    $$('[data-tipt]', m).forEach((b) => b.addEventListener('click', () => {
      const t = tips.teile[Number(b.dataset.tipt)]; const art = artikelByName(t.name);
      S.update('auftraege', a.id, { teile: [...(cur().teile || []), { name: t.name, menge: num(t.menge) || 1, preis: art ? num(art.preis) : num(t.preis) }] });
    }));
  }
  $('#timerBtn').addEventListener('click', () => {
    const c = cur();
    if (c.timer) { S.update('auftraege', a.id, { timer: null, arbeit: [...(c.arbeit || []), timerZeile(c)] }); return; }
    let wer = '';
    const start = () => S.update('auftraege', a.id, { timer: { start: Date.now(), wer }, status: c.status === 'offen' ? 'arbeit' : c.status });
    const ma = mitarbeiter();
    if (ma.length > 1) {
      openSheet(`<h2>Wer arbeitet?</h2><div class="pick">${ma.map((n) => `<button data-w="${esc(n)}">${ic('user')}<b>${esc(n)}</b></button>`).join('')}</div><button class="btn s" id="wAbb">Abbrechen</button>`, (sc) => {
        $$('[data-w]', sc).forEach((b) => b.addEventListener('click', () => { wer = b.dataset.w; closeSheet(); start(); }));
        $('#wAbb', sc).addEventListener('click', closeSheet);
      });
    } else { wer = ma[0] || ''; start(); }
  });
  $('#fotoIn').addEventListener('change', async (e) => {
    for (const file of [...e.target.files]) {
      try {
        const data = await bildKlein(file, 1024, 400000);
        S.add('fotos', { auftragId: a.id, data, text: '', aufKA: true, erstellt: Date.now() });
      } catch (err) { alert('Foto konnte nicht geladen werden: ' + err.message); }
    }
  });
  $$('[data-foto]', m).forEach((b) => b.addEventListener('click', () => fotoSheet(fotos.find((p) => p.id === b.dataset.foto))));
  $('#kaBtn').addEventListener('click', () => kostenaufstellung(cur()));
  const fb = $('#fertigBtn'); if (fb) fb.addEventListener('click', () => setStatus(cur(), 'fertig'));
  const ab = $('#abgBtn'); if (ab) ab.addEventListener('click', () => setStatus(cur(), 'abgerechnet'));
  $('#delBtn').addEventListener('click', () => {
    if (!confirm('Diesen Auftrag mit allen Fotos endgültig löschen?')) return;
    fotos.forEach((p) => S.remove('fotos', p.id));
    S.remove('auftraege', a.id);
    location.hash = '#/auftraege';
  });
}

function fotoSheet(p) {
  if (!p) return;
  openSheet(`<img class="bigimg" src="${p.data}" alt="">
    <input id="fText" placeholder="Beschriftung (z. B. Bremsscheibe vorne links)" value="${esc(p.text || '')}">
    <label class="row" style="gap:10px"><input type="checkbox" id="fKA" style="width:auto" ${p.aufKA !== false ? 'checked' : ''}><span>Auf der Kostenaufstellung zeigen</span></label>
    <div class="btnbar"><button class="btn d" id="fDel">${ic('trash-2', 's')}Löschen</button><button class="btn p" id="fOk">Fertig</button></div>`, (c) => {
    $('#fOk', c).addEventListener('click', () => { S.update('fotos', p.id, { text: $('#fText', c).value.trim(), aufKA: $('#fKA', c).checked }); closeSheet(); });
    $('#fDel', c).addEventListener('click', () => { if (confirm('Foto löschen?')) { S.remove('fotos', p.id); closeSheet(); } });
  });
}

// Bild verkleinern, damit es in die Datenbank passt (max. ca. 400 KB)
function bildKlein(file, maxSide, maxLen, type = 'image/jpeg') {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let side = maxSide, q = 0.75, out = '';
      for (let i = 0; i < 8; i++) {
        const sc = Math.min(1, side / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        const ctx = cv.getContext('2d');
        if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); }
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        out = cv.toDataURL(type, q);
        if (out.length <= maxLen) break;
        side = Math.round(side * 0.8); q = Math.max(0.5, q - 0.08);
      }
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bildformat nicht lesbar')); };
    img.src = url;
  });
}

// ---------- Kostenaufstellung ----------
function kaHtml(a, f, k, s, set, bilder) {
  let pos = 0;
  const arbRows = (a.arbeit || []).filter((x) => num(x.std)).map((x) =>
    `<tr class="z"><td class="pos">${++pos}</td><td>${esc(x.text || 'Arbeitszeit')}</td><td class="n">${fmtNum(x.std)} h</td><td class="n">${eur(x.satz)}</td><td class="n">${eur(num(x.std) * num(x.satz))}</td></tr>`).join('');
  const teilRows = (a.teile || []).filter((x) => x.name || num(x.preis)).map((x) =>
    `<tr class="z"><td class="pos">${++pos}</td><td>${esc(x.name)}</td><td class="n">${fmtNum(x.menge)}</td><td class="n">${eur(x.preis)}</td><td class="n">${eur(num(x.menge) * num(x.preis))}</td></tr>`).join('');
  const kontakt = [set.adresse, set.telefon, set.email].filter(Boolean);
  const fc = (a.fehlercodes || []).filter((x) => x.code);
  return `<div class="ka">
    <div class="khead">
      <div class="kfirm"><span class="emblem">${set.logo ? `<img src="${set.logo}" alt="">` : EMBLEM_IMG}</span>
        <div><b>${esc(set.firma.toUpperCase())}</b><div class="z">${esc(set.zusatz)}</div>
          ${kontakt.length ? `<div class="c">${kontakt.map((x) => esc(x).replace(/\n/g, '<br>')).join('<br>')}</div>` : ''}</div></div>
      <div class="kttl"><h1>Kostenaufstellung</h1><span class="knr">Nr. ${esc(a.kaNr)}</span>
        <div class="dt">Datum: ${fmtDate(a.kaDatum || today())}${a.datum ? `<br>Leistungsdatum: ${fmtDate(a.datum)}` : ''}</div></div>
    </div>
    <div class="kboxes">
      <div class="kbox"><div class="lbl">Kunde</div>${k ? `<b>${esc(kName(k))}</b>
        ${k.adresse ? `<div>${esc(k.adresse).replace(/\n/g, '<br>')}</div>` : ''}${k.telefon ? `<div>${esc(k.telefon)}</div>` : ''}` : '–'}</div>
      <div class="kbox"><div class="lbl">Fahrzeug</div>${f ? `<div class="fz">${badgeKa(f)}<div><b>${esc(fzName(f))}</b>${f.kennzeichen ? `<div>${plate(f)}</div>` : ''}</div></div>
        <div style="margin-top:6px">${f.fin ? `FIN: ${esc(f.fin)}<br>` : ''}${a.km ? `km-Stand: ${Number(a.km).toLocaleString('de-AT')} km` : ''}</div>` : '–'}</div>
    </div>
    ${a.beschreibung ? `<div class="klbl">Auftrag</div><div class="kauf">${esc(a.beschreibung)}</div>` : ''}
    <table>
      <thead><tr><th>Pos</th><th>Beschreibung</th><th class="n">Menge</th><th class="n">Einzelpreis</th><th class="n">Betrag</th></tr></thead>
      <tbody>
        ${arbRows ? `<tr class="sec"><td colspan="5">Arbeitsleistung</td></tr>${arbRows}` : ''}
        ${teilRows ? `<tr class="sec"><td colspan="5">Teile & Material</td></tr>${teilRows}` : ''}
        ${!arbRows && !teilRows ? '<tr><td colspan="5">Noch keine Positionen.</td></tr>' : ''}
      </tbody>
    </table>
    <div class="ktot">
      <div><span>Arbeitsleistung</span><span>${eur(s.arbeit)}</span></div>
      <div><span>Teile & Material</span><span>${eur(s.teile)}</span></div>
      ${s.ustSatz ? `<div><span>Netto</span><span>${eur(s.netto)}</span></div><div><span>USt ${fmtNum(s.ustSatz)} %</span><span>${eur(s.ust)}</span></div>` : ''}
      <div class="g"><span>Gesamt</span><span>${eur(s.gesamt)}</span></div>
    </div>
    ${fc.length ? `<h5>Ausgelesene Fehlercodes</h5><div class="kfc">${fc.map((x) => `<div><b>${esc(x.code)}</b> ${esc(x.text)}</div>`).join('')}</div>` : ''}
    ${bilder.length ? `<h5>Fotos</h5><div class="kph">${bilder.map((p) => `<figure><div class="kimg" style="background-image:url('${p.data}')"></div><figcaption>${esc(p.text || '')}</figcaption></figure>`).join('')}</div>` : ''}
    <div class="kfoot"><div>${s.ustSatz ? '' : esc(set.ustHinweis) + '<br>'}${esc(set.fusstext)}</div>
      <div class="r">${esc([set.firma, set.telefon, set.email].filter(Boolean).join(' · '))}</div></div>
  </div>`;
}
function naechsteNr() {
  const y = String(new Date().getFullYear());
  const max = DB.auftraege.map((a) => a.kaNr || '').filter((n) => n.startsWith(y + '-'))
    .reduce((mx, n) => Math.max(mx, parseInt(n.split('-')[1], 10) || 0), 0);
  return `${y}-${String(max + 1).padStart(3, '0')}`;
}
function kostenaufstellung(a) {
  if (!a.kaNr) {
    a = { ...a, kaNr: naechsteNr(), kaDatum: today() };
    S.update('auftraege', a.id, { kaNr: a.kaNr, kaDatum: a.kaDatum });
  }
  const f = byId('fahrzeuge', a.fahrzeugId), k = byId('kunden', a.kundeId);
  const s = summen(a), set = st();
  const bilder = fotos.filter((p) => p.aufKA !== false);
  $('#printArea').innerHTML = kaHtml(a, f, k, s, set, bilder);
  $('#kaView').classList.remove('hidden');
  $('#kaView').scrollTop = 0;
  document.title = `Kostenaufstellung ${a.kaNr}`;
  kaAktuell = { a, f, k, s, html: $('#printArea').innerHTML };
  pdfVorbereiten();
}
$('#kaClose').addEventListener('click', () => { $('#kaView').classList.add('hidden'); applyBrand(); kaAktuell = null; pdfFertig = null; });
$('#kaPrint').addEventListener('click', () => {
  try { window.print(); } catch (e) { alert('Drucken geht hier nicht. Bitte „PDF“ verwenden und die PDF drucken.'); }
});

// ---------- PDF und WhatsApp ----------
let kaAktuell = null, pdfFertig = null, pdfLauf = 0;
const pdfName = (a) => `Kostenaufstellung-${a.kaNr}.pdf`;
const pdfKnopf = (bereit) => {
  $('#kaPdf').disabled = !bereit; $('#kaWa').disabled = !bereit;
  $('#kaPdf .lbl').textContent = bereit ? 'PDF' : 'PDF …';
};

function ladeHtml2pdf() {
  if (window.html2pdf) return Promise.resolve();
  return new Promise((ok, fail) => {
    const sc = document.createElement('script');
    sc.src = 'vendor/html2pdf.bundle.min.js';
    sc.onload = () => ok(); sc.onerror = () => fail(new Error('PDF-Programm konnte nicht geladen werden (Internet?)'));
    document.head.appendChild(sc);
  });
}

// Die PDF wird gleich beim Öffnen erstellt, damit Teilen danach sofort geht.
async function pdfVorbereiten() {
  const lauf = ++pdfLauf;
  pdfFertig = null;
  pdfKnopf(false);
  try {
    await ladeHtml2pdf();
    const tmp = document.createElement('div'); tmp.innerHTML = kaAktuell.html;
    await Promise.all([...tmp.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
    const html = kaAktuell.html.replace('<div class="ka">', '<div class="ka pdf">');
    const worker = html2pdf().set({
      margin: [8, 0, 10, 0],
      filename: pdfName(kaAktuell.a),
      image: { type: 'jpeg', quality: 0.92 },
      html2canvas: { scale: 2, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0, windowWidth: 794 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all'] }
    }).from(html, 'string').toPdf();
    const pdf = await worker.get('pdf');
    const canvas = await worker.get('canvas');
    const pageSize = await worker.get('pageSize');
    // Leere letzte Seite (nur weißer Rand) entfernen
    const n = pdf.internal.getNumberOfPages();
    if (n > 1) {
      const pxPage = Math.floor(canvas.width * pageSize.inner.height / pageSize.inner.width);
      const y0 = pxPage * (n - 1), h = canvas.height - y0;
      let leer = true;
      if (h > 0) {
        const d = canvas.getContext('2d').getImageData(0, y0, canvas.width, h).data;
        for (let i = 0; i < d.length; i += 16) { if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) { leer = false; break; } }
      }
      if (leer) pdf.deletePage(n);
    }
    const blob = pdf.output('blob');
    if (lauf !== pdfLauf || !kaAktuell) return;
    pdfFertig = new File([blob], pdfName(kaAktuell.a), { type: 'application/pdf' });
    pdfKnopf(true);
  } catch (e) {
    pdfKnopf(true);
    alert('PDF konnte nicht erstellt werden: ' + e.message);
  }
}

function pdfSpeichern(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url; link.download = file.name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

$('#kaPdf').addEventListener('click', async () => {
  if (!pdfFertig) { await pdfVorbereiten(); if (!pdfFertig) return; }
  // Am Handy: Teilen-Menü (speichern, drucken, senden). Sonst: herunterladen.
  if (navigator.canShare && navigator.canShare({ files: [pdfFertig] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [pdfFertig], title: pdfFertig.name }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  pdfSpeichern(pdfFertig);
});

// Telefonnummer für WhatsApp: 0664 123 → 43664123
function waNummer(tel) {
  let d = String(tel || '').replace(/[^\d+]/g, '');
  if (!d) return '';
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = '43' + d.slice(1);
  return d.replace(/\D/g, '');
}
function waText(x) {
  const vor = x.k && x.k.vorname ? x.k.vorname.trim() : '';
  const fz = x.f ? `${fzName(x.f)}${x.f.kennzeichen ? ' (' + x.f.kennzeichen + ')' : ''}` : '';
  return `Hallo${vor ? ' ' + vor : ''}, anbei die Kostenaufstellung Nr. ${x.a.kaNr}${fz ? ' für Ihren ' + fz : ''}.`;
}

$('#kaWa').addEventListener('click', () => {
  const x = kaAktuell; if (!x) return;
  const nr = waNummer(x.k && x.k.telefon);
  const wen = x.k ? (x.k.vorname || kName(x.k)) : 'Kunde';
  openSheet(`<h2>Per WhatsApp senden</h2>
    <label class="f">Nachricht<textarea id="waT" rows="3">${esc(waText(x))}</textarea></label>
    ${x.k && !x.k.vorname ? '<div class="hint">Beim Kunden ist noch kein Vorname eingetragen – dann steht hier nur „Hallo“.</div>' : ''}
    <button class="btn wa" id="waPdf">${ic('send', 's')}Mit PDF senden</button>
    <div class="mut" style="margin-top:-4px">WhatsApp öffnet sich mit der PDF – dort nur noch den Kunden antippen.</div>
    ${nr ? `<button class="btn s" id="waDirekt">${ic('message-circle', 's')}Nur Nachricht direkt an ${esc(wen)}</button>`
      : '<div class="mut">Tipp: Beim Kunden eine Telefonnummer eintragen, dann geht die Nachricht auch direkt an ihn.</div>'}
    <button class="btn s" id="waAbb">Abbrechen</button>`, (c) => {
    $('#waAbb', c).addEventListener('click', closeSheet);
    $('#waPdf', c).addEventListener('click', async () => {
      const text = $('#waT', c).value;
      if (!pdfFertig) { alert('Die PDF wird noch erstellt, bitte kurz warten.'); return; }
      if (navigator.canShare && navigator.canShare({ files: [pdfFertig] })) {
        try { await navigator.share({ files: [pdfFertig], text }); closeSheet(); return; }
        catch (e) { if (e.name === 'AbortError') return; }
      }
      // Kein Teilen möglich (z. B. am PC): PDF speichern und WhatsApp mit Text öffnen
      pdfSpeichern(pdfFertig);
      window.open(`https://wa.me/${nr}?text=${encodeURIComponent(text)}`, '_blank');
      closeSheet();
    });
    if ($('#waDirekt', c)) $('#waDirekt', c).addEventListener('click', () => {
      window.open(`https://wa.me/${nr}?text=${encodeURIComponent($('#waT', c).value)}`, '_blank');
      closeSheet();
    });
  });
});

// ==========================================================
// FAHRZEUGE
// ==========================================================
let fzSuche = '';
function viewFahrzeuge() {
  $('#main').innerHTML = `
    ${pageHead('Fahrzeuge', `${DB.fahrzeuge.length} Fahrzeuge`, `<button class="btn-add" id="fNeu">${ic('plus', 's')}Neu</button>`)}
    ${searchBox('fSuche', 'Kennzeichen, Marke, Kunde …', fzSuche)}
    <div id="fList" class="list"></div>`;
  $('#fSuche').addEventListener('input', (e) => { fzSuche = e.target.value; listFz(); });
  $('#fNeu').addEventListener('click', () => fahrzeugSheet());
  listFz();
}
function listFz() {
  const q = norm(fzSuche);
  const list = DB.fahrzeuge.filter((f) => { const k = byId('kunden', f.kundeId); return !q || norm([f.kennzeichen, f.marke, f.modell, f.fin, kName(k)].join(' ')).includes(q); })
    .sort((a, b) => fzName(a).localeCompare(fzName(b), 'de'));
  $('#fList').innerHTML = list.map((f) => {
    const k = byId('kunden', f.kundeId);
    const auf = DB.auftraege.filter((a) => a.fahrzeugId === f.id).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    return `<a class="item" href="#/fahrzeug/${f.id}">${badge(f)}
      <div><div class="t">${esc(fzName(f))}</div><div class="s2">${plate(f)}${k ? `<span>${esc(kName(k))}</span>` : ''}</div></div>
      <div class="r"><span class="mut">${auf.length} Auftr.</span><span class="mut">${auf[0] ? fmtDate(auf[0].datum) : ''}</span></div></a>`;
  }).join('') || emptyBox('car', 'Keine Fahrzeuge.');
}
function fahrzeugSheet(f) {
  f = f || {};
  openSheet(`<h2>${f.id ? 'Fahrzeug bearbeiten' : 'Neues Fahrzeug'}</h2>
    <select id="eK"><option value="">Kunde wählen …</option>${kundenSortiert().map((k) => `<option value="${k.id}" ${f.kundeId === k.id ? 'selected' : ''}>${esc(kName(k))}</option>`).join('')}<option value="__neu">+ Neuer Kunde …</option></select>
    <div id="eKN" class="hidden">${kundeFelder(null, 'eKn')}</div>
    <div class="grid2"><input id="eMa" placeholder="Marke" value="${esc(f.marke || '')}"><input id="eMo" placeholder="Modell" value="${esc(f.modell || '')}"></div>
    <div class="grid2"><input id="eKz" placeholder="Kennzeichen" value="${esc(f.kennzeichen || '')}" style="text-transform:uppercase"><input id="eKm" type="number" inputmode="numeric" placeholder="km-Stand" value="${f.km ?? ''}"></div>
    <input id="eFin" placeholder="FIN (Fahrgestellnummer)" value="${esc(f.fin || '')}" style="text-transform:uppercase">
    <div class="grid2"><input id="eBj" placeholder="Baujahr / EZ" value="${esc(f.baujahr || '')}"><input id="eMot" placeholder="Motorcode" value="${esc(f.motor || '')}"></div>
    <textarea id="eNo" rows="2" placeholder="Notiz (z. B. Ölsorte, Reifengröße)">${esc(f.notiz || '')}</textarea>
    <div class="btnbar"><button class="btn s" id="eAbb">Abbrechen</button><button class="btn p" id="eOk">Speichern</button></div>`, (c) => {
    $('#eK', c).addEventListener('change', (e) => $('#eKN', c).classList.toggle('hidden', e.target.value !== '__neu'));
    $('#eAbb', c).addEventListener('click', closeSheet);
    $('#eOk', c).addEventListener('click', () => {
      let kundeId = $('#eK', c).value;
      if (kundeId === '__neu') {
        const kd = leseKunde(c, 'eKn'); if (!kd.name) { alert('Bitte Vor- und Nachnamen eingeben.'); return; }
        kundeId = S.add('kunden', { ...kd, telefon: '', email: '', adresse: '', notiz: '', erstellt: Date.now() });
      }
      const data = { kundeId: kundeId || null, marke: $('#eMa', c).value.trim(), modell: $('#eMo', c).value.trim(), kennzeichen: $('#eKz', c).value.trim().toUpperCase(),
        km: num($('#eKm', c).value) || null, fin: $('#eFin', c).value.trim().toUpperCase(), baujahr: $('#eBj', c).value.trim(), motor: $('#eMot', c).value.trim().toUpperCase(), notiz: $('#eNo', c).value.trim() };
      if (f.id) S.update('fahrzeuge', f.id, data); else { const id = S.add('fahrzeuge', { ...data, erstellt: Date.now() }); location.hash = '#/fahrzeug/' + id; }
      closeSheet();
    });
  });
}
function viewFahrzeug(id) {
  const f = byId('fahrzeuge', id), m = $('#main');
  if (!f) { m.innerHTML = back('#/fahrzeuge', 'Fahrzeuge') + emptyBox('triangle-alert', 'Fahrzeug nicht gefunden.'); return; }
  const k = byId('kunden', f.kundeId);
  const auf = DB.auftraege.filter((a) => a.fahrzeugId === id).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
  const total = auf.reduce((s, a) => s + summen(a).gesamt, 0);
  m.innerHTML = `${back('#/fahrzeuge', 'Fahrzeuge')}
    <div class="card">
      <div class="hero">${badge(f, 'lg')}<div><h3>${esc(fzName(f))}</h3>
        <div class="meta">${plate(f)}${k ? `<a href="#/kunde/${k.id}">${esc(kName(k))}</a>` : '<span>Kein Kunde</span>'}</div></div></div>
      <div class="facts">
        <div><small>km-Stand</small>${f.km ? Number(f.km).toLocaleString('de-AT') + ' km' : '–'}</div>
        <div><small>Baujahr / EZ</small>${esc(f.baujahr || '–')}</div>
        <div><small>FIN</small>${esc(f.fin || '–')}</div>
        <div><small>Motorcode</small>${esc(f.motor || '–')}</div>
      </div>
      ${f.notiz ? `<p class="mut" style="white-space:pre-line;margin:12px 0 0">${esc(f.notiz)}</p>` : ''}
      <div class="btnbar" style="margin-top:14px"><button class="btn s" id="fEdit">${ic('pencil', 's')}Bearbeiten</button><button class="btn p" id="fAuf">${ic('plus', 's')}Auftrag</button></div>
    </div>
    <div class="card">${cardHead('history', 'Historie', `<span class="mut">${auf.length} · ${eur(total)}</span>`)}
      <div class="list">${auf.map((a) => `<a class="item hist" href="#/auftrag/${a.id}" style="grid-template-columns:minmax(0,1fr) auto">
        <div><div class="t" style="font-size:15px">${fmtDate(a.datum)}${a.km ? ' · ' + Number(a.km).toLocaleString('de-AT') + ' km' : ''}</div>
          <div class="s2">${esc(a.beschreibung || '')}</div>
          <div class="d2">${esc([...(a.arbeit || []).map((x) => x.text), ...(a.teile || []).map((x) => x.name)].filter(Boolean).join(', '))}</div></div>
        <div class="r">${statusChip(a.status)}<div class="amt">${eur(summen(a).gesamt)}</div></div></a>`).join('') || '<div class="mut">Noch keine Aufträge.</div>'}</div>
    </div>
    <button class="btn d full" id="fDel">${ic('trash-2', 's')}Fahrzeug löschen</button>`;
  $('#fEdit').addEventListener('click', () => fahrzeugSheet(f));
  $('#fAuf').addEventListener('click', () => neuerAuftrag(f.id));
  $('#fDel').addEventListener('click', () => {
    if (auf.length && !confirm(`Dieses Fahrzeug hat ${auf.length} Aufträge. Die Aufträge bleiben erhalten, verlieren aber die Zuordnung. Trotzdem löschen?`)) return;
    if (!auf.length && !confirm('Fahrzeug löschen?')) return;
    S.remove('fahrzeuge', f.id); location.hash = '#/fahrzeuge';
  });
}

// ==========================================================
// KUNDEN
// ==========================================================
let kSuche = '';
function viewKunden() {
  $('#main').innerHTML = `
    ${pageHead('Kunden', `${DB.kunden.length} Kunden`, `<button class="btn-add" id="kNeu">${ic('plus', 's')}Neu</button>`)}
    ${searchBox('kSuche', 'Kunde suchen …', kSuche)}
    <div id="kList" class="list"></div>`;
  $('#kSuche').addEventListener('input', (e) => { kSuche = e.target.value; listK(); });
  $('#kNeu').addEventListener('click', () => kundeSheet());
  listK();
}
function listK() {
  const q = norm(kSuche);
  $('#kList').innerHTML = kundenSortiert().filter((k) => !q || norm([kName(k), k.telefon, k.email].join(' ')).includes(q)).map((k) => {
    const fz = DB.fahrzeuge.filter((f) => f.kundeId === k.id);
    const offen = DB.auftraege.filter((a) => a.kundeId === k.id && a.status === 'fertig').reduce((s, a) => s + summen(a).gesamt, 0);
    return `<a class="item" href="#/kunde/${k.id}">${avatar(k)}
      <div><div class="t">${esc(kName(k))}</div><div class="s2">${fz.map((f) => plate(f) || `<span>${esc(fzName(f))}</span>`).join('')}${!fz.length && k.telefon ? `<span>${esc(k.telefon)}</span>` : ''}</div></div>
      <div class="r">${offen ? `<span class="low">${eur(offen)} offen</span>` : ''}${!k.vorname ? '<span class="mut" style="font-size:12px">Vorname fehlt</span>' : ''}</div></a>`;
  }).join('') || emptyBox('users', 'Keine Kunden.');
}
function kundeSheet(k) {
  k = k || {};
  openSheet(`<h2>${k.id ? 'Kunde bearbeiten' : 'Neuer Kunde'}</h2>
    ${kundeFelder(k, 'k')}
    <div class="grid2"><input id="kT" type="tel" placeholder="Telefon" value="${esc(k.telefon || '')}"><input id="kE" type="email" placeholder="E-Mail" value="${esc(k.email || '')}"></div>
    <textarea id="kA" rows="2" placeholder="Adresse">${esc(k.adresse || '')}</textarea>
    <textarea id="kNo" rows="2" placeholder="Notiz">${esc(k.notiz || '')}</textarea>
    <div class="btnbar"><button class="btn s" id="kAbb">Abbrechen</button><button class="btn p" id="kOk">Speichern</button></div>`, (c) => {
    $('#kAbb', c).addEventListener('click', closeSheet);
    $('#kOk', c).addEventListener('click', () => {
      const data = { ...leseKunde(c, 'k'), telefon: $('#kT', c).value.trim(), email: $('#kE', c).value.trim(), adresse: $('#kA', c).value.trim(), notiz: $('#kNo', c).value.trim() };
      if (!data.name) { alert('Bitte einen Namen eingeben.'); return; }
      if (k.id) S.update('kunden', k.id, data); else { const id = S.add('kunden', { ...data, erstellt: Date.now() }); location.hash = '#/kunde/' + id; }
      closeSheet();
    });
  });
}
function viewKunde(id) {
  const k = byId('kunden', id), m = $('#main');
  if (!k) { m.innerHTML = back('#/kunden', 'Kunden') + emptyBox('triangle-alert', 'Kunde nicht gefunden.'); return; }
  const fz = DB.fahrzeuge.filter((f) => f.kundeId === id);
  const auf = DB.auftraege.filter((a) => a.kundeId === id).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
  m.innerHTML = `${back('#/kunden', 'Kunden')}
    <div class="card">
      <div class="hero">${avatar(k).replace('class="brand av"', 'class="brand av lg"')}<div><h3>${esc(kName(k))}</h3>
        <div class="meta">${esc(k.email || '')}</div></div></div>
      ${!k.vorname ? '<div class="hint" style="margin-top:12px">Vorname fehlt – bitte unter „Bearbeiten“ eintragen, er wird für die WhatsApp-Anrede verwendet.</div>' : ''}
      ${k.adresse ? `<div class="facts" style="grid-template-columns:1fr"><div><small>Adresse</small>${esc(k.adresse).replace(/\n/g, '<br>')}</div></div>` : ''}
      ${k.notiz ? `<p class="mut" style="margin:12px 0 0">${esc(k.notiz)}</p>` : ''}
      <div class="btnbar" style="margin-top:14px">${k.telefon ? `<a class="btn s" href="tel:${esc(k.telefon)}">${ic('phone', 's')}${esc(k.telefon)}</a>` : ''}<button class="btn s" id="kEdit">${ic('pencil', 's')}Bearbeiten</button></div>
    </div>
    <div class="card">${cardHead('car', 'Fahrzeuge')}<div class="list">${fz.map((f) => `<a class="item" href="#/fahrzeug/${f.id}" style="grid-template-columns:auto minmax(0,1fr)">${badge(f)}<div><div class="t">${esc(fzName(f))}</div><div class="s2">${plate(f)}</div></div></a>`).join('') || '<div class="mut">Keine Fahrzeuge.</div>'}</div></div>
    <div class="card">${cardHead('wrench', 'Aufträge')}<div class="list">${auf.map((a) => auftragItem(a, false)).join('') || '<div class="mut">Keine Aufträge.</div>'}</div></div>
    <button class="btn d full" id="kDel">${ic('trash-2', 's')}Kunde löschen</button>`;
  $('#kEdit').addEventListener('click', () => kundeSheet(k));
  $('#kDel').addEventListener('click', () => {
    if (!confirm(fz.length || auf.length ? 'Kunde löschen? Fahrzeuge und Aufträge bleiben erhalten, verlieren aber die Zuordnung.' : 'Kunde löschen?')) return;
    S.remove('kunden', id); location.hash = '#/kunden';
  });
}

// ==========================================================
// LAGER
// ==========================================================
let lSuche = '', lFilter = 'alle';
function viewLager() {
  const nach = DB.artikel.filter((x) => num(x.mindest) > 0 && num(x.bestand) <= num(x.mindest));
  $('#main').innerHTML = `
    ${pageHead('Lager', `${DB.artikel.length} Teile & Materialien`, `<button class="btn-add" id="lNeu">${ic('plus', 's')}Neu</button>`)}
    ${searchBox('lSuche', 'Teil oder Material suchen …', lSuche)}
    <div class="seg"><button data-f="alle" class="${lFilter === 'alle' ? 'on' : ''}">Alle<span class="n">${DB.artikel.length}</span></button>
      <button data-f="nach" class="${lFilter === 'nach' ? 'on' : ''}">Nachbestellen<span class="n">${nach.length}</span></button></div>
    <div id="lList" class="list"></div>
    <details class="card" style="margin-top:14px"><summary>${ic('upload', 's')}Teile aus Liste importieren (CSV)</summary>
      <p class="mut">Eine Zeile pro Teil: <b>Name;Preis;Menge;Lieferant;Artikelnummer;Einkaufspreis</b>. Vorhandene Teile werden ergänzt: Die Menge kommt zum Bestand dazu, der Preis wird aktualisiert.</p>
      <input type="file" id="lFile" accept=".csv,text/csv,text/plain">
      <textarea id="lCsv" rows="4" placeholder="Seilfett 400 ml;12,90;2;Würth;0893 107" style="margin-top:10px"></textarea>
      <div class="row" style="margin-top:10px"><button class="btn p fix" id="lImp">Importieren</button><span class="mut" id="lMsg"></span></div>
    </details>`;
  $('#lSuche').addEventListener('input', (e) => { lSuche = e.target.value; listL(); });
  $$('.seg button').forEach((b) => b.addEventListener('click', () => { lFilter = b.dataset.f; viewLager(); }));
  $('#lNeu').addEventListener('click', () => artikelSheet());
  $('#lFile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) $('#lCsv').value = await f.text(); });
  $('#lImp').addEventListener('click', () => { $('#lMsg').textContent = importCsv($('#lCsv').value); $('#lCsv').value = ''; });
  listL();
}
function listL() {
  const q = norm(lSuche);
  const list = DB.artikel.filter((x) => (!q || norm([x.name, x.artNr, x.lieferant].join(' ')).includes(q))
    && (lFilter !== 'nach' || (num(x.mindest) > 0 && num(x.bestand) <= num(x.mindest))))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  $('#lList').innerHTML = list.map((x) => {
    const low = num(x.mindest) > 0 && num(x.bestand) <= num(x.mindest);
    return `<button class="item" data-art="${x.id}"><span class="brand" style="background:var(--s3);color:${low ? 'var(--red)' : 'var(--mut)'}">${ic(low ? 'triangle-alert' : 'box')}</span>
      <div><div class="t">${esc(x.name)}</div><div class="s2">${esc([x.lieferant, x.artNr].filter(Boolean).join(' · ') || 'Preis für Kunden')}</div></div>
      <div class="r"><div class="amt">${eur(x.preis)}</div><span class="${low ? 'low' : 'mut'}" style="font-size:13px">${fmtNum(x.bestand || 0)} ${esc(x.einheit || 'Stk')}</span></div></button>`;
  }).join('') || emptyBox('package', lFilter === 'nach' ? 'Nichts nachzubestellen.' : 'Noch keine Teile. Preise, die du in Aufträgen einträgst, landen automatisch hier.');
  $$('[data-art]', $('#lList')).forEach((b) => b.addEventListener('click', () => artikelSheet(byId('artikel', b.dataset.art))));
}
function artikelSheet(x) {
  x = x || {};
  const q = encodeURIComponent(x.name || '');
  const verw = x.id ? DB.auftraege.filter((a) => (a.teile || []).some((t) => norm(t.name) === norm(x.name))).length : 0;
  openSheet(`<h2>${x.id ? 'Teil / Material' : 'Neues Teil / Material'}</h2>
    <input id="aN" placeholder="Name (z. B. Seilfett 400 ml)" value="${esc(x.name || '')}">
    <div class="grid2"><label class="f">Preis für Kunden €<input id="aP" inputmode="decimal" value="${x.preis ? fmtNum(x.preis) : ''}"></label>
      <label class="f">Einkauf €<input id="aEk" inputmode="decimal" value="${x.ek ? fmtNum(x.ek) : ''}"></label></div>
    <div class="grid2"><label class="f">Bestand<input id="aB" inputmode="decimal" value="${x.bestand != null ? fmtNum(x.bestand) : ''}"></label>
      <label class="f">Mindestbestand<input id="aM" inputmode="decimal" value="${x.mindest ? fmtNum(x.mindest) : ''}"></label></div>
    <div class="grid2"><label class="f">Einheit<input id="aE" value="${esc(x.einheit || 'Stk')}"></label><label class="f">Lieferant<input id="aL" value="${esc(x.lieferant || '')}"></label></div>
    <input id="aNr" placeholder="Artikelnummer" value="${esc(x.artNr || '')}">
    ${x.id ? `<div class="mut">In ${verw} Aufträgen verwendet.${(x.historie || []).length > 1 ? ' Preisverlauf: ' + x.historie.map((h) => fmtDate(h.d) + ' ' + eur(h.p)).join(' → ') : ''}</div>
      <div class="row"><a class="pill fix" target="_blank" rel="noopener" href="https://www.ebay.at/sch/i.html?_nkw=${q}">${ic('shopping-cart', 's')}Auf eBay suchen</a><a class="pill fix" target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}">${ic('search', 's')}Google</a></div>` : ''}
    <div class="btnbar">${x.id ? `<button class="btn d" id="aDel">${ic('trash-2', 's')}Löschen</button>` : '<button class="btn s" id="aAbb">Abbrechen</button>'}<button class="btn p" id="aOk">Speichern</button></div>`, (c) => {
    const ek = $('#aEk', c);
    ek.addEventListener('change', () => { if (!$('#aP', c).value && num(ek.value)) $('#aP', c).value = fmtNum(num(ek.value) * (1 + num(st().aufschlag) / 100)); });
    if ($('#aAbb', c)) $('#aAbb', c).addEventListener('click', closeSheet);
    if ($('#aDel', c)) $('#aDel', c).addEventListener('click', () => { if (confirm('Teil aus dem Lager löschen?')) { S.remove('artikel', x.id); closeSheet(); } });
    $('#aOk', c).addEventListener('click', () => {
      const name = $('#aN', c).value.trim(); if (!name) { alert('Bitte einen Namen eingeben.'); return; }
      const dup = artikelByName(name); if (dup && dup.id !== x.id) { alert('Ein Teil mit diesem Namen gibt es schon.'); return; }
      const preis = r2(num($('#aP', c).value));
      const data = { name, preis, ek: num(ek.value) || null, bestand: num($('#aB', c).value), mindest: num($('#aM', c).value),
        einheit: $('#aE', c).value.trim() || 'Stk', lieferant: $('#aL', c).value.trim(), artNr: $('#aNr', c).value.trim() };
      if (x.id) {
        if (preis !== num(x.preis)) data.historie = [...(x.historie || []), { d: today(), p: preis }].slice(-20);
        S.update('artikel', x.id, data);
      } else S.add('artikel', { ...data, historie: [{ d: today(), p: preis }], erstellt: Date.now() });
      closeSheet();
    });
  });
}
function importCsv(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let neu = 0, akt = 0;
  for (const line of lines) {
    const p = line.split(';').map((s) => s.replace(/^"|"$/g, '').trim());
    if (!p[0] || /^name$/i.test(p[0])) continue;
    const ekv = num(p[5]);
    let preis = num(p[1]);
    if (!preis && ekv) preis = r2(ekv * (1 + num(st().aufschlag) / 100));
    const menge = num(p[2]);
    const art = artikelByName(p[0]);
    if (art) {
      const patch = { bestand: r2(num(art.bestand) + menge) };
      if (preis && preis !== num(art.preis)) { patch.preis = preis; patch.historie = [...(art.historie || []), { d: today(), p: preis }].slice(-20); }
      if (p[3]) patch.lieferant = p[3];
      if (p[4]) patch.artNr = p[4];
      if (ekv) patch.ek = ekv;
      S.update('artikel', art.id, patch); akt++;
    } else {
      S.add('artikel', { name: p[0], preis, ek: ekv || null, bestand: menge, mindest: 0, einheit: 'Stk', lieferant: p[3] || '', artNr: p[4] || '', historie: preis ? [{ d: today(), p: preis }] : [], erstellt: Date.now() });
      neu++;
    }
  }
  return `${neu} neu, ${akt} aktualisiert.`;
}

// ==========================================================
// EINSTELLUNGEN
// ==========================================================
function viewEinstellungen() {
  const s = st();
  const f = (k, label, type = 'text', extra = '') => `<label class="f">${label}<input data-s="${k}" type="${type}" value="${esc(s[k] ?? '')}" ${extra}></label>`;
  $('#main').innerHTML = `
    ${pageHead('Einstellungen', '')}
    ${S.mode === 'demo' ? `<div class="hint" style="margin-bottom:14px"><b>Demo-Modus:</b> Die Daten liegen nur auf diesem Gerät.</div>` : ''}
    <div class="card">${cardHead('wrench', 'Werkstatt')}<div class="stack">
      ${f('firma', 'Name')}${f('zusatz', 'Zusatz (unter dem Namen)')}
      <label class="f">Adresse<textarea data-s="adresse" rows="2">${esc(s.adresse)}</textarea></label>
      <div class="grid2">${f('telefon', 'Telefon', 'tel')}${f('email', 'E-Mail', 'email')}</div>
    </div></div>
    <div class="card">${cardHead('image', 'Logo')}
      <div class="row"><span class="emblem fix" style="width:64px;height:64px">${s.logo ? `<img src="${s.logo}" alt="">` : EMBLEM}</span>
        <div class="stack"><label class="btn s" style="cursor:pointer">${ic('upload', 's')}Eigenes Logo wählen<input type="file" accept="image/*" id="logoIn" hidden></label>
        ${s.logo ? '<button class="btn s" id="logoDel">Standard-Zeichen verwenden</button>' : ''}</div></div>
      <p class="mut" style="margin-bottom:0">Das Logo erscheint oben in der App und auf der Kostenaufstellung.</p></div>
    <div class="card">${cardHead('receipt', 'Kosten')}<div class="stack">
      <div class="grid2">${f('stundensatz', 'Stundensatz €', 'text', 'inputmode="decimal"')}${f('aufschlag', 'Aufschlag auf Einkauf %', 'text', 'inputmode="decimal"')}</div>
      ${f('ust', 'Umsatzsteuer % (0 = keine)', 'text', 'inputmode="decimal"')}
      ${f('ustHinweis', 'Hinweis, wenn keine Umsatzsteuer')}
      ${f('fusstext', 'Text unten auf der Kostenaufstellung')}
      ${f('mitarbeiter', 'Mitarbeiter (mit Komma getrennt)')}
    </div></div>
    <div class="card">${cardHead('hard-drive', 'Daten sichern')}
      <p class="mut" style="margin-top:0">Speichert Kunden, Fahrzeuge, Aufträge und Lager als Datei auf dein Gerät (ohne Fotos).</p>
      <button class="btn s" id="expBtn">${ic('download', 's')}Sicherung herunterladen</button></div>
    ${S.mode !== 'demo' ? `<button class="btn s full" id="outBtn">${ic('log-out', 's')}Abmelden</button>` : ''}
    <p class="mut" style="text-align:center;margin-top:18px">Naschenweng Werkstatt · Version 2.0<br><span style="font-size:12px">Symbole: Lucide Icons (ISC-Lizenz)</span></p>`;
  $$('[data-s]').forEach((el) => el.addEventListener('change', () => {
    const k = el.dataset.s; const numeric = ['stundensatz', 'aufschlag', 'ust'].includes(k);
    S.update('settings', 'main', { [k]: numeric ? num(el.value) : el.value.trim() });
  }));
  $('#logoIn').addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { S.update('settings', 'main', { logo: await bildKlein(file, 400, 300000, 'image/png') }); render(); }
    catch (err) { alert(err.message); }
  });
  if ($('#logoDel')) $('#logoDel').addEventListener('click', () => { S.update('settings', 'main', { logo: '' }); render(); });
  $('#expBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ exportiert: new Date().toISOString(), einstellungen: { ...settingsDoc, logo: undefined }, ...DB }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `naschenweng-sicherung-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
  });
  if ($('#outBtn')) $('#outBtn').addEventListener('click', () => S.logout());
}
})();
