'use strict';
/* Banco de Pantalla — versión 100% en el dispositivo (sin servidor).
   Toda la lógica corre aquí; los datos se guardan en localStorage de este iPad.
   Instalable y offline (PWA). Cada dispositivo es independiente; los datos se
   mueven con ⚙️ → Exportar / Importar. */

/* ===================== Niveles y medallas ===================== */
const LEVELS = [
  { min: 0, title: 'Polluelo', emoji: '🐣' }, { min: 60, title: 'Explorador', emoji: '🧭' },
  { min: 180, title: 'Aventurero', emoji: '🚀' }, { min: 360, title: 'Héroe', emoji: '🦸' },
  { min: 600, title: 'Campeón', emoji: '🏆' }, { min: 1000, title: 'Maestro', emoji: '🐉' }, { min: 1600, title: 'Leyenda', emoji: '👑' },
];
function levelInfo(xp) {
  xp = xp || 0; let i = 0;
  for (let j = 0; j < LEVELS.length; j++) if (xp >= LEVELS[j].min) i = j;
  const cur = LEVELS[i], next = LEVELS[i + 1];
  return { level: i + 1, title: cur.title, emoji: cur.emoji, xp, into: xp - cur.min, span: next ? next.min - cur.min : null, max: !next };
}
const BADGES = [
  { id: 'first_earn', emoji: '⭐', name: '¡Primer crédito!', test: k => (k.xp || 0) > 0 },
  { id: 'streak_3', emoji: '🔥', name: 'Racha de 3 días', test: k => (k.streak || 0) >= 3 },
  { id: 'streak_7', emoji: '🔥', name: 'Racha de 7 días', test: k => (k.streak || 0) >= 7 },
  { id: 'xp_100', emoji: '💯', name: '100 créditos ganados', test: k => (k.xp || 0) >= 100 },
  { id: 'xp_500', emoji: '🌟', name: '500 créditos ganados', test: k => (k.xp || 0) >= 500 },
  { id: 'xp_1000', emoji: '🏅', name: '1000 créditos ganados', test: k => (k.xp || 0) >= 1000 },
  { id: 'saver', emoji: '🐷', name: 'Ahorrador (100 guardados)', test: k => (k.balance || 0) >= 100 },
];
function checkBadges(kid) { const fresh = []; for (const b of BADGES) if (!kid.badges.includes(b.id) && b.test(kid)) { kid.badges.push(b.id); fresh.push({ id: b.id, emoji: b.emoji, name: b.name }); } return fresh; }

/* ===================== Estado ===================== */
const KEY = 'bcp_state_v3';
const PALETTE = ['#4D96FF', '#FF6B6B', '#3FB07A', '#7C5CFC', '#FF924C', '#E84393', '#1AAE9F', '#F4A100'];
function defaultState() {
  return {
    v: 3,
    kids: [
      { id: 'k1', name: 'Peque 1', emoji: '🦁', color: '#4D96FF', balance: 0, xp: 0, streak: 0, lastEarnDay: '', badges: [] },
      { id: 'k2', name: 'Peque 2', emoji: '🦊', color: '#FF6B6B', balance: 0, xp: 0, streak: 0, lastEarnDay: '', badges: [] },
    ],
    activities: [
      { id: 'a_piano', emoji: '🎹', name: 'Piano', credits: 1, unitLabel: 'min', cat: 'main' },
      { id: 'a_leer', emoji: '📖', name: 'Leer', credits: 1, unitLabel: 'min', cat: 'main' },
      { id: 'a_deporte', emoji: '⚽', name: 'Deporte', credits: 0.5, unitLabel: 'min', cat: 'main' },
      { id: 't_cama', emoji: '🛏️', name: 'Hacer la cama', credits: 5, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_juguetes', emoji: '🧸', name: 'Recoger los juguetes', credits: 5, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_poner', emoji: '🍽️', name: 'Poner la mesa', credits: 5, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_recoger', emoji: '🧹', name: 'Recoger la mesa', credits: 5, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_plato', emoji: '🍴', name: 'Llevar el plato', credits: 3, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_ropa', emoji: '🧺', name: 'Ropa sucia al cesto', credits: 3, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_plantas', emoji: '🪴', name: 'Regar las plantas', credits: 5, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_lavav', emoji: '🫧', name: 'Lavavajillas', credits: 10, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_basura', emoji: '🗑️', name: 'Sacar la basura', credits: 10, unitLabel: 'vez', cat: 'tarea' },
      { id: 't_hab', emoji: '📚', name: 'Ordenar la habitación', credits: 15, unitLabel: 'vez', cat: 'tarea' },
    ],
    rewards: [
      { id: 'r_tv', emoji: '📺', name: 'Tele', costPerMin: 1, isScreen: true },
      { id: 'r_game', emoji: '🎮', name: 'Videojuego', costPerMin: 1, isScreen: true },
    ],
    log: [],
    settings: {
      pin: '', pinForRedeem: true, weeklyCapMin: 0, enforceCap: false, currency: 'créditos',
      penalties: [
        { id: 'p_leve', emoji: '⚠️', label: 'Leve', amount: 10 },
        { id: 'p_media', emoji: '😠', label: 'Media', amount: 30 },
        { id: 'p_grave', emoji: '⛔', label: 'Grave', amount: 60 },
      ],
    },
  };
}
function ensureKid(k) { k.xp = k.xp || 0; k.streak = k.streak || 0; k.lastEarnDay = k.lastEarnDay || ''; k.badges = k.badges || []; k.balance = k.balance || 0; return k; }
function load() {
  try {
    const r = localStorage.getItem(KEY);
    if (r) { const s = JSON.parse(r), d = defaultState();
      s.settings = Object.assign({}, d.settings, s.settings || {});
      if (!Array.isArray(s.settings.penalties) || !s.settings.penalties.length) s.settings.penalties = d.settings.penalties;
      s.kids = (s.kids || []).map(ensureKid); s.activities = s.activities || d.activities; s.rewards = s.rewards || d.rewards; s.log = s.log || []; return s; }
  } catch (e) { console.warn('load', e); }
  return defaultState();
}
let STATE = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(STATE)); } catch (e) { toast('No se pudo guardar 😕'); } }

/* ===================== Utilidades ===================== */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => (Math.round(n * 10) / 10).toString().replace('.0', '');
const kidById = id => STATE.kids.find(k => k.id === id);
const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const hasPin = () => !!STATE.settings.pin;
function dayKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function startOfWeek(d = new Date()) { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - day); return x.getTime(); }
function weekRangeLabel() { const a = new Date(startOfWeek()); const b = new Date(a); b.setDate(b.getDate() + 6); const f = d => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); return 'Semana del ' + f(a) + ' al ' + f(b); }
function screenThisWeek(kidId) { const w = startOfWeek(); return STATE.log.filter(e => e.kidId === kidId && e.kind === 'spend' && e.isScreen && e.ts >= w).reduce((s, e) => s + (e.minutes || 0), 0); }
function updateStreak(kid) { const today = dayKey(); if (kid.lastEarnDay === today) return; const y = dayKey(new Date(Date.now() - 86400000)); kid.streak = (kid.lastEarnDay === y) ? (kid.streak || 0) + 1 : 1; kid.lastEarnDay = today; }
function streakNow(kid) { const today = dayKey(), y = dayKey(new Date(Date.now() - 86400000)); return (kid.lastEarnDay === today || kid.lastEarnDay === y) ? (kid.streak || 0) : 0; }
function pinOk(pin) { return !STATE.settings.pin || pin === STATE.settings.pin; }
function partsFrom(a) { return (a.kidIds && a.kidIds.length ? a.kidIds : (a.kidId ? [a.kidId] : [])).map(kidById).filter(Boolean); }

/* ===================== Acciones (locales) ===================== */
function applyAction(a) {
  switch (a.type) {
    case 'earn': {
      const act = STATE.activities.find(x => x.id === a.activityId); const parts = partsFrom(a);
      if (!act || !parts.length) return { error: 'participantes' };
      const units = Math.max(1, parseInt(a.units, 10) || 1), credits = units * act.credits;
      const names = parts.map(p => p.name).join(' + '); const levelUps = [], newBadges = [];
      parts.forEach(p => { const before = levelInfo(p.xp).level; p.balance += credits; p.xp += credits; updateStreak(p);
        STATE.log.unshift({ id: uid('l'), ts: Date.now(), kidId: p.id, kind: 'earn', label: act.emoji + ' ' + act.name + (parts.length > 1 ? ' (los 2)' : ''), units, credits, isScreen: false });
        const after = levelInfo(p.xp); if (after.level > before) levelUps.push({ kidId: p.id, name: p.name, level: after.level, title: after.title, emoji: after.emoji });
        checkBadges(p).forEach(b => newBadges.push(Object.assign({ kidName: p.name }, b))); });
      return { credits, names, levelUps, newBadges };
    }
    case 'spend': {
      const rwd = STATE.rewards.find(x => x.id === a.rewardId); const parts = partsFrom(a);
      if (!rwd || !parts.length) return { error: 'participantes' };
      if (STATE.settings.pinForRedeem && !pinOk(a.pin)) return { error: 'pin' };
      const minutes = Math.max(1, parseInt(a.minutes, 10) || 0), cost = Math.ceil(minutes * rwd.costPerMin);
      const broke = parts.filter(p => p.balance < cost); if (broke.length) return { error: 'saldo', who: broke.map(p => p.name) };
      if (STATE.settings.enforceCap && STATE.settings.weeklyCapMin > 0 && rwd.isScreen) { const over = parts.filter(p => screenThisWeek(p.id) + minutes > STATE.settings.weeklyCapMin); if (over.length) return { error: 'cap', who: over.map(p => p.name) }; }
      parts.forEach(p => { p.balance -= cost; STATE.log.unshift({ id: uid('l'), ts: Date.now(), kidId: p.id, kind: 'spend', label: rwd.emoji + ' ' + rwd.name + (parts.length > 1 ? ' (los 2)' : ''), minutes, credits: -cost, isScreen: !!rwd.isScreen }); checkBadges(p); });
      return { ok: true, cost, names: parts.map(p => p.name).join(' + ') };
    }
    case 'penalize': {
      if (!pinOk(a.pin)) return { error: 'pin' };
      const parts = partsFrom(a), amount = Math.max(0, parseInt(a.amount, 10) || 0);
      if (!parts.length || !amount) return { error: 'datos' };
      const label = (a.label && String(a.label).trim()) || 'Penalización';
      parts.forEach(p => { p.balance -= amount; STATE.log.unshift({ id: uid('l'), ts: Date.now(), kidId: p.id, kind: 'penalty', label: '⚠️ ' + label, credits: -amount, isScreen: false }); });
      return { ok: true, names: parts.map(p => p.name).join(' + '), amount };
    }
    case 'adjust': { if (!pinOk(a.pin)) return { error: 'pin' }; const kid = kidById(a.kidId); if (!kid) return { error: 'no' }; const delta = parseInt(a.delta, 10) || 0; kid.balance += delta; if (delta > 0) kid.xp += delta; STATE.log.unshift({ id: uid('l'), ts: Date.now(), kidId: kid.id, kind: 'adjust', label: a.note || 'Ajuste manual', credits: delta, isScreen: false }); checkBadges(kid); return { ok: true }; }
    case 'undo': { if (!pinOk(a.pin)) return { error: 'pin' }; const e = STATE.log.find(x => x.id === a.entryId); if (!e) return { error: 'no' }; const kid = kidById(e.kidId); if (kid) { kid.balance -= (e.credits || 0); if (e.kind === 'earn' && e.credits > 0) kid.xp = Math.max(0, kid.xp - e.credits); } STATE.log = STATE.log.filter(x => x.id !== e.id); return { ok: true }; }

    case 'addKid': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE.kids.push(ensureKid({ id: uid('k'), name: a.name || 'Nuevo peque', emoji: a.emoji || '🙂', color: PALETTE[STATE.kids.length % PALETTE.length] })); return { ok: true }; }
    case 'updateKid': { if (!pinOk(a.pin)) return { error: 'pin' }; const k = kidById(a.id); if (!k) return { error: 'no' }; ['name', 'emoji', 'color'].forEach(f => { if (a[f] != null) k[f] = a[f]; }); if (a.balance != null) k.balance = parseInt(a.balance, 10) || 0; return { ok: true }; }
    case 'deleteKid': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE.kids = STATE.kids.filter(k => k.id !== a.id); return { ok: true }; }
    case 'addActivity': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE.activities.push({ id: uid('a'), emoji: a.emoji || '✨', name: a.name || 'Nueva actividad', credits: a.credits != null ? +a.credits : 5, unitLabel: a.unitLabel || 'vez', cat: a.cat === 'tarea' ? 'tarea' : 'main' }); return { ok: true }; }
    case 'updateActivity': { if (!pinOk(a.pin)) return { error: 'pin' }; const o = STATE.activities.find(x => x.id === a.id); if (!o) return { error: 'no' }; ['emoji', 'name', 'unitLabel', 'cat'].forEach(f => { if (a[f] != null) o[f] = a[f]; }); if (a.credits != null) o.credits = +a.credits || 0; return { ok: true }; }
    case 'deleteActivity': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE.activities = STATE.activities.filter(x => x.id !== a.id); return { ok: true }; }
    case 'addReward': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE.rewards.push({ id: uid('r'), emoji: a.emoji || '🎁', name: a.name || 'Nuevo premio', costPerMin: a.costPerMin != null ? +a.costPerMin : 1, isScreen: a.isScreen != null ? !!a.isScreen : true }); return { ok: true }; }
    case 'updateReward': { if (!pinOk(a.pin)) return { error: 'pin' }; const o = STATE.rewards.find(x => x.id === a.id); if (!o) return { error: 'no' }; ['emoji', 'name'].forEach(f => { if (a[f] != null) o[f] = a[f]; }); if (a.costPerMin != null) o.costPerMin = +a.costPerMin || 0; if (a.isScreen != null) o.isScreen = !!a.isScreen; return { ok: true }; }
    case 'deleteReward': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE.rewards = STATE.rewards.filter(x => x.id !== a.id); return { ok: true }; }
    case 'updateSettings': {
      if (!pinOk(a.pin)) return { error: 'pin' };
      const s = STATE.settings, p = a.settings || {};
      if (p.pinForRedeem != null) s.pinForRedeem = !!p.pinForRedeem;
      if (p.enforceCap != null) s.enforceCap = !!p.enforceCap;
      if (p.weeklyCapMin != null) s.weeklyCapMin = Math.max(0, parseInt(p.weeklyCapMin, 10) || 0);
      if (p.currency != null) s.currency = String(p.currency).trim() || 'créditos';
      if (p.pin != null) s.pin = String(p.pin).trim();
      if (Array.isArray(p.penalties)) s.penalties = p.penalties.map(x => ({ id: x.id || uid('p'), emoji: x.emoji || '⚠️', label: x.label || 'Sanción', amount: Math.max(0, parseInt(x.amount, 10) || 0) }));
      return { ok: true };
    }
    case 'clearLog': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE.log = []; return { ok: true }; }
    case 'resetAll': { if (!pinOk(a.pin)) return { error: 'pin' }; STATE = defaultState(); return { ok: true }; }
    case 'import': { if (!pinOk(a.pin)) return { error: 'pin' }; if (!a.data || !a.data.kids) return { error: 'datos' }; const d = defaultState(); STATE = Object.assign(d, a.data); STATE.settings = Object.assign({}, d.settings, a.data.settings || {}); if (!Array.isArray(STATE.settings.penalties) || !STATE.settings.penalties.length) STATE.settings.penalties = d.settings.penalties; STATE.kids = STATE.kids.map(ensureKid); return { ok: true }; }
    default: return { error: 'desconocida' };
  }
}
function doAction(payload) { const r = applyAction(payload) || {}; if (r.error === 'pin') { unlockedPin = ''; toast('PIN incorrecto 🔒'); } else { save(); render(); } return Promise.resolve(r); }

/* ===================== PIN ===================== */
let unlockedPin = '';
async function ensurePin() { if (!hasPin()) return ''; if (unlockedPin) return unlockedPin; const pin = await promptPin(); if (pin != null) unlockedPin = pin; return pin; }

/* ===================== Render ===================== */
function render() {
  if (!STATE) return;
  $('#weekLabel').textContent = weekRangeLabel();
  $('#soundBtn').textContent = soundOn ? '🔔' : '🔕';
  const screenReward = STATE.rewards.find(r => r.isScreen) || STATE.rewards[0];

  const sum = $('#summary');
  if (!STATE.kids.length) sum.innerHTML = `<div class="empty"><h2>Aún no hay peques 🐣</h2><p>Abre ⚙️ Ajustes y añade a tus hijos.</p></div>`;
  else sum.innerHTML = STATE.kids.map(k => {
    const lv = levelInfo(k.xp);
    const xpPct = lv.max ? 100 : (lv.span ? Math.min(100, Math.round(lv.into / lv.span * 100)) : 0);
    const used = screenThisWeek(k.id), cap = STATE.settings.weeklyCapMin || 0;
    const pct = cap > 0 ? Math.min(100, Math.round(used / cap * 100)) : 0, over = cap > 0 && used > cap;
    const tvMin = screenReward && screenReward.costPerMin > 0 ? Math.max(0, Math.floor(k.balance / screenReward.costPerMin)) : 0;
    const st = streakNow(k);
    return `<div class="kid" style="--c:${k.color}">
      <div class="kid-top"><span class="ava">${k.emoji || '🙂'}</span>
        <div class="kid-id"><div class="kid-name">${esc(k.name)}</div>
          <div class="lvl-row"><span class="lvl-badge">${lv.emoji} Nv ${lv.level}<span style="color:var(--muted)">·</span>${esc(lv.title)}</span>
            <span class="streak ${st ? '' : 'off'}">🔥 ${st} ${st === 1 ? 'día' : 'días'}</span>
            <button class="medals-btn" data-medals="${k.id}">🏅 ${(k.badges || []).length}</button></div></div></div>
      <div class="xp-lbl">${lv.max ? '¡NIVEL MÁXIMO! 👑' : `XP ${lv.into}/${lv.span} para Nv ${lv.level + 1}`}</div>
      <div class="xpbar"><i style="width:${xpPct}%"></i></div>
      <div class="balance"><span class="coin">🪙</span><span class="bal-num ${k.balance < 0 ? 'neg' : ''}" data-bal="${k.id}">${fmt(k.balance)}</span><span class="bal-lbl">${esc(STATE.settings.currency)}</span></div>
      <div class="hint">${screenReward ? `≈ ${tvMin} min de ${esc(screenReward.name.toLowerCase())}` : 'Añade un premio en ⚙️'}</div>
      <div class="week"><div class="week-row"><span>📺 Pantalla esta semana</span><span class="v">${used} min${cap > 0 ? ' / ' + cap : ''}</span></div>
        <div class="bar"><div class="bar-fill ${over ? 'over' : ''}" style="width:${cap > 0 ? pct : 0}%"></div></div></div>
    </div>`;
  }).join('');

  const mains = STATE.activities.filter(a => a.cat !== 'tarea');
  const hayTareas = STATE.activities.some(a => a.cat === 'tarea');
  const earnBtns = mains.map(a => `<button class="pill earn" data-earn="${a.id}"><span class="em">${a.emoji}</span>${esc(a.name)} +</button>`).join('')
    + (hayTareas ? `<button class="pill earn tareas" data-tareas="1"><span class="em">🧹</span>Tareas</button>` : '');
  const spendBtns = STATE.rewards.map(r => `<button class="pill spend" data-spend="${r.id}"><span class="em">${r.emoji}</span>${esc(r.name)}</button>`).join('') || '<span class="hint">Añade premios en ⚙️</span>';
  const penBtns = (STATE.settings.penalties || []).map(p => `<button class="pill pen" data-pen="${p.id}"><span class="em">${p.emoji}</span>${esc(p.label)} −${p.amount}</button>`).join('') || '<span class="hint">Configura penalizaciones en ⚙️</span>';
  $('#actionblock').innerHTML = STATE.kids.length ? `<div class="block">
    <div class="block-sec"><div class="sec-title">⭐ Ganar <span class="ln"></span></div><div class="actions">${earnBtns}</div></div>
    <div class="block-sec"><div class="sec-title">📺 Canjear pantalla <span class="ln"></span></div><div class="actions">${spendBtns}</div></div>
    <div class="block-sec"><div class="sec-title">⚠️ Penalizar <span class="ln"></span></div><div class="actions">${penBtns}</div></div>
  </div>` : '';

  STATE.kids.forEach(k => { const prev = lastBalances[k.id]; if (prev != null && prev !== k.balance) animateBalance(k.id, prev, k.balance); lastBalances[k.id] = k.balance; });
}
let lastBalances = {};
function animateBalance(kidId, from, to) {
  const el = document.querySelector(`[data-bal="${kidId}"]`); if (!el) return;
  el.classList.remove('pop-anim'); void el.offsetWidth; el.classList.add('pop-anim'); el.classList.toggle('neg', to < 0);
  const t0 = performance.now(), dur = 600;
  (function step(t) { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); })(performance.now());
}

/* ===================== Modales ===================== */
const overlay = $('#overlay');
function openModal(html, after, wide) { overlay.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" id="modalBox">${html}</div>`; overlay.classList.add('on'); overlay.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal); if (after) after(overlay); }
function closeModal() { overlay.classList.remove('on'); overlay.innerHTML = ''; }
overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && overlay.classList.contains('on')) closeModal(); });
const qChips = (vals, sel) => vals.map(v => `<button class="chip ${v === sel ? 'sel' : ''}" data-q="${v}">${v}</button>`).join('');
const allSelected = sel => STATE.kids.length > 0 && STATE.kids.every(k => sel.has(k.id));
function whoField(sel) {
  return `<div class="field"><label>¿A quién?</label><div class="parts" id="who">
    ${STATE.kids.map(k => `<div class="part ${sel.has(k.id) ? 'sel' : ''}" data-w="${k.id}"><span class="pa" style="--c:${k.color}">${k.emoji}</span><span>${esc(k.name)}</span></div>`).join('')}
    ${STATE.kids.length > 1 ? `<div class="part all ${allSelected(sel) ? 'sel' : ''}" data-w="__all"><span class="pa">👥</span><span>Los ${STATE.kids.length}</span></div>` : ''}
  </div></div>`;
}
function wireWho(root, sel, redraw) {
  root.querySelectorAll('#who .part').forEach(el => el.onclick = () => {
    const w = el.dataset.w;
    if (w === '__all') { const all = allSelected(sel); sel.clear(); if (!all) STATE.kids.forEach(k => sel.add(k.id)); }
    else { sel.has(w) ? sel.delete(w) : sel.add(w); }
    root.querySelectorAll('#who .part').forEach(c => { const id = c.dataset.w; c.classList.toggle('sel', id === '__all' ? allSelected(sel) : sel.has(id)); });
    redraw && redraw();
  });
}
function promptPin() {
  return new Promise(resolve => {
    openModal(`<div class="modal-head"><span class="em">🔒</span><h2>PIN de adulto</h2><button class="icon-btn x" data-close>✕</button></div>
      <div class="field"><input type="password" id="pinIn" inputmode="numeric" placeholder="••••" autocomplete="off"></div>
      <div class="err" id="pinErr"></div><button class="btn go" id="pinOk">Aceptar</button>`, root => {
      const inp = $('#pinIn', root); inp.focus();
      const go = () => { if (inp.value === STATE.settings.pin) { closeModal(); resolve(inp.value); } else { $('#pinErr', root).textContent = 'PIN incorrecto'; inp.value = ''; inp.focus(); } };
      $('#pinOk', root).onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
      overlay.querySelector('[data-close]').onclick = () => { closeModal(); resolve(null); };
    });
  });
}

function earnModal(act) {
  const isMin = /min/i.test(act.unitLabel || ''); const chipVals = isMin ? [15, 30, 45, 60] : [1, 2, 3, 4, 5];
  let units = chipVals[0]; const sel = new Set();
  openModal(`<div class="modal-head"><span class="em" style="background:#FFC23333">${act.emoji}</span><h2>${esc(act.name)}</h2><button class="icon-btn x" data-close>✕</button></div>
    ${whoField(sel)}
    <div class="field"><label>${isMin ? '¿Cuántos minutos?' : '¿Cuántas veces?'}</label><div class="chips" id="qchips">${qChips(chipVals, units)}</div>
      <input type="number" id="qcustom" min="1" step="${isMin ? 5 : 1}" placeholder="${isMin ? 'Otros minutos…' : 'Otra cantidad…'}"></div>
    <div class="summary">Cada uno suma <b id="earnCredits">${fmt(units * act.credits)}</b> ${esc(STATE.settings.currency)}
      <div style="font-weight:700;color:var(--muted);font-size:13px">${fmt(act.credits)} por ${esc(act.unitLabel || 'vez')}</div></div>
    <button class="btn green" id="confirmEarn" disabled>¡Sumar créditos! 🎉</button>`, root => {
    const refresh = () => { $('#earnCredits', root).textContent = fmt(units * act.credits); $('#confirmEarn', root).disabled = !(sel.size && units > 0); };
    wireWho(root, sel, refresh);
    root.querySelectorAll('#qchips .chip').forEach(c => c.onclick = () => { root.querySelectorAll('#qchips .chip').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); units = +c.dataset.q; $('#qcustom', root).value = ''; refresh(); });
    $('#qcustom', root).oninput = e => { const v = parseInt(e.target.value, 10); if (v > 0) { units = v; root.querySelectorAll('#qchips .chip').forEach(x => x.classList.remove('sel')); } refresh(); };
    $('#confirmEarn', root).onclick = async () => { if (!sel.size || units <= 0) return; const r = await doAction({ type: 'earn', activityId: act.id, units, kidIds: [...sel] }); if (!r.error) { closeModal(); celebrateEarn(r); } };
  });
}
function choresModal() {
  const tareas = STATE.activities.filter(a => a.cat === 'tarea');
  openModal(`<div class="modal-head"><span class="em">🧹</span><h2>Tareas del hogar</h2><button class="icon-btn x" data-close>✕</button></div>
    <div class="chore-grid">${tareas.map(a => `<button class="chore" data-act="${a.id}"><span class="ce">${a.emoji}</span><span class="cn">${esc(a.name)}</span><span class="cc">+${fmt(a.credits)}</span></button>`).join('') || '<p style="color:var(--muted);font-weight:700">No hay tareas. Añádelas en ⚙️.</p>'}</div>`, root => {
    root.querySelectorAll('.chore').forEach(b => b.onclick = () => { const a = STATE.activities.find(x => x.id === b.dataset.act); if (a) earnModal(a); });
  });
}
function spendModal(rwd) {
  let minutes = 15; const sel = new Set();
  const draw = root => {
    const cost = Math.ceil(minutes * rwd.costPerMin); const parts = STATE.kids.filter(k => sel.has(k.id));
    const cap = STATE.settings.weeklyCapMin || 0; const broke = parts.filter(k => k.balance < cost);
    const capOver = STATE.settings.enforceCap && cap > 0 && rwd.isScreen ? parts.filter(k => screenThisWeek(k.id) + minutes > cap) : [];
    $('#cost', root).textContent = fmt(cost);
    $('#bk', root).innerHTML = parts.map(k => { const after = k.balance - cost; return `<div class="bk ${after < 0 ? 'neg' : ''}"><span>${k.emoji} ${esc(k.name)}</span><span>−${fmt(cost)} → ${fmt(after)}</span></div>`; }).join('');
    $('#confirmSpend', root).disabled = !(parts.length && minutes > 0 && !broke.length && !capOver.length);
    $('#spendErr', root).textContent = !parts.length ? '' : broke.length ? `No llega: ${broke.map(k => k.name).join(' y ')} 😢` : capOver.length ? `Supera el tope semanal: ${capOver.map(k => k.name).join(' y ')}` : '';
  };
  openModal(`<div class="modal-head"><span class="em" style="background:#3C8BE033">${rwd.emoji}</span><h2>${esc(rwd.name)}</h2><button class="icon-btn x" data-close>✕</button></div>
    ${whoField(sel)}
    <div class="field"><label>¿Cuántos minutos?</label><div class="chips" id="mchips">${qChips([15, 30, 45, 60], 15)}</div>
      <input type="number" id="mcustom" min="1" step="5" placeholder="Otros minutos…"></div>
    <div class="summary">Cada uno paga <b id="cost">0</b> ${esc(STATE.settings.currency)}<div class="breakdown" id="bk"></div><div class="err" id="spendErr"></div></div>
    <button class="btn blue" id="confirmSpend" disabled>Canjear ${rwd.emoji}</button>`, root => {
    wireWho(root, sel, () => draw(root));
    root.querySelectorAll('#mchips .chip').forEach(c => c.onclick = () => { root.querySelectorAll('#mchips .chip').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); minutes = +c.dataset.q; $('#mcustom', root).value = ''; draw(root); });
    $('#mcustom', root).oninput = e => { const v = parseInt(e.target.value, 10); if (v > 0) { minutes = v; root.querySelectorAll('#mchips .chip').forEach(x => x.classList.remove('sel')); } draw(root); };
    $('#confirmSpend', root).onclick = async () => {
      let pin = ''; if (STATE.settings.pinForRedeem && hasPin()) { pin = await ensurePin(); if (pin == null) return; }
      const r = await doAction({ type: 'spend', rewardId: rwd.id, minutes, kidIds: [...sel], pin });
      if (r.error === 'saldo') { toast(`No llega: ${(r.who || []).join(' y ')} 😢`); return; }
      if (r.error === 'cap') { toast(`Supera el tope: ${(r.who || []).join(' y ')}`); return; }
      if (!r.error) { closeModal(); toast(`${rwd.emoji} ${minutes} min · ${r.names}`); }
    };
    draw(root);
  });
}
function penalizeModal(pen) {
  const sel = new Set();
  const draw = root => { const parts = STATE.kids.filter(k => sel.has(k.id));
    $('#bk', root).innerHTML = parts.map(k => { const after = k.balance - pen.amount; return `<div class="bk ${after < 0 ? 'neg' : ''}"><span>${k.emoji} ${esc(k.name)}</span><span>−${pen.amount} → ${fmt(after)}</span></div>`; }).join('');
    $('#confirmPen', root).disabled = !parts.length; };
  openModal(`<div class="modal-head"><span class="em" style="background:#ff9b9933">${pen.emoji}</span><h2>Penalización · ${esc(pen.label)}</h2><button class="icon-btn x" data-close>✕</button></div>
    ${whoField(sel)}
    <div class="field"><label>Motivo (opcional)</label><input type="text" id="penMotivo" placeholder="${esc(pen.label)} (pelea, no hacer caso…)"></div>
    <div class="summary">Cada uno pierde <b>−${pen.amount}</b> ${esc(STATE.settings.currency)} <span style="color:var(--muted);font-weight:700;font-size:13px">(puede quedar en negativo)</span><div class="breakdown" id="bk"></div></div>
    <button class="btn danger" id="confirmPen" disabled>Aplicar penalización</button>`, root => {
    wireWho(root, sel, () => draw(root));
    $('#confirmPen', root).onclick = async () => {
      if (!sel.size) return; const pin = await ensurePin(); if (pin == null) return;
      const motivo = $('#penMotivo', root).value.trim() || pen.label;
      const r = await doAction({ type: 'penalize', amount: pen.amount, label: motivo, kidIds: [...sel], pin });
      if (!r.error) { closeModal(); penalSound(); toast(`⚠️ −${pen.amount} a ${r.names}`); }
    };
    draw(root);
  });
}
function medalsModal(kid) {
  const owned = new Set(kid.badges || []);
  openModal(`<div class="modal-head"><span class="em" style="background:${kid.color}33">🏅</span><h2>Medallas de ${esc(kid.name)}</h2><button class="icon-btn x" data-close>✕</button></div>
    <div class="medal-grid">${BADGES.map(b => `<div class="medal ${owned.has(b.id) ? '' : 'locked'}"><div class="me">${owned.has(b.id) ? b.emoji : '🔒'}</div><small>${esc(b.name)}</small></div>`).join('')}</div>`);
}

/* ===================== Ajustes ===================== */
async function openSettings() { const pin = await ensurePin(); if (pin == null) return; renderSettings(pin); }
function renderSettings(pin) {
  const st = STATE.settings, admin = extra => Object.assign({ pin }, extra);
  openModal(`<div class="modal-head"><span class="em">⚙️</span><h2>Ajustes</h2><button class="icon-btn x" data-close>✕</button></div>
    <div class="scroll">
      <div class="sec"><h3>🧒 Peques</h3><div id="kidsBox"></div><button class="btn ghost" id="addKid">＋ Añadir peque</button></div>
      <div class="sec"><h3>⭐ Actividades para ganar</h3><div id="actsBox"></div><button class="btn ghost" id="addAct">＋ Añadir actividad</button></div>
      <div class="sec"><h3>🧹 Tareas del hogar</h3><div id="tareasBox"></div><button class="btn ghost" id="addTarea">＋ Añadir tarea</button></div>
      <div class="sec"><h3>🎁 Premios para canjear</h3><div id="rwdBox"></div><button class="btn ghost" id="addRwd">＋ Añadir premio</button></div>
      <div class="sec"><h3>⚠️ Penalizaciones</h3><div id="penBox"></div><button class="btn ghost" id="addPen">＋ Añadir penalización</button></div>
      <div class="sec"><h3>🛡️ Reglas</h3>
        <div class="toggle">Pedir PIN para canjear pantalla <div class="sw ${st.pinForRedeem ? 'on' : ''}" data-tg="pinForRedeem"></div></div>
        <div class="field"><label>PIN de adulto (vacío = no cambiar)</label><input type="text" id="setPin" inputmode="numeric" value="" placeholder="${st.pin ? '•••• puesto' : 'ej. 1234'}"></div>
        <div class="field"><label>Tope de pantalla por semana (min, 0 = sin tope)</label><input type="number" id="capMin" min="0" step="15" value="${st.weeklyCapMin || 0}"></div>
        <div class="toggle">Bloquear al superar el tope semanal <div class="sw ${st.enforceCap ? 'on' : ''}" data-tg="enforceCap"></div></div>
        <div class="field"><label>Nombre de la moneda</label><input type="text" id="curName" value="${esc(st.currency)}"></div></div>
      <div class="sec"><h3>🕘 Historial</h3><div class="scroll" id="logBox" style="max-height:32vh"></div><button class="btn danger" id="clearLog">Vaciar historial</button></div>
      <div class="sec"><h3>💾 Copia de seguridad</h3><p style="color:var(--muted);font-weight:700;font-size:13px;margin:0 0 10px">Guarda o mueve los datos a otro dispositivo.</p>
        <div class="row2"><button class="btn ghost" id="exp">⬇️ Exportar</button><button class="btn ghost" id="imp">⬆️ Importar</button></div>
        <button class="btn danger" id="resetAll" style="margin-top:10px">Borrar todo y empezar de cero</button></div>
    </div>`, root => {
    const refresh = r => { if (!r || !r.error) setTimeout(() => { drawKids(); drawActs(); drawRwds(); drawPens(); drawLog(); }, 60); else if (r.error === 'pin') closeModal(); };
    const bind = (sel, onChange, onDel) => { $(sel, root).querySelectorAll('.item').forEach(row => {
        const id = row.dataset.id;
        row.querySelectorAll('[data-f]').forEach(i => { const f = i.dataset.f; i.onchange = () => onChange(id, f, i.type === 'checkbox' ? i.checked : i.value); });
        const del = row.querySelector('[data-del]'); if (del) del.onclick = () => { if (confirm('¿Eliminar?')) onDel(id); }; }); };
    const drawKids = () => { $('#kidsBox', root).innerHTML = STATE.kids.map(k => `<div class="item" data-id="${k.id}">
        <input class="mini" data-f="emoji" value="${esc(k.emoji)}" maxlength="3"><input class="grow" data-f="name" value="${esc(k.name)}">
        <input type="color" style="flex:0 0 48px;width:48px" data-f="color" value="${k.color}"><div class="tag">🪙 <input class="num" type="number" data-f="balance" value="${k.balance}"></div>
        <button class="del" data-del>🗑️</button></div>`).join('') || '<p style="color:var(--muted);font-weight:700">Sin peques.</p>';
      bind('#kidsBox', (id, f, v) => doAction(admin({ type: 'updateKid', id, [f]: v })).then(refresh), id => doAction(admin({ type: 'deleteKid', id })).then(refresh)); };
    const actRow = a => `<div class="item" data-id="${a.id}">
        <input class="mini" data-f="emoji" value="${esc(a.emoji)}" maxlength="3"><input class="grow" data-f="name" value="${esc(a.name)}">
        <div class="tag">🪙 <input class="num" type="number" min="0" step="0.5" data-f="credits" value="${a.credits}"></div>
        <input class="grow" data-f="unitLabel" value="${esc(a.unitLabel || '')}" placeholder="por…"><button class="del" data-del>🗑️</button></div>`;
    const drawInto = (boxSel, isTarea) => { const list = STATE.activities.filter(a => (a.cat === 'tarea') === isTarea);
      $(boxSel, root).innerHTML = list.map(actRow).join('') || `<p style="color:var(--muted);font-weight:700">${isTarea ? 'Sin tareas.' : 'Sin actividades.'}</p>`;
      bind(boxSel, (id, f, v) => doAction(admin({ type: 'updateActivity', id, [f]: v })).then(refresh), id => doAction(admin({ type: 'deleteActivity', id })).then(refresh)); };
    const drawActs = () => { drawInto('#actsBox', false); drawInto('#tareasBox', true); };
    const drawRwds = () => { $('#rwdBox', root).innerHTML = STATE.rewards.map(r => `<div class="item" data-id="${r.id}">
        <input class="mini" data-f="emoji" value="${esc(r.emoji)}" maxlength="3"><input class="grow" data-f="name" value="${esc(r.name)}">
        <div class="tag">🪙/min <input class="num" type="number" min="0" step="0.5" data-f="costPerMin" value="${r.costPerMin}"></div>
        <label class="tag"><input type="checkbox" data-f="isScreen" ${r.isScreen ? 'checked' : ''} style="width:20px;height:20px"> pantalla</label><button class="del" data-del>🗑️</button></div>`).join('') || '<p style="color:var(--muted);font-weight:700">Sin premios.</p>';
      bind('#rwdBox', (id, f, v) => doAction(admin({ type: 'updateReward', id, [f]: v })).then(refresh), id => doAction(admin({ type: 'deleteReward', id })).then(refresh)); };
    const readPens = () => [...$('#penBox', root).querySelectorAll('.item')].map(row => ({ id: row.dataset.id, emoji: row.querySelector('[data-f=emoji]').value, label: row.querySelector('[data-f=label]').value, amount: row.querySelector('[data-f=amount]').value }));
    const savePens = pens => doAction(admin({ type: 'updateSettings', settings: { penalties: pens } })).then(refresh);
    const drawPens = () => { $('#penBox', root).innerHTML = (STATE.settings.penalties || []).map(p => `<div class="item" data-id="${p.id}">
        <input class="mini" data-f="emoji" value="${esc(p.emoji)}" maxlength="3"><input class="grow" data-f="label" value="${esc(p.label)}">
        <div class="tag">−<input class="num" type="number" min="0" data-f="amount" value="${p.amount}"></div><button class="del" data-del>🗑️</button></div>`).join('') || '<p style="color:var(--muted);font-weight:700">Sin penalizaciones.</p>';
      $('#penBox', root).querySelectorAll('.item').forEach(row => { row.querySelectorAll('[data-f]').forEach(i => i.onchange = () => savePens(readPens())); row.querySelector('[data-del]').onclick = () => { if (confirm('¿Eliminar?')) { row.remove(); savePens(readPens()); } }; }); };
    const drawLog = () => { const box = $('#logBox', root); if (!STATE.log.length) { box.innerHTML = '<p style="color:var(--muted);font-weight:700">Sin movimientos.</p>'; return; }
      box.innerHTML = STATE.log.slice(0, 200).map(e => { const k = kidById(e.kidId), plus = (e.credits || 0) >= 0; const when = new Date(e.ts).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); const extra = e.minutes ? ` · ${e.minutes} min` : (e.units ? ` · x${e.units}` : '');
        return `<div class="log-item" data-id="${e.id}"><span class="ic">${e.kind === 'penalty' ? '⚠️' : plus ? '➕' : '➖'}</span><div class="info"><b>${k ? esc(k.name) : '—'}</b> · ${esc(e.label)}<small>${when}${extra}</small></div><span class="amt ${plus ? 'plus' : 'minus'}">${plus ? '+' : ''}${fmt(e.credits || 0)}</span><button class="del" data-undo>↩️</button></div>`; }).join('');
      box.querySelectorAll('.log-item').forEach(row => row.querySelector('[data-undo]').onclick = () => { if (confirm('¿Deshacer este movimiento?')) doAction(admin({ type: 'undo', entryId: row.dataset.id })).then(refresh); }); };

    drawKids(); drawActs(); drawRwds(); drawPens(); drawLog();
    root.querySelectorAll('.sw[data-tg]').forEach(sw => sw.onclick = () => { const f = sw.dataset.tg; sw.classList.toggle('on'); doAction(admin({ type: 'updateSettings', settings: { [f]: sw.classList.contains('on') } })); });
    $('#setPin', root).onchange = e => { const v = e.target.value.trim(); if (v !== '') doAction(admin({ type: 'updateSettings', settings: { pin: v } })).then(() => { unlockedPin = v; toast('PIN actualizado 🔒'); }); };
    $('#capMin', root).onchange = e => doAction(admin({ type: 'updateSettings', settings: { weeklyCapMin: e.target.value } }));
    $('#curName', root).onchange = e => doAction(admin({ type: 'updateSettings', settings: { currency: e.target.value } }));
    $('#addKid', root).onclick = () => doAction(admin({ type: 'addKid' })).then(refresh);
    $('#addAct', root).onclick = () => doAction(admin({ type: 'addActivity', cat: 'main', unitLabel: 'min' })).then(refresh);
    $('#addTarea', root).onclick = () => doAction(admin({ type: 'addActivity', cat: 'tarea', emoji: '🧽', name: 'Nueva tarea', credits: 5, unitLabel: 'vez' })).then(refresh);
    $('#addRwd', root).onclick = () => doAction(admin({ type: 'addReward' })).then(refresh);
    $('#addPen', root).onclick = () => savePens(readPens().concat({ emoji: '⚠️', label: 'Nueva', amount: 10 }));
    $('#clearLog', root).onclick = () => { if (confirm('¿Vaciar el historial? Los saldos no cambian.')) doAction(admin({ type: 'clearLog' })).then(refresh); };
    $('#exp', root).onclick = exportData;
    $('#imp', root).onclick = () => importData(pin);
    $('#resetAll', root).onclick = () => { if (confirm('Esto borra peques, créditos e historial. ¿Seguro?')) doAction(admin({ type: 'resetAll' })).then(() => { closeModal(); toast('Empezamos de cero'); }); };
  }, true);
}
function exportData() { const blob = new Blob([JSON.stringify(STATE, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'banco-de-pantalla-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); URL.revokeObjectURL(a.href); toast('Copia descargada 💾'); }
function importData(pin) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = async () => { try { const data = JSON.parse(r.result); if (!data.kids) throw 0; const res = await doAction({ type: 'import', data, pin }); if (!res.error) { closeModal(); toast('Datos importados ✅'); } } catch (e) { toast('Archivo no válido 😕'); } }; r.readAsText(f); };
  inp.click();
}

/* ===================== Celebraciones ===================== */
function celebrateEarn(r) {
  burst('#FFC233'); coinSound();
  toast(`+${fmt(r.credits)} ${STATE.settings.currency} para ${r.names} 🎉`);
  (r.levelUps || []).forEach((lu, i) => setTimeout(() => levelUpModal(lu), 700 + i * 1900));
  (r.newBadges || []).forEach((b, i) => setTimeout(() => toast(`🏅 ${b.kidName}: ${b.emoji} ${b.name}`), 1400 + i * 1500));
}
function levelUpModal(lu) {
  burst('#FFC233');
  openModal(`<div class="levelup"><div class="crest">${lu.emoji}</div><h2>¡Nivel ${lu.level}!</h2><p>${esc(lu.name)} ahora es <b>${esc(lu.title)}</b></p><button class="btn go" data-close style="margin-top:14px">¡Genial! 🎉</button></div>`);
  setTimeout(() => burst('#FFC233'), 250); levelSound();
}

/* ===================== Toast / confeti / sonido ===================== */
let soundOn = localStorage.getItem('bcp_sound') !== '0';
let toastT; const toastEl = $('#toast');
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2300); }
const cv = $('#fx'), cx = cv.getContext('2d'); let parts = [], rafId = null;
function resizeFx() { cv.width = innerWidth; cv.height = innerHeight; } resizeFx(); addEventListener('resize', resizeFx);
function burst(color) {
  const cols = [color || '#FFC233', '#FFC233', '#FF6B6B', '#3FB07A', '#4D96FF', '#fff'];
  const x0 = innerWidth / 2, y0 = innerHeight * 0.4;
  for (let i = 0; i < 100; i++) { const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9; parts.push({ x: x0, y: y0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, g: .28, life: 1, s: 6 + Math.random() * 8, col: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .4 }); }
  if (!rafId) rafId = requestAnimationFrame(tick);
}
function tick() {
  cx.clearRect(0, 0, cv.width, cv.height);
  parts.forEach(p => { p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= .012; });
  parts = parts.filter(p => p.life > 0 && p.y < cv.height + 40);
  parts.forEach(p => { cx.save(); cx.globalAlpha = Math.max(0, p.life); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.col; cx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); cx.restore(); });
  if (parts.length) rafId = requestAnimationFrame(tick); else { rafId = null; cx.clearRect(0, 0, cv.width, cv.height); }
}
let audioCtx;
function tone(freqs, type = 'square', step = 0.08) {
  if (!soundOn) return;
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const t = audioCtx.currentTime;
    freqs.forEach((f, i) => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = type; o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination); const s = t + i * step; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(.18, s + .01); g.gain.exponentialRampToValueAtTime(.0001, s + .2); o.start(s); o.stop(s + .22); });
  } catch (e) {}
}
const coinSound = () => tone([988, 1319]);
const levelSound = () => tone([523, 659, 784, 1047], 'triangle', 0.1);
const penalSound = () => tone([220, 165], 'sawtooth', 0.12);

/* ===================== Eventos ===================== */
document.addEventListener('click', e => {
  const earn = e.target.closest('[data-earn]'), spend = e.target.closest('[data-spend]'), pen = e.target.closest('[data-pen]'), tareas = e.target.closest('[data-tareas]'), medals = e.target.closest('[data-medals]');
  if (tareas) choresModal();
  else if (earn) { const a = STATE.activities.find(x => x.id === earn.dataset.earn); if (a) earnModal(a); }
  else if (spend) { const r = STATE.rewards.find(x => x.id === spend.dataset.spend); if (r) spendModal(r); }
  else if (pen) { const p = (STATE.settings.penalties || []).find(x => x.id === pen.dataset.pen); if (p) penalizeModal(p); }
  else if (medals) { const k = kidById(medals.dataset.medals); if (k) medalsModal(k); }
});
$('#gearBtn').onclick = openSettings;
$('#soundBtn').onclick = () => { soundOn = !soundOn; localStorage.setItem('bcp_sound', soundOn ? '1' : '0'); render(); if (soundOn) coinSound(); };

/* ===================== Arranque ===================== */
if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
$('#liveDot').classList.add('live'); // guardado en este dispositivo
render();
