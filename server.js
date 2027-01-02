'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const SITE_ROOT = path.join(__dirname, 'site');
const CRM_ADMIN_PHONE = String(process.env.CRM_ADMIN_PHONE || '+79874023545').replace(/\D/g, '').replace(/^8(\d{10})$/, '7$1');
const CRM_ADMIN_PIN = String(process.env.CRM_ADMIN_PIN || '2026').trim();
const CRM_LEADS_LIMIT = 100;
const VATS_DATA_DIR = path.join(__dirname, 'data');
const CRM_LEADS_FILE = path.join(VATS_DATA_DIR, 'crm-leads.json');
const CRM_STATE_FILE = path.join(VATS_DATA_DIR, 'crm-state.json');
const CRM_SESSIONS_FILE = path.join(VATS_DATA_DIR, 'crm-sessions.json');
const VATS_REC_DIR = path.join(VATS_DATA_DIR, 'recordings');
let crmLeads = [];
let crmState = null;
let crmSessions = {};
const DEFAULT_ADMIN_USER = {
  id: 'boss0',
  name: 'Директор',
  phone: '+7 987 402-35-45',
  role: 'boss',
  pin: CRM_ADMIN_PIN,
  active: true,
  device: 'Администратор'
};
try {
  if (fs.existsSync(CRM_LEADS_FILE)) {
    const p = JSON.parse(fs.readFileSync(CRM_LEADS_FILE, 'utf8'));
    if (Array.isArray(p)) crmLeads = p.slice(0, CRM_LEADS_LIMIT);
  }
  if (fs.existsSync(CRM_STATE_FILE)) {
    crmState = JSON.parse(fs.readFileSync(CRM_STATE_FILE, 'utf8'));
  }
  if (fs.existsSync(CRM_SESSIONS_FILE)) {
    const s = JSON.parse(fs.readFileSync(CRM_SESSIONS_FILE, 'utf8'));
    if (s && typeof s === 'object') crmSessions = s;
  }
} catch {}
function persistCrmLeads() {
  try {
    fs.mkdirSync(VATS_DATA_DIR, { recursive: true });
    fs.writeFileSync(CRM_LEADS_FILE, JSON.stringify(crmLeads.slice(0, CRM_LEADS_LIMIT), null, 2), 'utf8');
  } catch {}
}
function persistCrmState() {
  if (!crmState) return;
  try {
    fs.mkdirSync(VATS_DATA_DIR, { recursive: true });
    fs.writeFileSync(CRM_STATE_FILE, JSON.stringify(crmState, null, 2), 'utf8');
  } catch {}
}
function persistSessions() {
  try {
    fs.mkdirSync(VATS_DATA_DIR, { recursive: true });
    fs.writeFileSync(CRM_SESSIONS_FILE, JSON.stringify(crmSessions, null, 2), 'utf8');
  } catch {}
}
function getStaffList() {
  const list = (crmState && Array.isArray(crmState.staff) && crmState.staff.length) ? crmState.staff : [];
  const hasAdmin = list.some((u) => normalizePhoneDigits(u.phone) === CRM_ADMIN_PHONE);
  return hasAdmin ? list : [DEFAULT_ADMIN_USER, ...list];
}
function parseCookies(req) {
  const out = {};
  const raw = String(req.headers.cookie || '');
  raw.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}
function getSessionUser(req) {
  const tok = parseCookies(req).vp_session;
  if (!tok || !crmSessions[tok]) return null;
  const sess = crmSessions[tok];
  const staff = getStaffList();
  const live = staff.find((u) => normalizePhoneDigits(u.phone) === sess.phoneDigits || u.id === sess.userId);
  if (!live || live.active === false) {
    delete crmSessions[tok];
    persistSessions();
    return null;
  }
  return { id: live.id, name: live.name, phone: live.phone, phoneDigits: normalizePhoneDigits(live.phone), role: live.role };
}
function requireSession(req, res) {
  const u = getSessionUser(req);
  if (!u) {
    sendJson(res, 401, { ok: false, message: 'Требуется вход в CRM' });
    return null;
  }
  return u;
}
function purgeBlockedSessions() {
  const staff = getStaffList();
  let changed = false;
  for (const [tok, sess] of Object.entries(crmSessions)) {
    const live = staff.find((u) => normalizePhoneDigits(u.phone) === sess.phoneDigits || u.id === sess.userId);
    if (!live || live.active === false) {
      delete crmSessions[tok];
      changed = true;
    }
  }
  if (changed) persistSessions();
}
function filterStateForUser(state, user) {
  if (!state) return null;
  if (user.role === 'boss') return state;
  const safeStaff = (state.staff || []).map(({ pin, ...rest }) => rest);
  if (user.role === 'manager') return { ...state, staff: safeStaff };
  if (user.role === 'installer') {
    return { ...state, staff: [], visits: (state.visits || []).filter((v) => v.outcome === 'contract') };
  }
  // measurer: строго только свои замеры
  return { ...state, staff: [], visits: (state.visits || []).filter((v) => (v.measurer || '') === user.name) };
}
function mergeStateForUser(incoming, user) {
  if (!crmState || user.role === 'boss') {
    crmState = incoming;
    // гарантируем, что главный админ не потеряется
    crmState.staff = crmState.staff || [];
    if (!crmState.staff.some((u) => normalizePhoneDigits(u.phone) === CRM_ADMIN_PHONE)) {
      crmState.staff.unshift({ ...DEFAULT_ADMIN_USER });
    }
    purgeBlockedSessions();
    persistCrmState();
    return;
  }
  if (user.role === 'manager') {
    crmState.visits = incoming.visits || crmState.visits;
    persistCrmState();
    return;
  }
  if (user.role === 'measurer') {
    const byId = new Map((crmState.visits || []).map((v) => [v.id, v]));
    (incoming.visits || []).forEach((v) => {
      const existing = byId.get(v.id);
      if (!existing && (v.measurer || user.name) === user.name) {
        v.measurer = user.name;
        byId.set(v.id, v);
      } else if (existing && existing.measurer === user.name) {
        v.measurer = user.name;
        byId.set(v.id, v);
      }
    });
    crmState.visits = [...byId.values()];
    persistCrmState();
    return;
  }
  if (user.role === 'installer') {
    const incById = new Map((incoming.visits || []).map((v) => [v.id, v]));
    crmState.visits = (crmState.visits || []).map((v) => {
      const upd = incById.get(v.id);
      if (!upd || v.outcome !== 'contract') return v;
      return { ...v, installed: !!upd.installed, instChecks: upd.instChecks || v.instChecks, instExtras: upd.instExtras || v.instExtras };
    });
    persistCrmState();
  }
}
const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '9239538519:AAF6BkSselHXNd4LKe4DUm6E82ucg0Lamow';
const CHAT_ID = process.env.TELEGRAM_CHAT_ID || '-5142591306';
const GREEN_API_URL = (process.env.GREEN_API_URL || 'https://api.green-api.com').replace(/\/$/, '');
const GREEN_API_ID = process.env.GREEN_API_ID || '';
const GREEN_API_TOKEN = process.env.GREEN_API_TOKEN || '';

// Виртуальная АТС «Летай» (Таттелеком · REST API / Webhooks)
const VATS_API_URL = (process.env.VATS_API_URL || '').replace(/\/$/, '');
const VATS_API_KEY = process.env.VATS_API_KEY || '';
const VATS_CRM_TOKEN = process.env.VATS_CRM_TOKEN || '';
const VATS_DEFAULT_USER = process.env.VATS_DEFAULT_USER || '';
const VATS_CALLS_FILE = path.join(VATS_DATA_DIR, 'vats-calls.json');
const VATS_CALLS_LIMIT = 300;
let vatsCalls = [];
try {
  if (fs.existsSync(VATS_CALLS_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(VATS_CALLS_FILE, 'utf8'));
    if (Array.isArray(parsed)) vatsCalls = parsed.slice(0, VATS_CALLS_LIMIT);
  }
} catch {}
function persistVatsCalls() {
  try {
    fs.mkdirSync(VATS_DATA_DIR, { recursive: true });
    fs.writeFileSync(VATS_CALLS_FILE, JSON.stringify(vatsCalls.slice(0, VATS_CALLS_LIMIT), null, 2), 'utf8');
  } catch {}
}
async function archiveRecording(callId, url) {
  if (!url || !/^https?:\/\//i.test(url)) return;
  const safeId = String(callId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeId) return;
  try {
    const headers = VATS_API_KEY ? { 'X-API-KEY': VATS_API_KEY } : {};
    const r = await fetch(url, { headers });
    if (!r.ok) return;
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length) return;
    fs.mkdirSync(VATS_REC_DIR, { recursive: true });
    fs.writeFileSync(path.join(VATS_REC_DIR, safeId + '.mp3'), buf);
    const rec = vatsCalls.find((c) => c.id === callId);
    if (rec) {
      rec.localLink = `/api/vats/recording/${safeId}.mp3`;
      persistVatsCalls();
    }
  } catch {}
}
function parseFormOrJson(rawBody, contentType) {
  let d = {};
  const ct = String(contentType || '').toLowerCase();
  if (rawBody && rawBody.trim()) {
    if (ct.includes('application/x-www-form-urlencoded') && !rawBody.trim().startsWith('{')) {
      for (const [k, v] of new URLSearchParams(rawBody).entries()) d[k] = v;
    } else {
      try { d = JSON.parse(rawBody); } catch {
        for (const [k, v] of new URLSearchParams(rawBody).entries()) d[k] = v;
      }
    }
  }
  return d && typeof d === 'object' ? d : {};
}
function formatPhonePretty(digits) {
  if (digits.length === 11 && digits.startsWith('7')) {
    return `+7 ${digits.slice(1, 4)} ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9, 11)}`;
  }
  return digits ? '+' + digits : '';
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json'
};

const esc = (s) => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

function normalizePhoneDigits(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('9')) d = '7' + d;
  if (d.length === 11 && d.startsWith('8')) d = '7' + d.slice(1);
  return d;
}

function formatMskTime(date) {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

function formatElapsed(tsMin) {
  const diff = Math.max(0, Math.floor(Date.now() / 60000) - tsMin);
  if (diff < 1) return 'меньше 1 мин';
  if (diff < 60) return `${diff} мин`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}

function humanizeCalc(raw) {
  if (!raw) return '';
  return raw
    .replace(/\bpvx\b/gi, 'ПВХ')
    .replace(/\btkan\b/gi, 'Ткань')
    .replace(/\blvl2\b/gi, 'Двухуровневый')
    .replace(/\brez\b/gi, 'Резной');
}

function humanizeForm(form, hasCalc) {
  const f = String(form || '').toLowerCase();
  if (hasCalc || f.includes('calc')) return 'Калькулятор';
  if (f.includes('measure') || f.includes('замер')) return 'Запись на замер';
  if (f.includes('call') || f.includes('звонок')) return 'Обратный звонок';
  if (f.includes('gift') || f.includes('подарок') || f.includes('cta')) return 'Форма с подарком';
  if (f.includes('order') || f.includes('каталог')) return 'Заявка из каталога';
  return form || 'Заявка с сайта';
}

function buildClientMessage({ name, cityLabel, calc, gift, slot }) {
  const hi = name ? `${name}, добрый день!` : 'Добрый день!';
  const intro = `${hi} Это «Всем-Потолок» (${cityLabel}).`;
  if (calc) {
    return [
      intro,
      `Получили ваш расчёт с сайта: ${calc}.`,
      '',
      'Привезём образцы полотен и светильников на бесплатный замер и посчитаем точную смету с фиксацией цены в договоре.',
      'Подскажите, когда удобнее замер — сегодня или завтра?'
    ].join('\n');
  }
  const extra = gift ? ` и закрепили подарок (${gift})` : '';
  const when = slot ? ` Вы указали удобное время: ${slot}.` : '';
  return [
    intro,
    `Получили вашу заявку на бесплатный замер${extra}.${when}`,
    '',
    'Наберём вам в ближайшие 5 минут. Если сейчас неудобно говорить — просто напишите сюда, в какой день и время лучше подъехать.'
  ].join('\n');
}

async function sendGreenApiWhatsApp(phoneDigits, message) {
  if (!GREEN_API_ID || !GREEN_API_TOKEN || phoneDigits.length < 11) {
    return { configured: false, ok: false };
  }
  try {
    const url = `${GREEN_API_URL}/waInstance${GREEN_API_ID}/sendMessage/${GREEN_API_TOKEN}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId: `${phoneDigits}@c.us`, message })
    });
    const data = await res.json().catch(() => ({}));
    return { configured: true, ok: res.ok && !!data.idMessage, status: res.status, data };
  } catch (err) {
    return { configured: true, ok: false, error: err.message };
  }
}

function buildInitialKeyboard(phoneDigits, tsMin, cityCode, callBaseUrl, clientMsg) {
  const rows = [];
  if (phoneDigits.length >= 11) {
    const enc = encodeURIComponent(clientMsg || '');
    rows.push([
      { text: '📞 Позвонить', url: `${callBaseUrl}?call=${phoneDigits}` }
    ]);
    rows.push([
      { text: '💬 WhatsApp', url: `https://wa.me/${phoneDigits}?text=${enc}` },
      { text: '✈️ Telegram', url: `https://t.me/+${phoneDigits}?text=${enc}` }
    ]);
  }
  rows.push([
    { text: '📏 Замер', callback_data: `st:measured:${tsMin}:${cityCode}` },
    { text: '🗑 Отказ', callback_data: `st:rejected:${tsMin}:${cityCode}` }
  ]);
  return { inline_keyboard: rows };
}

function extractUrlRows(replyMarkup) {
  const rows = replyMarkup && replyMarkup.inline_keyboard;
  if (!Array.isArray(rows) || !rows.length) return [];
  return rows.filter((row) => Array.isArray(row) && row.some((b) => b && b.url));
}

function buildStatusKeyboard(status, tsMin, cityCode, urlRows) {
  const rows = [...(urlRows || [])];

  if (status === 'measured' || status === 'rejected') {
    rows.push([
      { text: '↩️ Вернуть в новые', callback_data: `st:reset:${tsMin}:${cityCode}` }
    ]);
  } else {
    rows.push([
      { text: '📏 Замер', callback_data: `st:measured:${tsMin}:${cityCode}` },
      { text: '🗑 Отказ', callback_data: `st:rejected:${tsMin}:${cityCode}` }
    ]);
  }

  return { inline_keyboard: rows };
}

async function tgCall(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

function readBody(req, maxBytes = 1e6) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > maxBytes) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS'
  });
  res.end(JSON.stringify(obj));
}

async function handleLead(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    });
    res.end();
    return;
  }
  if (req.method === 'GET') {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const digits = normalizePhoneDigits(urlObj.searchParams.get('call'));
    if (digits.length >= 11) {
      const tel = '+' + digits;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Звонок ${tel}</title><meta http-equiv="refresh" content="0;url=tel:${tel}"><style>body{font-family:system-ui,sans-serif;background:#062619;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;text-align:center}.btn{display:inline-block;margin-top:16px;background:#FFD600;color:#062619;text-decoration:none;padding:16px 28px;border-radius:99px;font-weight:800;font-size:18px}</style></head><body><div><h2>${tel}</h2><a class="btn" href="tel:${tel}">📞 Позвонить</a></div><script>location.href='tel:${tel}';</script></body></html>`);
      return;
    }
    sendJson(res, 405, { status: 'error', message: 'Method Not Allowed' });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { status: 'error', message: 'Method Not Allowed' });
    return;
  }

  let rawBody = '';
  try { rawBody = await readBody(req); } catch (e) {
    sendJson(res, 413, { status: 'error', message: 'Payload too large' });
    return;
  }

  let d = {};
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (rawBody.trim()) {
    if (ct.includes('application/x-www-form-urlencoded') && !rawBody.trim().startsWith('{')) {
      for (const [k, v] of new URLSearchParams(rawBody).entries()) d[k] = v;
    } else {
      try { d = JSON.parse(rawBody); } catch {
        for (const [k, v] of new URLSearchParams(rawBody).entries()) d[k] = v;
      }
    }
  }
  if (!d || typeof d !== 'object') d = {};
  const clean = (v) => (typeof v === 'string' ? v.trim() : (v != null ? String(v).trim() : ''));

  if (clean(d.company_url)) {
    sendJson(res, 200, { status: 'ok' });
    return;
  }

  const name = clean(d.name);
  const phone = clean(d.phone);
  const gift = clean(d.gift);
  const slot = clean(d.slot);
  const calc = humanizeCalc(clean(d.calc));
  const lightScheme = clean(d.light_scheme);
  const comment = clean(d.comment || d.message);
  const time = clean(d.time);
  const contactVia = clean(d.contact_via);
  const interest = clean(d.interest || d.product);
  const form = clean(d.form || d.form_type);
  const page = clean(d.page);
  const rawCity = clean(d.city).toLowerCase();
  const isPenza = rawCity === 'penza' || rawCity === 'пенза' || page.startsWith('/penza');
  const cityCode = isPenza ? 'p' : 'k';

  if (!phone && !name && !calc && !comment && !lightScheme) {
    sendJson(res, 400, { status: 'error', message: 'Empty lead payload' });
    return;
  }

  const now = new Date();
  const tsMin = Math.floor(now.getTime() / 60000);
  const leadNum = String(now.getTime()).slice(-4);
  const mskTime = formatMskTime(now);
  const sourceLabel = humanizeForm(form, !!calc);
  const phoneDigits = normalizePhoneDigits(phone);

  const headerLine = isPenza
    ? `🔴 <b>НОВАЯ ЗАЯВКА · Пенза</b>  <code>#${leadNum}</code>`
    : `🟢 <b>НОВАЯ ЗАЯВКА · Казань</b>  <code>#${leadNum}</code>`;

  const lines = [headerLine, `⏱ ${mskTime} · ${esc(sourceLabel)}`, ''];

  const clientParts = [];
  if (name) clientParts.push(`<b>${esc(name)}</b>`);
  if (phone) clientParts.push(`<code>${esc(phone)}</code>`);
  if (clientParts.length) lines.push('👤 ' + clientParts.join(' — '));

  const details = [];
  if (interest && (!calc || !calc.includes(interest))) details.push(`<b>Вариант:</b> ${esc(interest)}`);
  if (calc) details.push(`<b>Смета:</b> ${esc(calc)}`);
  if (gift) details.push(`<b>Подарок:</b> ${esc(gift)}`);
  if (slot) details.push(`<b>Удобно:</b> ${esc(slot)}`);
  if (time && time !== slot) details.push(`<b>Время:</b> ${esc(time)}`);
  if (lightScheme) details.push(`<b>Схема света:</b> ${esc(lightScheme)}`);
  if (contactVia) details.push(`<b>Ответить:</b> ${esc(contactVia)}`);
  if (comment) details.push(`<b>Комментарий:</b> ${esc(comment)}`);

  if (details.length) lines.push('<blockquote>' + details.join('\n') + '</blockquote>');
  if (page && page !== '/' && page !== '/penza/') lines.push(`<i>Страница: ${esc(page)}</i>`);

  const cityLabel = isPenza ? 'Пенза' : 'Казань';
  const clientMsg = buildClientMessage({ name, cityLabel, calc, gift, slot });
  const waRes = await sendGreenApiWhatsApp(phoneDigits, clientMsg);
  if (waRes.configured) {
    lines.push(waRes.ok
      ? '✉️ <i>Авто-WhatsApp клиенту: отправлено ✓</i>'
      : '✉️ <i>Авто-WhatsApp: не отправлено (лимит или нет WA) — напишите кнопкой ниже</i>');
  }

  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const callBaseUrl = `https://${host}/api/lead`;

  crmLeads.unshift({
    id: 'lead_' + leadNum + '_' + tsMin,
    createdAt: now.getTime(),
    time: mskTime,
    client: name || 'Клиент с сайта',
    phone: phone || '',
    city: cityLabel,
    source: sourceLabel,
    calc: calc || '',
    note: [calc, interest, gift ? `Подарок: ${gift}` : '', slot ? `Удобно: ${slot}` : '', comment].filter(Boolean).join(' · ') || 'Заявка с сайта'
  });
  if (crmLeads.length > CRM_LEADS_LIMIT) crmLeads.length = CRM_LEADS_LIMIT;
  persistCrmLeads();
  try {
    const tgData = await tgCall('sendMessage', {
      chat_id: CHAT_ID,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: buildInitialKeyboard(phoneDigits, tsMin, cityCode, callBaseUrl, clientMsg)
    });
    sendJson(res, 200, { status: 'ok', telegram: tgData });
  } catch (err) {
    sendJson(res, 500, { status: 'error', message: err.message });
  }
}

async function handleWebhook(req, res, urlObj) {
  if (req.method === 'GET') {
    if (urlObj.searchParams.get('setup') === '1') {
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const webhookUrl = `https://${host}/api/telegram-webhook`;
      const result = await tgCall('setWebhook', {
        url: webhookUrl,
        allowed_updates: ['callback_query']
      });
      sendJson(res, 200, { webhookUrl, result });
      return;
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === 'GET') {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const digits = normalizePhoneDigits(urlObj.searchParams.get('call'));
    if (digits.length >= 11) {
      const tel = '+' + digits;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Звонок ${tel}</title><meta http-equiv="refresh" content="0;url=tel:${tel}"><style>body{font-family:system-ui,sans-serif;background:#062619;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;text-align:center}.btn{display:inline-block;margin-top:16px;background:#FFD600;color:#062619;text-decoration:none;padding:16px 28px;border-radius:99px;font-weight:800;font-size:18px}</style></head><body><div><h2>${tel}</h2><a class="btn" href="tel:${tel}">📞 Позвонить</a></div><script>location.href='tel:${tel}';</script></body></html>`);
      return;
    }
    sendJson(res, 405, { status: 'error', message: 'Method Not Allowed' });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false });
    return;
  }

  let update = {};
  try { update = JSON.parse((await readBody(req)) || '{}'); } catch {
    sendJson(res, 200, { ok: true });
    return;
  }

  const cq = update.callback_query;
  if (!cq || !cq.data || !cq.data.startsWith('st:')) {
    sendJson(res, 200, { ok: true });
    return;
  }

  const parts = cq.data.split(':');
  const action = parts[1];
  const tsMin = parseInt(parts[2], 10) || Math.floor(Date.now() / 60000);
  const cityCode = parts[3] || 'k';
  const attempt = parseInt(parts[4], 10) || 1;
  const cityLabel = cityCode === 'p' ? 'Пенза' : 'Казань';

  const from = cq.from || {};
  const manager = esc([from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || 'Менеджер');
  const nowStr = formatMskTime(new Date());
  const elapsed = formatElapsed(tsMin);

  const msg = cq.message;
  if (!msg || !msg.text) {
    await tgCall('answerCallbackQuery', { callback_query_id: cq.id, text: 'Сообщение не найдено' });
    sendJson(res, 200, { ok: true });
    return;
  }

  const origLines = msg.text.split('\n');
  const idMatch = (origLines[0] || '').match(/#\d+/);
  const idTag = idMatch ? `  <code>${idMatch[0]}</code>` : '';
  const cleanedRest = origLines.slice(1)
    .map((l) => esc(l))
    .filter((l) => !l.startsWith('👨‍💼 '))
    .map((l) => l.replace(/(\+7[\d\s()-]{10,18})/g, '<code>$1</code>'));

  let statusHeader = '';
  let toastText = '';
  if (action === 'called') {
    statusHeader = `✅ <b>ПОЗВОНИЛ(А) · ${cityLabel}</b>${idTag}\n👨‍💼 ${manager} · в ${nowStr} (через ${elapsed})`;
    toastText = 'Отмечено: позвонил ✓';
  } else if (action === 'measured') {
    statusHeader = `📏 <b>ЗАМЕР НАЗНАЧЕН · ${cityLabel}</b>${idTag}\n👨‍💼 ${manager} · в ${nowStr} (через ${elapsed})`;
    toastText = 'Отмечено: замер назначен 📏';
  } else if (action === 'noanswer') {
    statusHeader = `📵 <b>НЕДОЗВОН (${attempt}) · ${cityLabel}</b>${idTag}\n👨‍💼 ${manager} · в ${nowStr}`;
    toastText = `Отмечено: недозвон (${attempt})`;
  } else if (action === 'rejected') {
    statusHeader = `🗑 <b>ОТКАЗ / СПАМ · ${cityLabel}</b>${idTag}\n👨‍💼 ${manager} · в ${nowStr}`;
    toastText = 'Отмечено: отказ';
  } else {
    statusHeader = cityCode === 'p'
      ? `🔴 <b>НОВАЯ ЗАЯВКА · Пенза</b>${idTag}`
      : `🟢 <b>НОВАЯ ЗАЯВКА · Казань</b>${idTag}`;
    toastText = 'Возвращено в новые';
  }

  const urlRows = extractUrlRows(msg.reply_markup);
  const newMarkup = buildStatusKeyboard(action, tsMin, cityCode, urlRows);

  await tgCall('editMessageText', {
    chat_id: msg.chat.id,
    message_id: msg.message_id,
    text: statusHeader + '\n' + cleanedRest.join('\n'),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: newMarkup
  });

  await tgCall('answerCallbackQuery', {
    callback_query_id: cq.id,
    text: toastText
  });

  sendJson(res, 200, { ok: true });
}

function serveStatic(req, res, pathname) {
  let rel = pathname;
  try { rel = decodeURIComponent(pathname); } catch {}
  if (rel.includes('\0')) { res.writeHead(400); res.end(); return; }

  let filePath = path.resolve(SITE_ROOT, '.' + rel);
  if (!filePath.startsWith(SITE_ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  } else if (!fs.existsSync(filePath) && !path.extname(filePath)) {
    const idx = path.join(filePath, 'index.html');
    if (fs.existsSync(idx)) filePath = idx;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      const notFound = path.join(SITE_ROOT, '404.html');
      fs.readFile(notFound, (e404, c404) => {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(e404 ? 'Not Found' : c404);
      });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isAsset = ['.woff2', '.woff', '.webp', '.png', '.jpg', '.jpeg', '.svg', '.ico'].includes(ext);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': isAsset ? 'public, max-age=2592000' : 'no-cache, no-store, must-revalidate'
    });
    res.end(content);
  });
}

async function handleVatsWebhook(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, message: 'Method Not Allowed' });
    return;
  }
  let rawBody = '';
  try { rawBody = await readBody(req); } catch {
    sendJson(res, 413, { ok: false, message: 'Payload too large' });
    return;
  }
  const d = parseFormOrJson(rawBody, req.headers['content-type']);
  const clean = (v) => (v == null ? '' : String(v).trim());

  const incomingToken = clean(d.crm_token || d.token || req.headers['x-vats-token']);
  if (VATS_CRM_TOKEN && incomingToken !== VATS_CRM_TOKEN) {
    sendJson(res, 403, { ok: false, message: 'Invalid crm_token' });
    return;
  }

  const cmd = clean(d.cmd || 'history').toLowerCase();
  const phoneDigits = normalizePhoneDigits(clean(d.phone || d.client || d.from));
  const phonePretty = formatPhonePretty(phoneDigits) || clean(d.phone);

  // Запрос имени контакта от ВАТС Летай при входящем звонке
  if (cmd === 'contact') {
    const found = crmLeads.find((l) => normalizePhoneDigits(l.phone) === phoneDigits);
    sendJson(res, 200, {
      contact_name: found ? found.client : '',
      responsible: VATS_DEFAULT_USER || ''
    });
    return;
  }

  // События звонка в реальном времени (INCOMING / ACCEPTED / COMPLETED / CANCELLED)
  if (cmd === 'event') {
    sendJson(res, 200, { ok: true, received: 'event', callid: clean(d.callid) });
    return;
  }

  // История завершённого звонка + ссылка на аудиозапись (cmd=history)
  const rawStatus = clean(d.status || 'Success');
  const isMissed = /miss|cancel|busy|noanswer|notavailable/i.test(rawStatus) || Number(d.duration || 0) === 0;
  const dir = /out/i.test(clean(d.type)) ? 'out' : 'in';
  const callRec = {
    id: clean(d.callid) || ('call_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
    at: Date.now(),
    time: formatMskTime(new Date()),
    phone: phonePretty,
    phoneDigits,
    dir,
    status: isMissed ? 'missed' : 'answered',
    rawStatus,
    duration: Math.max(0, parseInt(d.duration, 10) || 0),
    user: clean(d.user || d.ext || VATS_DEFAULT_USER || 'АТС'),
    link: clean(d.link || d.record_url || ''),
    diversion: clean(d.diversion || '')
  };

  const idx = vatsCalls.findIndex((c) => c.id === callRec.id);
  if (idx >= 0) vatsCalls[idx] = { ...vatsCalls[idx], ...callRec };
  else vatsCalls.unshift(callRec);
  if (vatsCalls.length > VATS_CALLS_LIMIT) vatsCalls.length = VATS_CALLS_LIMIT;
  persistVatsCalls();
  if (callRec.link) archiveRecording(callRec.id, callRec.link);

  // Автосоздание лида в CRM по входящему/пропущенному звонку с нового номера
  if (dir === 'in' && phoneDigits.length >= 10 && !crmLeads.some((l) => normalizePhoneDigits(l.phone) === phoneDigits)) {
    crmLeads.unshift({
      id: 'calllead_' + callRec.id,
      createdAt: callRec.at,
      time: callRec.time,
      client: isMissed ? 'Пропущенный звонок' : 'Входящий звонок',
      phone: phonePretty,
      city: 'Казань',
      source: 'АТС Летай',
      calc: '',
      note: isMissed ? 'Пропущенный входящий — перезвонить!' : `Входящий звонок (${callRec.duration} сек · ${callRec.user})`
    });
    if (crmLeads.length > CRM_LEADS_LIMIT) crmLeads.length = CRM_LEADS_LIMIT;
  persistCrmLeads();
  }

  // Алерт в Telegram при пропущенном входящем звонке
  if (dir === 'in' && isMissed && phoneDigits.length >= 10) {
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const callBaseUrl = `https://${host}/api/lead`;
    const msg = [
      '📵 <b>ПРОПУЩЕННЫЙ ЗВОНОК · АТС Летай</b>',
      `⏱ ${callRec.time} · Сотрудник: ${esc(callRec.user)}`,
      `📞 <code>${esc(phonePretty)}</code>`
    ].join('\n');
    tgCall('sendMessage', {
      chat_id: CHAT_ID,
      text: msg,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{ text: '📞 Перезвонить', url: `${callBaseUrl}?call=${phoneDigits}` }]] }
    }).catch(() => {});
  }

  sendJson(res, 200, { ok: true, id: callRec.id });
}

async function handleVatsMakeCall(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, message: 'Method Not Allowed' });
    return;
  }
  let rawBody = '';
  try { rawBody = await readBody(req); } catch {
    sendJson(res, 413, { ok: false, message: 'Payload too large' });
    return;
  }
  const d = parseFormOrJson(rawBody, req.headers['content-type']);
  const phoneDigits = normalizePhoneDigits(d.phone);
  const user = String(d.user || VATS_DEFAULT_USER || '').trim();
  if (phoneDigits.length < 10) {
    sendJson(res, 400, { ok: false, message: 'Invalid phone number' });
    return;
  }
  if (!VATS_API_URL || !VATS_API_KEY) {
    sendJson(res, 200, { ok: false, configured: false, fallbackTel: `tel:+${phoneDigits}` });
    return;
  }
  try {
    const body = new URLSearchParams({ cmd: 'makeCall', phone: phoneDigits, user, token: VATS_API_KEY });
    const r = await fetch(VATS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    const text = await r.text();
    let parsed = {};
    try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
    sendJson(res, r.ok ? 200 : 502, { ok: r.ok, configured: true, vats: parsed });
  } catch (err) {
    sendJson(res, 502, { ok: false, configured: true, error: err.message, fallbackTel: `tel:+${phoneDigits}` });
  }
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = urlObj.pathname;

  if (p === '/kazan' || p === '/kazan/' || p.startsWith('/kazan/')) {
    const rest = p.replace(/^\/kazan\/?/, '');
    res.writeHead(301, { Location: '/' + rest });
    res.end();
    return;
  }
  if (p === '/health') {
    sendJson(res, 200, { ok: true });
    return;
  }
  if (p === '/api/lead' || p === '/backend/forms.php') {
    handleLead(req, res);
    return;
  }
  if (p === '/api/auth/me') {
    const u = getSessionUser(req);
    if (!u) { sendJson(res, 401, { ok: false }); return; }
    sendJson(res, 200, { ok: true, user: u });
    return;
  }
  if (p === '/api/auth/login' && req.method === 'POST') {
    readBody(req, 32 * 1024).then((raw) => {
      const d = parseFormOrJson(raw, req.headers['content-type']);
      const digits = normalizePhoneDigits(d.phone);
      const pin = String(d.pin || '').trim();
      const staff = getStaffList();
      const found = staff.find((u) => normalizePhoneDigits(u.phone) === digits);
      if (!found) { sendJson(res, 401, { ok: false, message: 'Номер не найден в списке сотрудников' }); return; }
      if (found.active === false) { sendJson(res, 403, { ok: false, message: 'Доступ заблокирован руководителем' }); return; }
      const expectedPin = String(found.pin || (digits === CRM_ADMIN_PHONE ? CRM_ADMIN_PIN : '1111')).trim();
      if (pin !== expectedPin) { sendJson(res, 401, { ok: false, message: 'Неверный PIN-код' }); return; }
      const tok = crypto.randomBytes(24).toString('hex');
      crmSessions[tok] = { userId: found.id, phoneDigits: digits, role: found.role, name: found.name, createdAt: Date.now() };
      persistSessions();
      found.device = `Вход ${formatMskTime(new Date())}`;
      if (crmState) persistCrmState();
      const isHttps = req.headers['x-forwarded-proto'] === 'https';
      const cookie = `vp_session=${tok}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${isHttps ? '; Secure' : ''}`;
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': cookie });
      res.end(JSON.stringify({ ok: true, user: { id: found.id, name: found.name, phone: found.phone, role: found.role } }));
    }).catch(() => sendJson(res, 400, { ok: false, message: 'Ошибка запроса' }));
    return;
  }
  if (p === '/api/auth/logout' && req.method === 'POST') {
    const tok = parseCookies(req).vp_session;
    if (tok && crmSessions[tok]) { delete crmSessions[tok]; persistSessions(); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': 'vp_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (p === '/api/crm/leads') {
    const u = requireSession(req, res); if (!u) return;
    if (u.role !== 'boss' && u.role !== 'manager') { sendJson(res, 200, { ok: true, leads: [] }); return; }
    sendJson(res, 200, { ok: true, leads: crmLeads });
    return;
  }
  if (p === '/api/crm/state') {
    const u = requireSession(req, res); if (!u) return;
    if (req.method === 'GET') {
      sendJson(res, 200, { ok: true, state: filterStateForUser(crmState, u) });
      return;
    }
    if (req.method === 'POST') {
      readBody(req, 5 * 1024 * 1024).then((raw) => {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && Array.isArray(parsed.visits)) {
            mergeStateForUser(parsed, u);
            sendJson(res, 200, { ok: true });
            return;
          }
        } catch {}
        sendJson(res, 400, { ok: false, message: 'Invalid state payload' });
      }).catch(() => sendJson(res, 413, { ok: false, message: 'Payload too large' }));
      return;
    }
    sendJson(res, 405, { ok: false, message: 'Method Not Allowed' });
    return;
  }
  if (p === '/api/vats/letai') {
    handleVatsWebhook(req, res);
    return;
  }
  if (p === '/api/vats/calls') {
    const u = requireSession(req, res); if (!u) return;
    const filterPhone = normalizePhoneDigits(urlObj.searchParams.get('phone') || '');
    let list = filterPhone ? vatsCalls.filter((c) => c.phoneDigits === filterPhone) : vatsCalls;
    if (u.role === 'installer') list = [];
    else if (u.role === 'measurer') {
      const ownPhones = new Set(((crmState && crmState.visits) || []).filter((v) => v.measurer === u.name).map((v) => normalizePhoneDigits(v.phone)));
      list = list.filter((c) => ownPhones.has(c.phoneDigits));
    }
    sendJson(res, 200, { ok: true, configured: Boolean(VATS_API_URL && VATS_API_KEY), calls: list });
    return;
  }
  if (p === '/api/vats/call') {
    const u = requireSession(req, res); if (!u) return;
    handleVatsMakeCall(req, res);
    return;
  }
  if (p.startsWith('/api/vats/recording/')) {
    const u = requireSession(req, res); if (!u) return;
    const fname = path.basename(p);
    if (!/^[a-zA-Z0-9_-]+\.mp3$/.test(fname)) { res.writeHead(400); res.end(); return; }
    const fp = path.join(VATS_REC_DIR, fname);
    if (!fs.existsSync(fp)) { res.writeHead(404); res.end('Not Found'); return; }
    const stat = fs.statSync(fp);
    res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': stat.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=86400' });
    fs.createReadStream(fp).pipe(res);
    return;
  }
  if (p === '/api/telegram-webhook') {
    handleWebhook(req, res, urlObj);
    return;
  }
  if (p === '/admin') {
    res.writeHead(301, { Location: '/admin/' });
    res.end();
    return;
  }
  if (p === '/zamer-demo' || p === '/zamer-demo/') {
    res.writeHead(302, { Location: '/admin/' });
    res.end();
    return;
  }
  if (p.startsWith('/admin/')) {
    serveStatic(req, res, '/zamer-demo/' + p.slice('/admin/'.length));
    return;
  }
  serveStatic(req, res, p);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Vsem-Potolok server running on http://0.0.0.0:${PORT}`);
});
process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
