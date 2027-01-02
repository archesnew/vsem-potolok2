/* Замер · Всем потолок — кликабельный прототип (логика и прайс по реальным бланкам) */
(() => {
'use strict';

const KEY = 'zamer-proto-v9';
const $view = document.getElementById('view');
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const rub = n => fmt(n) + '\u00a0₽';
const m = (cm, d = 2) => (cm / 100).toFixed(d).replace('.', ',');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fullAddr = v => v.flat ? `${esc(v.addr)}, ${esc(v.flat)}` : esc(v.addr);
const isValidPhone = p => String(p || '').replace(/\D/g, '').length >= 10;
const uid = () => Math.random().toString(36).slice(2, 8);

/* ---------- Прайс (по реальным бланкам замера) ---------- */
const PRICE = {
  material: {
    msd_classic: { t: 'MSD Classic (матовый)', p: 650 },
    bauf:        { t: 'BAUF / MSD Evolution', p: 745 },
    lumfer:      { t: 'LumFer / Премиум', p: 845 },
    pongs:       { t: 'Немецкое полотно Pongs', p: 946 },
    descor:      { t: 'Тканевое полотно Descor', p: 1945 },
  },
  profile: {
    std:    { t: 'Профиль стандартный (в цене)', p: 0 },
    shadow: { t: 'Теневой профиль EuroKraab', p: 1100 },
    float:  { t: 'Парящий профиль с подсветкой', p: 1300 },
  },
  insert: {
    none:  { t: 'Без вставки', p: 0 },
    white: { t: 'Вставка белая', p: 100 },
    black: { t: 'Вставка чёрная', p: 150 },
  },
  cornice: {
    none:     { t: 'Без карниза', p: 0 },
    bp40:     { t: 'БП-40 скрытая ниша (+ гардина)', p: 1300 },
    pk15:     { t: 'ПК-15', p: 2900 },
    pk14:     { t: 'ПК-14', p: 3300 },
    pk14_led: { t: 'ПК-14 с подсветкой', p: 3300 },
  },
  gardina:    { t: 'Гардина (350) + установка (100)', p: 450, u: 'м.п.' },
  pkPlug:     { t: 'Торцевые заглушки ПК-14', p: 1000, u: 'шт' },
  pkLedPack:  { t: 'Подсветка ПК-14 (комплект 5 м + блок + работа)', p: 4800, u: 'шт' },
  trackType: {
    none:     { t: 'Без трека', p: 0 },
    overhead: { t: 'Накладной трек', p: 1940 },
    recessed: { t: 'Встраиваемый трек', p: 4440 },
    magnetic: { t: 'Магнитный трек', p: 7800 },
  },
  lampModel: {
    none:   { t: 'Светильники клиента (без поставки)', p: 0 },
    black:  { t: 'Светильники чёрные', p: 370 },
    ar1283: { t: 'Ар 1283 + лампы', p: 450 },
    ar1273: { t: 'Ар 1273 + лампы', p: 456 },
  },
  film:        { t: 'Укрывная плёнка (по периметру)', p: 80, u: 'м.п.' },
  light:       { t: 'Установка светильника', p: 550, u: 'шт' },
  chand:       { t: 'Установка люстры', p: 550, u: 'шт' },
  pipe:        { t: 'Обход трубы', p: 550, u: 'шт' },
  pipeComplex: { t: 'Сложный обвод трубы', p: 650, u: 'шт' },
  line:        { t: 'Световая линия', p: 4500, u: 'м.п.' },
  corner:      { t: 'Угол сверх 4-х', p: 150, u: 'шт' },
};
const TIERS = [
  { id: 'eco',  t: 'Эконом',       d: 'MSD Classic (650 ₽/м²)', material: 'msd_classic', profile: 'std' },
  { id: 'opt',  t: 'Как замерили', d: 'выбор клиента',          material: null,          profile: null },
  { id: 'prem', t: 'Премиум',      d: 'LumFer + теневой',       material: 'lumfer',      profile: 'shadow' },
];
const REASONS = ['Дорого', 'Сравнивает цены', 'Не устроили сроки', 'Передумал', 'Ремонт не готов', 'Другое'];
const ROOM_NAMES = ['Гостиная', 'Спальня', 'Кухня', 'Детская', 'Коридор', 'Санузел', 'Балкон'];
const PIPE_DIAMS = [22, 27, 32, 40];
const TECH_TAGS = ['Пистолет', 'Керамогранит', 'Гипсокартон', 'Демонтаж', 'Пылесос'];
const MEASURERS = ['Айдар Г.', 'Руслан М.', 'Ильнар С.'];
const ROLES = {
  measurer:  { av: 'АГ', name: 'Айдар Г.', sub: 'замерщик · Казань', home: 'today' },
  manager:   { av: 'АЛ', name: 'Алина Р.', sub: 'менеджер · заявки и дожим', home: 'crm' },
  boss:      { av: 'ДР', name: 'Директор', sub: 'владелец · контроль и закуп', home: 'boss' },
  installer: { av: 'МК', name: 'Марат К.', sub: 'монтажник · бригада 1', home: 'installs' },
};
let activeRole = 'boss';
let authUser = null; // { id, name, phone, role }
let showNewModal = false;
let pipeBrush = 27;
let cornicePreset = 'full'; // 'full' | 1.5 | 2.0 | 2.5 | 3.0
let buySelected = null; // Set<visitId> (null = автовыбор активных договоров)
let boughtSet = new Set();
let crmTab = 'thinking'; // 'thinking' | 'new' | 'all'
let activeDistrict = 'all';
let showStaffModal = false;
let showRoleMenu = false;
let roomTab = 'sketch'; // 'sketch' | 'opts' (на мобильном <1000px)

const CRM_OBJECTIONS = ['Дорого', 'Сравнивает с конкурентами', 'Советуется с супругом(ой)', 'Ещё идёт ремонт'];
const GIFT_PRESETS = ['Монтаж люстры в подарок', 'Укрывная плёнка в подарок', 'Обход 1 трубы в подарок'];
const PSU_LOCS = ['В нише ПК-14/15', 'В электрощите', 'За съёмным светильником'];
const INST_EXTRAS = [
  { title: 'Скрытый керамогранит (сверление)', price: 2500 },
  { title: 'Доп. обход трубы', price: 550 },
  { title: 'Доп. угол на месте', price: 350 },
  { title: 'Ложный выезд / объект не готов', price: 1500 },
];
const ROOM_TEMPLATES = [
  { id: 'rect43', label: 'Прямоугольник 4×3', name: 'Комната', shape: 'rect', dims: { a: 400, b: 300, c: 0, d: 0 } },
  { id: 'lkit', label: 'Кухня Г-образная', name: 'Кухня', shape: 'l', dims: { a: 380, b: 320, c: 110, d: 90 } },
  { id: 'bath', label: 'Санузел (керамогранит)', name: 'Санузел', shape: 'rect', dims: { a: 220, b: 170, c: 0, d: 0 }, tile: true },
  { id: 'bay', label: 'Эркер (5 углов)', name: 'Гостиная (эркер)', shape: 'free', pts: [[140,80],[460,80],[510,210],[390,320],[140,320]] },
];
let sunMode = false;
let vatsState = { configured: false, calls: [] };
let bossCallFilter = 'all';
const normPhone = p => {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('9')) d = '7' + d;
  if (d.length === 11 && d.startsWith('8')) d = '7' + d.slice(1);
  return d;
};
const fmtDur = s => {
  const n = Math.max(0, parseInt(s, 10) || 0);
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};
const DEMO_CALLS = [
  { id: 'dc1', time: '11:42', phone: '+7 900 000-00-03', phoneDigits: '79000000003', dir: 'out', status: 'answered', duration: 148, user: 'Алина Р.', link: '', demo: true },
  { id: 'dc2', time: '10:55', phone: '+7 900 000-00-05', phoneDigits: '79000000005', dir: 'in', status: 'missed', duration: 0, user: 'АТС', link: '', demo: true },
  { id: 'dc3', time: '09:30', phone: '+7 900 000-00-01', phoneDigits: '79000000001', dir: 'in', status: 'answered', duration: 214, user: 'Алина Р.', link: '', demo: true },
];
const allCalls = () => (vatsState.calls && vatsState.calls.length) ? vatsState.calls : DEMO_CALLS;
const callsForPhone = p => {
  const d = normPhone(p);
  return d.length >= 10 ? allCalls().filter(c => c.phoneDigits === d) : [];
};
function renderCallRow(c, showPhone = false) {
  const dirLbl = c.status === 'missed' ? 'Пропущенный' : c.dir === 'out' ? 'Исходящий' : 'Входящий';
  const dirCls = c.status === 'missed' ? 'chip--r' : c.dir === 'out' ? 'chip--g' : 'chip--y';
  return `<div class="call-row">
    <div class="call-meta">
      <span class="num muted">${esc(c.time)}</span>
      <span class="chip ${dirCls}">${dirLbl}</span>
      ${showPhone ? `<b class="num">${esc(c.phone)}</b>` : ''}
      <span>${esc(c.user || 'АТС')}</span>
      ${c.duration ? `<span class="num muted">${fmtDur(c.duration)}</span>` : ''}
    </div>
    <div>${(c.localLink || c.link) ? `<audio class="call-audio" controls preload="none" src="${esc(c.localLink || c.link)}"></audio>` : `<span class="muted" style="font-size:12px">${c.status === 'missed' ? 'нет разговора' : (c.demo ? 'демо · запись появится после подключения Летай' : 'без записи')}</span>`}</div>
  </div>`;
}
function applyPriceOverrides() {
  const ov = S && S.priceOverrides;
  if (!ov) return;
  Object.entries(ov).forEach(([path, val]) => {
    const [g, k] = path.split('.');
    if (k && PRICE[g] && PRICE[g][k]) PRICE[g][k].p = val;
    else if (!k && PRICE[g]) PRICE[g].p = val;
  });
}
function slaInfo(v) {
  if (!v.createdAt) return null;
  const sec = Math.max(0, Math.floor((Date.now() - v.createdAt) / 1000));
  const m = Math.floor(sec / 60), s = sec % 60;
  const cls = sec < 120 ? 'sla-tag--ok' : sec < 300 ? 'sla-tag--warn' : 'sla-tag--bad';
  return { txt: `SLA ${m}:${String(s).padStart(2, '0')}`, cls };
}
function buildFollowupText(v, tplKey) {
  const sum = v.rooms.length ? rub(visitTotal(v)) : 'по смете';
  const name = (v.client || 'Добрый день').split(' ')[0];
  if (tplKey === '24h') return `${name}, добрый день! Это «Всем потолок». Удалось посмотреть смету по адресу ${v.addr} (${sum})? Подскажите, остались ли вопросы по материалам или свету?`;
  if (tplKey === 'comp') return `${name}, добрый день! Если сравниваете расчёты — скиньте смету конкурента, проверим, учли ли там все углы, алюминиевый профиль и обход труб, и сделаем честный перерасчёт.`;
  if (tplKey === 'budget') return `${name}, добрый день! Можем пересчитать ваш замер (${v.addr}) под более комфортный бюджет без повторного выезда: заменим часть опций, сохранив гарантию 15 лет на полотно.`;
  return `${name}, добрый день! Освободилась бригада в районе ${v.district || 'вашего ЖК'} на ближайшие дни — если зафиксируем монтаж сегодня, закрепим цену и подарок (установка люстры).`;
}

function calcCrewPay(v) {
  const area = visitArea(v);
  const perim = v.rooms.reduce((s, r) => s + roomCalc(r).perim, 0);
  const shadowPerim = v.rooms.filter(r => r.profile === 'shadow').reduce((s, r) => s + roomCalc(r).perim, 0);
  const stdPerim = Math.max(0, perim - shadowPerim);
  const lights = visitTotalLights(v);
  const cornM = v.rooms.reduce((s, r) => s + (r.cornices || []).reduce((a, c) => a + (c.len || 0), 0), 0);
  const tags = v.techTags || [];
  const hasTile = tags.includes('Керамогранит');
  const hasHigh = tags.some(t => /высот|3\s*м/i.test(t));
  const baseCanvas = Math.round(area * 180);
  const baseProfile = Math.round(stdPerim * 110 + shadowPerim * 520);
  const tileBonus = hasTile ? Math.round(baseProfile * 0.5) : 0;
  const baseLights = lights * 220 + Math.round(cornM * 450);
  const instExtraBonus = (v.instExtras || []).filter(x => x.status === 'approved').reduce((s, x) => s + (x.price || 0), 0);
  let total = baseCanvas + baseProfile + tileBonus + baseLights + instExtraBonus;
  const highBonus = hasHigh ? Math.round(total * 0.1) : 0;
  total += highBonus;
  return { area, perim, shadowPerim, lights, cornM, hasTile, hasHigh, baseCanvas, baseProfile, tileBonus, baseLights, instExtraBonus, highBonus, total };
}

function diagCheck(r, dg) {
  const p = poly(r);
  if (!dg || !p || p.length < 4) return null;
  const [i, j] = dg.k.split('-').map(Number);
  if (isNaN(i) || isNaN(j) || !p[i] || !p[j]) return null;
  const ideal = Math.round(Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]));
  const val = Number(dg.val);
  if (!val) return null;
  const diff = Math.abs(val - ideal);
  if (diff > 25) return { min: Math.max(20, ideal - 25), max: ideal + 25, ideal, diff };
  return null;
}

/* ---------- Демо-данные ---------- */
function seed() {
  return {
    staff: [
      { id: 'boss0', name: 'Директор', phone: '+7 987 402-35-45', role: 'boss', pin: '2026', active: true, device: 'Администратор' },
      { id: 'u1', name: 'Айдар Г.', phone: '+7 917 000-11-01', role: 'measurer', pin: '1111', active: true, device: 'iPad Air · активен 5 мин назад' },
      { id: 'u2', name: 'Руслан М.', phone: '+7 917 000-11-02', role: 'measurer', pin: '2222', active: true, device: 'Samsung Tab S9 · активен 18 мин назад' },
      { id: 'u3', name: 'Ильнар С.', phone: '+7 917 000-11-03', role: 'measurer', pin: '3333', active: true, device: 'Xiaomi Pad · активен 2 ч назад' },
      { id: 'u4', name: 'Алина Р.', phone: '+7 917 000-22-01', role: 'manager', pin: '4444', active: true, device: 'Chrome Windows · онлайн' },
      { id: 'u5', name: 'Марат К.', phone: '+7 917 000-33-01', role: 'installer', pin: '5555', active: true, device: 'iPhone 14 · активен 40 мин назад' },
    ],
    visits: [
      { id: 'v1', time: '10:00', measurer: 'Айдар Г.', addr: 'ул. Адоратского, 46', flat: 'кв. 229', district: 'Ново-Савиновский', client: 'Татьяна Леонидовна', phone: '+7 900 000-00-01', source: 'Сайт · калькулятор', note: '3 комнаты, карнизы ПК-15 и ПК-14, трубы отопления',
        status: 'done', checkin: { at: Date.now() - 2.9 * 3600e3, dist: 24 }, checkout: { at: Date.now() - 2.0 * 3600e3 }, outcome: 'contract', reason: null, prepay: 15000, tier: 'opt', discount: 0, installed: false,
        techTags: ['Пистолет'], lampModel: 'ar1273', extras: [],
        rooms: [
          { id: 'r1', name: 'Гостиная', shape: 'rect', dims: { a: 553, b: 308, c: 0, d: 0 }, pts: [], closed: false, diags: {}, lights: [[135,80],[415,80],[135,230],[415,230]], lightLines: [], chandeliers: [[275,154]], chand: 1, trackType: 'none', track: 0, cornices: [{ id: 'c1', type: 'pk15', len: 3.1, edge: 0, autoLen: false, plugs: 0, ledPacks: 0 }], insert: 'none', film: false, pipes: [27, 40], pipePts: [{x:525,y:35,d:27},{x:525,y:275,d:40}], complexPipes: 0, material: 'lumfer', profile: 'std', photos: 3, videos: 1 },
          { id: 'r2', name: 'Кухня', shape: 'rect', dims: { a: 320, b: 315, c: 0, d: 0 }, pts: [], closed: false, diags: {}, lights: [[80,80],[160,80],[240,80],[80,230],[160,230],[240,230]], lightLines: [], chandeliers: [], chand: 0, trackType: 'none', track: 0, cornices: [{ id: 'c2', type: 'pk14', len: 3.2, edge: 0, autoLen: true, plugs: 2, ledPacks: 0 }], insert: 'none', film: false, pipes: [22, 27], pipePts: [{x:295,y:35,d:22},{x:295,y:285,d:27}], complexPipes: 0, material: 'lumfer', profile: 'std', photos: 2, videos: 0 },
        ] },
      { id: 'v2', time: '12:30', measurer: 'Айдар Г.', addr: 'ул. Баки Урманче, 12', flat: 'кв. 74', district: 'ЖК «Солнечный город»', client: 'Эльдар Альбертович', phone: '+7 900 000-00-02', source: 'Сайт · заявка', note: 'Монтаж на пистолет. Чёрная вставка и чёрные светильники',
        status: 'on_site', checkin: { at: Date.now() - 18 * 60e3, dist: 38 }, checkout: null, outcome: null, reason: null, prepay: 0, tier: 'opt', discount: 0, installed: false,
        techTags: ['Пистолет'], lampModel: 'black', extras: [{ id: 'e1', title: 'Поменять люстру на кухне', price: 1500 }],
        rooms: [
          { id: 'r3', name: 'Кухня-гостиная', shape: 'l', dims: { a: 433, b: 376, c: 64, d: 106 }, pts: [], closed: false, diags: {}, lights: [[90,90],[215,90],[340,90],[215,260]], lightLines: [], chandeliers: [[215,175]], chand: 1, trackType: 'none', track: 0, cornices: [{ id: 'c3', type: 'bp40', len: 4.3, edge: 0, autoLen: true, plugs: 0, ledPacks: 0 }], insert: 'black', film: true, pipes: [27], pipePts: [{x:405,y:35,d:27}], complexPipes: 0, material: 'bauf', profile: 'std', photos: 0, videos: 0 },
          { id: 'r4', name: 'Коридор (сложные углы)', shape: 'free', dims: { a: 400, b: 300, c: 0, d: 0 }, pts: [[180,90],[460,90],[490,260],[310,330],[150,280]], closed: true, diags: { '0-2': 352, '0-3': 273 }, lights: [[280,170],[390,190]], lightLines: [], chandeliers: [], chand: 0, trackType: 'none', track: 0, cornices: [], insert: 'black', film: false, pipes: [], pipePts: [], complexPipes: 0, material: 'bauf', profile: 'std', photos: 0, videos: 0 },
        ] },
      { id: 'v3', time: '15:00', measurer: 'Руслан М.', addr: 'ул. Чистопольская, 48', flat: 'кв. 101', district: 'Ново-Савиновский', client: 'Жанна Эдуардовна', phone: '+7 900 000-00-03', source: 'Звонок', note: 'Комната 305×405, БП-40, укрывная плёнка',
        status: 'done', checkin: { at: Date.now() - 5.2 * 3600e3, dist: 19 }, checkout: { at: Date.now() - 4.6 * 3600e3 }, outcome: 'thinking', reason: null, callbackAt: 'Сегодня 17:00', mgrNote: 'Советуется с мужем, просила скинуть КП в WhatsApp', prepay: 0, tier: 'opt', discount: 0, installed: false,
        techTags: [], lampModel: 'black', extras: [],
        rooms: [
          { id: 'r5', name: 'Спальня', shape: 'rect', dims: { a: 405, b: 305, c: 0, d: 0 }, pts: [], closed: false, diags: {}, lights: [[100,80],[300,80],[100,220],[300,220]], lightLines: [], chandeliers: [], chand: 0, trackType: 'none', track: 0, cornices: [{ id: 'c5', type: 'bp40', len: 3.0, edge: 0, autoLen: false, plugs: 0, ledPacks: 0 }], insert: 'white', film: true, pipes: [], pipePts: [], complexPipes: 0, material: 'msd_classic', profile: 'std', photos: 2, videos: 0 },
        ] },
      { id: 'v4', time: '17:30', measurer: 'Айдар Г.', addr: 'ул. Патриса Лумумбы, 54', flat: 'кв. 14', district: 'Советский', client: 'Наталья Геннадьевна', phone: '+7 900 000-00-04', source: 'Сайт · квиз', note: 'Санузел 3,2 м², чёрная вставка, Ар 1283 + лампы',
        status: 'planned', checkin: null, checkout: null, outcome: null, reason: null, callbackAt: '', mgrNote: '', prepay: 0, tier: 'opt', discount: 0, installed: false,
        techTags: ['Керамогранит'], lampModel: 'ar1283', extras: [], rooms: [] },
      { id: 'v5', time: '11:00', measurer: 'Ильнар С.', addr: 'ул. Гвардейская, 33', flat: 'кв. 58', district: 'Советский', client: 'Ренат', phone: '+7 900 000-00-05', source: 'Авито', note: 'Зал + детская, хочет сравнить со знакомым',
        status: 'done', checkin: { at: Date.now() - 26 * 3600e3, dist: 15 }, checkout: { at: Date.now() - 25.3 * 3600e3 }, outcome: 'thinking', reason: null, callbackAt: 'Завтра 11:00', mgrNote: 'Можно дать скидку 5% на объём', prepay: 0, tier: 'opt', discount: 0, installed: false,
        techTags: ['Пистолет'], lampModel: 'ar1283', extras: [],
        rooms: [
          { id: 'r6', name: 'Гостиная', shape: 'rect', dims: { a: 520, b: 340, c: 0, d: 0 }, pts: [], closed: false, diags: {}, lights: [[130,85],[260,85],[390,85],[130,255],[260,255],[390,255]], lightLines: [], chandeliers: [[260,170]], chand: 1, trackType: 'none', track: 0, cornices: [{ id: 'c6', type: 'pk15', len: 3.4, edge: 1, autoLen: true, plugs: 0, ledPacks: 0 }], insert: 'none', film: false, pipes: [27], pipePts: [{x:495,y:35,d:27}], complexPipes: 0, material: 'bauf', profile: 'std', photos: 2, videos: 0 },
        ] },
    ],
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { S = seed(); }
applyPriceOverrides();
let syncTimer;
const save = () => {
  localStorage.setItem(KEY, JSON.stringify(S));
  updateSyncUI();
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    fetch('/api/crm/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(S)
    }).catch(() => {});
  }, 400);
};
function updateSyncUI() {
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncText');
  const btn = document.getElementById('sunToggle');
  if (dot) dot.style.background = navigator.onLine ? '#4ADE80' : '#FFD600';
  if (txt) txt.textContent = (navigator.onLine ? 'Локально · онлайн' : 'Офлайн-режим') + (sunMode ? ' · Солнце: вкл' : ' · Солнце: выкл');
  if (btn) btn.setAttribute('aria-pressed', String(sunMode));
  document.body.classList.toggle('is-sun', sunMode);
}
const V = id => S.visits.find(v => v.id === id);

/* ---------- Геометрия и диагонали ---------- */
function poly(r) {
  const { a, b, c, d, c2, d2 } = r.dims;
  if (r.shape === 'rect') {
    const bot = (r.linkParallel === false && c2) ? c2 : a;
    const left = (r.linkParallel === false && d2) ? d2 : b;
    return [[0,0],[a,0],[bot,b],[0,left]];
  }
  if (r.shape === 'l') {
    let pts = [[0,0],[a,0],[a,b-d],[a-c,b-d],[a-c,b],[0,b]];
    const rot = ((r.rot || 0) % 4 + 4) % 4;
    for (let k = 0; k < rot; k++) {
      const maxY = Math.max(...pts.map(p => p[1]));
      pts = pts.map(([x, y]) => [maxY - y, x]);
    }
    return pts;
  }
  return r.pts;
}
function edgeLen(r, idx) {
  const p = poly(r);
  const a = p[idx], b = p[(idx + 1) % p.length];
  return a && b ? Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])) : 0;
}
function syncCornices(r) {
  (r.cornices || []).forEach(cn => {
    if (cn.edge != null && cn.autoLen !== false && cn.edge < poly(r).length) {
      cn.len = Math.max(0.5, Math.round(edgeLen(r, cn.edge) / 10) / 10);
      if (cn.type === 'pk14_led') cn.ledPacks = Math.max(1, Math.ceil(cn.len / 5));
    }
  });
}
function applyEdgeLen(r, idx, val) {
  val = Math.max(10, Math.min(3000, val));
  const link = r.linkParallel !== false;
  if (r.shape === 'rect') {
    if (link) {
      if (idx === 0 || idx === 2) { r.dims.a = val; r.dims.c2 = val; }
      else { r.dims.b = val; r.dims.d2 = val; }
    } else {
      if (idx === 0) r.dims.a = val;
      if (idx === 1) r.dims.b = val;
      if (idx === 2) r.dims.c2 = val;
      if (idx === 3) r.dims.d2 = val;
      if (r.dims.a !== (r.dims.c2 || r.dims.a) || r.dims.b !== (r.dims.d2 || r.dims.b)) r.showDiags = true;
    }
  } else if (r.shape === 'l') {
    const a = r.dims.a, b = r.dims.b;
    if (idx === 0) { r.dims.a = val; r.dims.c = Math.min(r.dims.c, val - 10); }
    else if (idx === 1) { r.dims.d = Math.max(10, Math.min(b - 10, b - val)); }
    else if (idx === 2) { r.dims.c = Math.max(10, Math.min(a - 10, val)); }
    else if (idx === 3) { r.dims.d = Math.max(10, Math.min(b - 10, val)); }
    else if (idx === 4) { r.dims.c = Math.max(10, Math.min(a - 10, a - val)); }
    else if (idx === 5) { r.dims.b = val; r.dims.d = Math.min(r.dims.d, val - 10); }
  } else if (r.shape === 'free' && r.pts.length >= 2) {
    const p1 = r.pts[idx], j = (idx + 1) % r.pts.length, p2 = r.pts[j];
    const cur = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const dx = (p2[0] - p1[0]) / cur * val, dy = (p2[1] - p1[1]) / cur * val;
    r.pts[j] = [Math.round(p1[0] + dx), Math.round(p1[1] + dy)];
  }
  r.lights = r.lights.filter(l => inside(l, poly(r)));
  syncCornices(r);
}
function fillLightGrid(r, cols, rows) {
  const p = poly(r);
  if (!closed(r) || p.length < 3) return;
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const res = [];
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const x = Math.round(minX + (maxX - minX) * (ix + 0.5) / cols);
      const y = Math.round(minY + (maxY - minY) * (iy + 0.5) / rows);
      if (inside([x, y], p)) res.push([x, y]);
    }
  }
  r.lights = res;
}
function lightLinePresets(r) {
  const p = poly(r);
  if (!closed(r) || p.length < 3) return [];
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = x1 - x0, H = y1 - y0, cx = Math.round((x0 + x1) / 2), cy = Math.round((y0 + y1) / 2);
  const rd = v => Math.round(v / 10) * 10;
  const mx = rd(Math.min(70, Math.max(30, W * 0.18))), my = rd(Math.min(70, Math.max(30, H * 0.18)));
  const horiz = W >= H;
  const keepInside = segs => segs.filter(([a, b, c, d]) => {
    const ok1 = inside([(a + c) / 2, (b + d) / 2], p);
    const ok2 = inside([a + (c - a) * 0.2, b + (d - b) * 0.2], p) && inside([a + (c - a) * 0.8, b + (d - b) * 0.8], p);
    return ok1 && ok2 && Math.hypot(c - a, d - b) >= 40;
  });

  const oneLine = horiz ? [[x0 + mx, cy, x1 - mx, cy]] : [[cx, y0 + my, cx, y1 - my]];
  const twoPar = horiz
    ? [[x0 + mx, rd(y0 + H * 0.3), x1 - mx, rd(y0 + H * 0.3)], [x0 + mx, rd(y0 + H * 0.7), x1 - mx, rd(y0 + H * 0.7)]]
    : [[rd(x0 + W * 0.3), y0 + my, rd(x0 + W * 0.3), y1 - my], [rd(x0 + W * 0.7), y0 + my, rd(x0 + W * 0.7), y1 - my]];
  const frame = [
    [x0 + mx, y0 + my, x1 - mx, y0 + my],
    [x1 - mx, y0 + my, x1 - mx, y1 - my],
    [x1 - mx, y1 - my, x0 + mx, y1 - my],
    [x0 + mx, y1 - my, x0 + mx, y0 + my],
  ];
  const uShape = [
    [x0 + mx, y0 + my, x1 - mx, y0 + my],
    [x0 + mx, y0 + my, x0 + mx, y1 - my],
    [x0 + mx, y1 - my, x1 - mx, y1 - my],
  ];
  const lShape = [
    [x0 + mx, y0 + my, x1 - mx, y0 + my],
    [x0 + mx, y0 + my, x0 + mx, y1 - my],
  ];
  const cross = [
    [x0 + mx, cy, x1 - mx, cy],
    [cx, y0 + my, cx, y1 - my],
  ];
  const geo = horiz
    ? [[x0 + mx, rd(y0 + H * 0.32), rd(x0 + W * 0.72), rd(y0 + H * 0.32)], [rd(x0 + W * 0.28), rd(y0 + H * 0.68), x1 - mx, rd(y0 + H * 0.68)]]
    : [[rd(x0 + W * 0.32), y0 + my, rd(x0 + W * 0.32), rd(y0 + H * 0.72)], [rd(x0 + W * 0.68), rd(y0 + H * 0.28), rd(x0 + W * 0.68), y1 - my]];

  let list = [
    { id: 'par2', name: '2 параллельные', lines: keepInside(twoPar) },
    { id: 'frame', name: 'Контур (рамка)', lines: keepInside(frame) },
    { id: 'u', name: 'П-образная (под карниз)', lines: keepInside(uShape) },
    { id: 'l', name: 'Г-образная (угол)', lines: keepInside(lShape) },
    { id: 'cross', name: 'Пересечение', lines: keepInside(cross) },
    { id: 'geo', name: 'Геометрия (смещение)', lines: keepInside(geo) },
    { id: 'one', name: '1 линия по центру', lines: keepInside(oneLine) },
  ].filter(x => x.lines.length > 0);

  // подбираем оптимальный первый вариант под форму и размер комнаты
  const narrow = Math.min(W, H) < 210;
  const pickFirst = id => {
    const i = list.findIndex(x => x.id === id);
    if (i > 0) list.unshift(list.splice(i, 1)[0]);
  };
  if (narrow) pickFirst('one');
  else if (r.shape === 'l') pickFirst('l');
  else if (roomCalc(r).area < 12) pickFirst('frame');
  return list;
}
const closed = r => r.shape !== 'free' || r.closed;
function area(p) { let s = 0; for (let i = 0; i < p.length; i++) { const [x1,y1] = p[i], [x2,y2] = p[(i+1)%p.length]; s += x1*y2 - x2*y1; } return Math.abs(s) / 2 / 1e4; }
function perim(p, isClosed = true) { let s = 0; const n = isClosed ? p.length : p.length - 1; for (let i = 0; i < n; i++) { const [x1,y1] = p[i], [x2,y2] = p[(i+1)%p.length]; s += Math.hypot(x2-x1, y2-y1); } return s / 100; }
function inside(pt, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi,yi] = p[i], [xj,yj] = p[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj-xi)*(pt[1]-yi)/(yj-yi)+xi) c = !c; } return c; }
function roomDiagonals(r) {
  const p = poly(r);
  if (!closed(r) || p.length < 4) return [];
  if (r.shape !== 'free' && !r.showDiags) return [];
  const out = [];
  for (let i = 2; i <= p.length - 2; i++) {
    const k = `0-${i}`;
    const autoLen = Math.round(Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]));
    const val = r.diags && r.diags[k] ? r.diags[k] : autoLen;
    out.push({ k, from: 0, to: i, label: 'A–' + String.fromCharCode(65 + i), val, autoLen });
  }
  return out;
}
function roomCalc(r) {
  const p = poly(r), ok = closed(r) && p.length >= 3;
  return { area: ok ? area(p) : 0, perim: ok ? perim(p) : 0, corners: ok ? p.length : 0 };
}
function roomLineMeters(r) {
  return (r.lightLines || []).reduce((s, ln) => s + Math.hypot(ln[2] - ln[0], ln[3] - ln[1]) / 100, 0);
}
function roomLines(r, tier) {
  const t = TIERS.find(x => x.id === tier) || TIERS[1];
  const mat = t.material || r.material, prof = t.profile || r.profile;
  const g = roomCalc(r), L = [];
  const add = (title, qty, unit, price) => { if (qty > 0 && price > 0) L.push({ title, qty, unit, price, sum: qty * price }); };
  add(PRICE.material[mat].t, +g.area.toFixed(2), 'м²', PRICE.material[mat].p);
  add(PRICE.profile[prof].t, +g.perim.toFixed(2), 'м.п.', PRICE.profile[prof].p);
  if (r.insert && r.insert !== 'none') add(PRICE.insert[r.insert].t, +g.perim.toFixed(2), 'м.п.', PRICE.insert[r.insert].p);
  if (r.film) add(PRICE.film.t, +g.perim.toFixed(2), 'м.п.', PRICE.film.p);
  add(PRICE.corner.t, Math.max(0, g.corners - 4), 'шт', PRICE.corner.p);
  add(PRICE.light.t, r.lights.length, 'шт', PRICE.light.p);
  const lineM = roomLineMeters(r);
  if (lineM > 0) add(PRICE.line.t, +lineM.toFixed(2), 'м.п.', PRICE.line.p);
  add(PRICE.chand.t, r.chand, 'шт', PRICE.chand.p);
  if (r.trackType && r.trackType !== 'none' && r.track > 0) {
    const tr = PRICE.trackType[r.trackType];
    if (tr) add(tr.t, +r.track.toFixed(1), 'м.п.', tr.p);
  }
  (r.cornices || []).forEach(cn => {
    if (!cn.type || cn.type === 'none' || !(cn.len > 0)) return;
    const c = PRICE.cornice[cn.type];
    if (!c) return;
    const wallLbl = cn.edge != null ? ` (стена ${String.fromCharCode(65 + cn.edge)})` : '';
    if (cn.type === 'bp40') {
      add('БП-40 скрытая ниша' + wallLbl, +cn.len.toFixed(1), 'м.п.', c.p);
      add(PRICE.gardina.t + wallLbl, +cn.len.toFixed(1), 'м.п.', PRICE.gardina.p);
    } else {
      add('Карниз ' + c.t + wallLbl, +cn.len.toFixed(1), 'м.п.', c.p);
    }
    if (cn.type === 'pk14' || cn.type === 'pk14_led') {
      add(PRICE.pkPlug.t + wallLbl, cn.plugs || 0, 'шт', PRICE.pkPlug.p);
    }
    if (cn.type === 'pk14_led') {
      const packs = cn.ledPacks != null && cn.ledPacks > 0 ? cn.ledPacks : Math.ceil(cn.len / 5);
      add(PRICE.pkLedPack.t + wallLbl, packs, 'шт', PRICE.pkLedPack.p);
    }
  });
  const pipes = r.pipes || [];
  if (pipes.length) {
    const dStr = pipes.map(d => d + 'Ø').join(', ');
    add(`${PRICE.pipe.t} (${dStr})`, pipes.length, 'шт', PRICE.pipe.p);
  }
  if (r.complexPipes > 0) add(PRICE.pipeComplex.t, r.complexPipes, 'шт', PRICE.pipeComplex.p);
  return L;
}
function visitTotalLights(v) { return v.rooms.reduce((s, r) => s + r.lights.length, 0); }
function visitLampSum(v) {
  const lm = PRICE.lampModel[v.lampModel || 'none'];
  return lm && lm.p > 0 ? visitTotalLights(v) * lm.p : 0;
}
function visitExtrasSum(v) { return (v.extras || []).reduce((s, x) => s + (x.price || 0), 0); }
function visitWorkSum(v, tier = v.tier) {
  return v.rooms.reduce((s, r) => s + roomLines(r, tier).reduce((a, l) => a + l.sum, 0), 0);
}
function visitTotal(v, tier = v.tier) {
  const base = visitWorkSum(v, tier) * (1 - (v.discount || 0) / 100);
  return base + visitLampSum(v) + visitExtrasSum(v);
}
const visitArea = v => v.rooms.reduce((s, r) => s + roomCalc(r).area, 0);

/* ---------- SVG чертёж ---------- */
const VB = { w: 600, h: 400 };
function transform(r) {
  const p = poly(r);
  if (r.shape === 'free' && (!r.closed || p.length < 2)) {
    if (p.length >= 2) {
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const w = Math.max(maxX - minX, 300), h = Math.max(maxY - minY, 200);
      const pad = 75, s = Math.min((VB.w - pad*2) / w, (VB.h - pad*2) / h);
      return { s, ox: (VB.w - (maxX - minX)*s) / 2 - minX*s, oy: (VB.h - (maxY - minY)*s) / 2 - minY*s };
    }
    return { s: VB.w / 600, ox: 0, oy: 0 };
  }
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const w = Math.max(...xs) - Math.min(...xs) || 1, h = Math.max(...ys) - Math.min(...ys) || 1;
  const pad = 70, s = Math.min((VB.w - pad*2) / w, (VB.h - pad*2) / h);
  return { s, ox: (VB.w - w*s) / 2 - Math.min(...xs)*s, oy: (VB.h - h*s) / 2 - Math.min(...ys)*s };
}
function drawing(r, { mini = false, idAttr = 'sketch' } = {}) {
  const T = transform(r), P = q => [q[0]*T.s + T.ox, q[1]*T.s + T.oy];
  const p = poly(r), pp = p.map(P), isC = closed(r) && p.length >= 3;
  let out = '';
  if (!mini) {
    const step = 50 * T.s;
    let minor = '', major = '';
    for (let i = -20; i <= 40; i++) {
      const x = T.ox + i * step;
      if (x >= 0 && x <= VB.w) {
        if (i % 2 === 0) major += `M${x.toFixed(1)} 0V${VB.h}`;
        else minor += `M${x.toFixed(1)} 0V${VB.h}`;
      }
      const y = T.oy + i * step;
      if (y >= 0 && y <= VB.h) {
        if (i % 2 === 0) major += `M0 ${y.toFixed(1)}H${VB.w}`;
        else minor += `M0 ${y.toFixed(1)}H${VB.w}`;
      }
    }
    out += `<path d="${minor}" stroke="#EEF1EF" stroke-width="1"/>`;
    out += `<path d="${major}" stroke="#DDE3E0" stroke-width="1.2"/>`;
    out += `<rect x="10" y="10" width="164" height="22" rx="6" fill="rgba(11,48,33,.9)"/><text x="20" y="25" font-family="Manrope" font-weight="700" font-size="11" fill="#FFD600">Вид СНИЗУ (с пола)</text>`;
    out += `<text x="${VB.w - 10}" y="${VB.h - 10}" text-anchor="end" font-family="Manrope" font-weight="700" font-size="11" fill="#718078">1 клетка = 50 см · жирная линия = 1 м</text>`;
  }
  if (pp.length) {
    const d = pp.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('') + (isC ? 'Z' : '');
    out += `<path d="${d}" fill="${isC ? 'rgba(255,214,0,.14)' : 'none'}" stroke="#0B3021" stroke-width="${mini ? 8 : 3}" stroke-linejoin="round"/>`;
  }
  if (mini) return `<svg viewBox="0 0 ${VB.w} ${VB.h}" aria-hidden="true">${out}</svg>`;

  // кликабельные стены: в «Контуре» добавляют угол, в «Элементах → Карниз» вешают карниз на стену
  if (idAttr && isC && (editMode === 'contour' || (editMode === 'lights' && lightTool === 'cornice'))) {
    for (let i = 0; i < pp.length; i++) {
      const a = pp[i], b = pp[(i + 1) % pp.length];
      out += `<line class="wall-hit" data-wall="${i}" x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"/>`;
    }
  }

  // анти-наложение подписей (стены, диагонали, карнизы, светильники, трубы, люстры)
  const placed = [];
  const placeBox = (tx, ty, w, h, nx = 0, ny = 0) => {
    const hits = (x, y) => placed.some(b => Math.abs(x - b.x) < (w + b.w) / 2 + 5 && Math.abs(y - b.y) < (h + b.h) / 2 + 5);
    let x = Math.max(w/2 + 6, Math.min(VB.w - w/2 - 6, tx));
    let y = Math.max(h/2 + 6, Math.min(VB.h - h/2 - 18, ty));
    if (hits(x, y)) {
      const tries = [
        [nx * 26, ny * 26], [0, -28], [0, 28], [nx * 48, ny * 48],
        [-52, 0], [52, 0], [0, -52], [0, 52],
        [-44, -28], [44, -28], [-44, 28], [44, 28],
        [-74, -28], [74, -28], [-74, 28], [74, 28],
      ];
      for (const [ox, oy] of tries) {
        const cx = Math.max(w/2 + 6, Math.min(VB.w - w/2 - 6, tx + ox));
        const cy = Math.max(h/2 + 6, Math.min(VB.h - h/2 - 18, ty + oy));
        if (!hits(cx, cy)) { x = cx; y = cy; break; }
      }
    }
    placed.push({ x, y, w, h });
    return [x, y];
  };

  // резервируем позиции люстр, светильников и труб, чтобы подписи на них не наползали
  (r.chandeliers || []).forEach(ch => { const [x, y] = P(ch); placed.push({ x, y, w: 48, h: 42 }); });
  (r.lights || []).forEach(lg => { const [x, y] = P(lg); placed.push({ x, y, w: 22, h: 22 }); });
  (r.pipePts || []).forEach(pp2 => { const [x, y] = P([pp2.x, pp2.y]); placed.push({ x, y, w: 26, h: 26 }); });

  // все карнизы на стенах (линии рисуем сразу, а плашки — поверх всех остальных с анти-наложением)
  const cornicePills = [];
  if (isC && r.cornices && r.cornices.length) {
    let sgnC = 0; for (let i = 0; i < p.length; i++) { const [x1,y1] = p[i], [x2,y2] = p[(i+1)%p.length]; sgnC += x1*y2 - x2*y1; }
    const k = sgnC >= 0 ? -1 : 1;
    r.cornices.forEach((cn, cIdx) => {
      if (!cn.type || cn.type === 'none' || cn.edge == null || !pp[cn.edge]) return;
      const ci = cn.edge, a = pp[ci], b = pp[(ci + 1) % pp.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const wallM = edgeLen(r, ci) / 100 || 1;
      const frac = Math.min(1, Math.max(0.08, (cn.len || wallM) / wallM));
      const align = cn.align || 'center';
      let t0 = 0, t1 = 1;
      if (frac < 0.98) {
        if (align === 'left') { t0 = 0; t1 = frac; }
        else if (align === 'right') { t0 = 1 - frac; t1 = 1; }
        else { t0 = (1 - frac) / 2; t1 = 1 - t0; }
      }
      const p0x = a[0] + dx * t0, p0y = a[1] + dy * t0;
      const p1x = a[0] + dx * t1, p1y = a[1] + dy * t1;
      const nx = (dy / l) * k, ny = (-dx / l) * k;
      const ix = nx * 9, iy = ny * 9;
      const x1 = p0x + ix, y1 = p0y + iy, x2 = p1x + ix, y2 = p1y + iy;
      const cname = { bp40: 'БП-40', pk15: 'ПК-15', pk14: 'ПК-14', pk14_led: 'ПК-14 LED' }[cn.type] || 'Карниз';
      if (cn.type === 'pk14_led') {
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(255,214,0,.55)" stroke-width="12" stroke-linecap="round"/>`;
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#0B3021" stroke-width="6" stroke-linecap="butt"/>`;
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#FFD600" stroke-width="2.2" stroke-linecap="round"/>`;
      } else if (cn.type === 'pk14') {
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#0B3021" stroke-width="7" stroke-linecap="butt"/>`;
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#E7F0EB" stroke-width="2" stroke-linecap="butt"/>`;
      } else if (cn.type === 'bp40') {
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#194B37" stroke-width="3" stroke-dasharray="7 4" stroke-linecap="round"/>`;
        out += `<line x1="${(x1 + nx * 4).toFixed(1)}" y1="${(y1 + ny * 4).toFixed(1)}" x2="${(x2 + nx * 4).toFixed(1)}" y2="${(y2 + ny * 4).toFixed(1)}" stroke="#194B37" stroke-width="1.5" stroke-linecap="round"/>`;
      } else {
        out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#194B37" stroke-width="5.5" stroke-dasharray="12 4" stroke-linecap="round"/>`;
      }
      if (frac < 0.98) {
        out += `<line x1="${(x1 - nx * 6).toFixed(1)}" y1="${(y1 - ny * 6).toFixed(1)}" x2="${(x1 + nx * 6).toFixed(1)}" y2="${(y1 + ny * 6).toFixed(1)}" stroke="#0B3021" stroke-width="2.6" stroke-linecap="round"/>`;
        out += `<line x1="${(x2 - nx * 6).toFixed(1)}" y1="${(y2 - ny * 6).toFixed(1)}" x2="${(x2 + nx * 6).toFixed(1)}" y2="${(y2 + ny * 6).toFixed(1)}" stroke="#0B3021" stroke-width="2.6" stroke-linecap="round"/>`;
      }
      const lblTxt = `${cname} · ${String(cn.len || 0).replace('.', ',')} м`;
      const pillW = idAttr ? 112 : 96;
      const inDist = Math.abs(nx) > Math.abs(ny) ? (pillW / 2 + 12) : 22;
      cornicePills.push({ mx0: (x1 + x2) / 2 + nx * inDist, my0: (y1 + y2) / 2 + ny * inDist, nx, ny, pillW, lblTxt, cn, cIdx });
    });
  }

  // диагонали (пунктир) с разнесением подписей вдоль линии
  const dList = roomDiagonals(r);
  dList.forEach((dg, idx) => {
    const a = pp[dg.from], b = pp[dg.to];
    if (!a || !b) return;
    const tPos = dList.length === 1 ? 0.5 : (0.34 + (idx % 3) * 0.17);
    const mx0 = a[0] + (b[0] - a[0]) * tPos, my0 = a[1] + (b[1] - a[1]) * tPos;
    const [mx, my] = placeBox(mx0, my0, 68, 22);
    const act = activePick && activePick.kind === 'diag' && activePick.k === dg.k;
    out += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#194B37" stroke-width="1.6" stroke-dasharray="6 5" opacity=".7"/>`;
    out += `<g class="${idAttr ? 'edge-pill' : ''} ${act ? 'is-act' : ''}" data-dpill="${dg.k}" font-family="Manrope" font-weight="700" font-size="11" text-anchor="middle"><rect x="${(mx-34).toFixed(1)}" y="${(my-11).toFixed(1)}" width="68" height="22" rx="11" fill="#E7F0EB" stroke="#194B37" stroke-width="1"/><text x="${mx.toFixed(1)}" y="${(my+4).toFixed(1)}" fill="#0B3021" style="font-variant-numeric:tabular-nums">${dg.label} ${m(dg.val)}</text></g>`;
  });

  // подписи сторон (кликабельные прямо на чертеже, без наложений)
  let sgn = 0; for (let i = 0; i < p.length; i++) { const [x1,y1] = p[i], [x2,y2] = p[(i+1)%p.length]; sgn += x1*y2 - x2*y1; }
  const n = isC ? pp.length : pp.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pp[i], b = pp[(i+1) % pp.length], len = Math.hypot(p[(i+1)%p.length][0]-p[i][0], p[(i+1)%p.length][1]-p[i][1]);
    if (len < 1) continue;
    const mx = (a[0]+b[0])/2, my = (a[1]+b[1])/2, dx = b[0]-a[0], dy = b[1]-a[1], l = Math.hypot(dx,dy) || 1;
    const k = sgn >= 0 ? 1 : -1, nx = (dy/l)*k, ny = (-dx/l)*k;
    const outDist = Math.abs(nx) > 0.5 ? 48 : 26;
    const [tx, ty] = placeBox(mx + nx*outDist, my + ny*outDist, 80, 26, nx, ny);
    const label = String.fromCharCode(65 + i) + '  ' + m(len);
    const act = activePick && activePick.kind === 'edge' && activePick.idx === i;
    out += `<g class="${idAttr ? 'edge-pill' : ''} ${act ? 'is-act' : ''}" data-edge="${i}" font-family="Manrope" font-weight="800" font-size="14" text-anchor="middle"><rect x="${(tx-40).toFixed(1)}" y="${(ty-13).toFixed(1)}" width="80" height="26" rx="13" fill="#fff" stroke="#E5E9E7"/><text x="${tx.toFixed(1)}" y="${(ty+5).toFixed(1)}" fill="#15251D" style="font-variant-numeric:tabular-nums">${label}</text></g>`;
  }

  // плашки карнизов рисуем поверх стен/диагоналей с учётом placeBox (чтобы крестик ✕ всегда был виден)
  cornicePills.forEach(({ mx0, my0, nx, ny, pillW, lblTxt, cn, cIdx }) => {
    const [mx, my] = placeBox(mx0, my0, pillW, 22, nx, ny);
    out += `<g font-family="Manrope" font-weight="800" font-size="11" text-anchor="middle"><rect x="${(mx - pillW/2).toFixed(1)}" y="${(my-10).toFixed(1)}" width="${pillW}" height="20" rx="10" fill="${cn.type === 'pk14_led' ? '#062619' : '#194B37'}" stroke="${cn.type === 'pk14_led' ? '#FFD600' : 'none'}" stroke-width="1.2"/><text x="${(mx - (idAttr ? 8 : 0)).toFixed(1)}" y="${(my+4).toFixed(1)}" fill="#FFD600">${lblTxt}</text>${idAttr ? `<g data-del-cornice="${cIdx}" style="cursor:pointer"><circle cx="${(mx + pillW/2 - 11).toFixed(1)}" cy="${my.toFixed(1)}" r="8" fill="rgba(255,255,255,.18)"/><text x="${(mx + pillW/2 - 11).toFixed(1)}" y="${(my+3.5).toFixed(1)}" font-size="10" fill="#fff">✕</text></g>` : ''}</g>`;
  });
  pp.forEach((q, i) => {
    const isDrag = idAttr && editMode === 'contour';
    const isStart = i === 0 && !isC && r.shape === 'free';
    out += `<g ${isDrag ? `class="vtx" data-vtx="${i}"` : ''}>`;
    if (isDrag) out += `<circle class="vtx-hit" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="20"/>`;
    out += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${isStart ? 10 : isDrag ? 7 : 5}" fill="${isStart ? '#FFD600' : isDrag ? '#FFD600' : '#0B3021'}" stroke="#0B3021" stroke-width="2.2"/>`;
    if (r.shape === 'free' || r.showDiags) {
      out += `<text x="${(q[0]-12).toFixed(1)}" y="${(q[1]-12).toFixed(1)}" font-family="Unbounded" font-weight="700" font-size="11" fill="#0B3021" style="pointer-events:none">${String.fromCharCode(65 + i)}</text>`;
    }
    out += `</g>`;
  });
  // световые линии на чертеже
  (r.lightLines || []).forEach((ln, idx) => {
    const a = P([ln[0], ln[1]]), b = P([ln[2], ln[3]]);
    const lenCm = Math.hypot(ln[2] - ln[0], ln[3] - ln[1]);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    out += `<g class="${idAttr ? 'edge-pill' : ''}" data-lline="${idx}">`;
    out += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#FFD600" stroke-width="10" stroke-linecap="round" opacity=".55"/>`;
    out += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#062619" stroke-width="3" stroke-linecap="round"/>`;
    out += `<rect x="${(mx-28).toFixed(1)}" y="${(my-10).toFixed(1)}" width="56" height="20" rx="10" fill="#062619"/><text x="${mx.toFixed(1)}" y="${(my+4).toFixed(1)}" text-anchor="middle" font-family="Manrope" font-weight="800" font-size="11" fill="#FFD600" style="font-variant-numeric:tabular-nums">${m(lenCm)} м</text>`;
    out += `</g>`;
  });
  if (lineStart && idAttr) {
    const s = P(lineStart);
    out += `<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="7" fill="#FFD600" stroke="#062619" stroke-width="2.5"/>`;
  }
  r.lights.forEach(l => { const [x,y] = P(l); out += `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="#FFD600" stroke="#062619" stroke-width="2"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#062619"/></g>`; });
  // люстры на чертеже
  (r.chandeliers || []).forEach((ch, idx) => {
    const [x, y] = P(ch);
    out += `<g class="${idAttr ? 'edge-pill' : ''}" data-chand="${idx}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="#fff" stroke="#0B3021" stroke-width="2.2"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#FFD600" stroke="#0B3021" stroke-width="1.5"/><text x="${x.toFixed(1)}" y="${(y+24).toFixed(1)}" text-anchor="middle" font-family="Manrope" font-weight="800" font-size="10" fill="#0B3021">Люстра</text></g>`;
  });
  // трубы с диаметрами на чертеже
  (r.pipePts || []).forEach((pp0, idx) => {
    const [x, y] = P([pp0.x, pp0.y]);
    out += `<g class="${idAttr ? 'edge-pill' : ''}" data-pipept="${idx}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="#B4432F" stroke="#fff" stroke-width="2"/><text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="middle" font-family="Manrope" font-weight="800" font-size="9" fill="#fff">${pp0.d}Ø</text></g>`;
  });
  const isDraw = idAttr && (editMode === 'lights' || (r.shape === 'free' && !isC));
  return `<svg viewBox="0 0 ${VB.w} ${VB.h}" ${idAttr ? `id="${idAttr}"` : ''} ${isDraw ? 'class="is-draw"' : ''} role="img" aria-label="Чертёж: ${esc(r.name)}">${out}</svg>`;
}

/* ---------- Иконки ---------- */
const I = {
  phone: '<svg viewBox="0 0 20 20"><path d="M4.2 2.5h3l1.4 3.6-2 1.4a12 12 0 0 0 5.9 5.9l1.4-2 3.6 1.4v3c0 .8-.7 1.5-1.5 1.4C8.6 16.6 3.4 11.4 2.8 4c-.1-.8.6-1.5 1.4-1.5Z"/></svg>',
  route: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  msg: '<svg viewBox="0 0 24 24"><path d="M4 19.5 5.3 16A8 8 0 1 1 8 18.7Z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
};
const back = (href, t) => `<a class="back" href="${href}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg>${t}</a>`;
const statusChip = v => ({
  planned: '<span class="chip">Запланирован</span>',
  on_site: '<span class="chip chip--y"><span class="dot"></span>На объекте</span>',
  done: v.outcome === 'contract' ? '<span class="chip chip--g">Договор</span>' : v.outcome === 'refused' ? '<span class="chip chip--r">Отказ</span>' : '<span class="chip">Думает</span>',
}[v.status]);
const mins = ms => Math.max(0, Math.floor(ms / 60e3));
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1e3)); return String(Math.floor(s/3600)).padStart(1,'0') + ':' + String(Math.floor(s%3600/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0'); };
const DEMO_SHIFT = (() => { const d = new Date(); d.setHours(12, 52, 0, 0); return d.getTime() - Date.now(); })();
const hhmm = t => new Date(t + DEMO_SHIFT).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

/* ---------- Экраны ---------- */
function roleMobBar() { return ''; }
function newVisitModal() {
  if (!showNewModal) return '';
  return `<div class="modal-bg" data-act="closemodal">
    <form class="modal" id="newVisitForm" onclick="event.stopPropagation()" novalidate>
      <div class="row" style="justify-content:space-between"><h2>Новый замер</h2><button type="button" class="btn btn--o" style="min-height:44px;min-width:44px;padding:0" data-act="closemodal" aria-label="Закрыть">✕</button></div>
      <div class="grid2">
        <label><span class="label">Адрес *</span><input class="input" name="addr" required autocomplete="street-address" placeholder="ул. Ямашева, 45…"></label>
        <label><span class="label">Квартира</span><input class="input" name="flat" autocomplete="off" placeholder="кв. 12…"></label>
      </div>
      <div class="grid2">
        <label><span class="label">Имя клиента *</span><input class="input" name="client" required autocomplete="name" placeholder="Иван…"></label>
        <label><span class="label">Телефон *</span><input class="input" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="+7 900 000-00-00…"></label>
      </div>
      <div class="grid2">
        <label><span class="label">Время</span><input class="input num" name="time" type="time" value="18:30"></label>
        <label><span class="label">Источник</span><select class="select" name="source"><option>Звонок</option><option>Авито</option><option>Сайт · заявка</option><option>Рекомендация</option></select></label>
      </div>
      ${(activeRole === 'boss' || activeRole === 'manager') ? `<label><span class="label">Назначить замерщика</span><select class="select" name="measurer">${MEASURERS.map(n => `<option>${n}</option>`).join('')}</select></label>` : ''}
      <label><span class="label">Комментарий</span><input class="input" name="note" autocomplete="off" placeholder="2 комнаты, ~30 м², хочет теневой…"></label>
      <div class="row"><button type="button" class="btn btn--o grow" data-act="closemodal">Отмена</button><button type="submit" class="btn btn--y grow">Создать замер</button></div>
    </form>
  </div>`;
}
function vToday() {
  const isStaff = activeRole === 'boss' || activeRole === 'manager';
  const myName = (authUser && authUser.name) || 'Айдар Г.';
  const baseList = isStaff ? S.visits : S.visits.filter(v => (v.measurer || myName) === myName);
  const districts = [...new Set(baseList.map(v => v.district).filter(Boolean))];
  const list = (isStaff && activeDistrict !== 'all') ? baseList.filter(v => v.district === activeDistrict) : baseList;
  const done = list.filter(v => v.status === 'done'), contracts = done.filter(v => v.outcome === 'contract');
  const sum = contracts.reduce((s, v) => s + visitTotal(v), 0);
  const now = list.find(v => v.status === 'on_site') || list.find(v => v.status === 'planned');
  const date = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  return `
  ${roleMobBar()}
  <div class="ph"><div><div class="eyebrow">${esc(date)}</div><h1>${isStaff ? 'Все замеры' : 'Мои замеры'}</h1></div>
    <button class="btn btn--y" data-act="openmodal">${I.plus}Новый замер</button></div>
  ${isStaff && districts.length > 1 ? `<div class="dist-bar" role="group" aria-label="Фильтр по районам">
    <button data-act="dist" data-k="all" aria-pressed="${activeDistrict === 'all'}">Все районы (${baseList.length})</button>
    ${districts.map(d => `<button data-act="dist" data-k="${esc(d)}" aria-pressed="${activeDistrict === d}">${esc(d)} (${baseList.filter(v => v.district === d).length})</button>`).join('')}
  </div>` : ''}
  <div class="daybar">
    <div class="stat"><b>${done.length}/${list.length}</b><span>замеров</span></div>
    <div class="stat"><b>${contracts.length}</b><span>договоров</span></div>
    <div class="stat stat--dark"><b class="num">${rub(sum)}</b><span>сумма за день</span></div>
  </div>
  <div class="visits">
  ${list.map(v => {
    const clash = isStaff && baseList.some(o => o.id !== v.id && o.time === v.time && (o.measurer || 'Айдар Г.') === (v.measurer || 'Айдар Г.'));
    return `
    <div class="card visit ${v === now ? 'is-now' : ''} ${v.status === 'done' ? 'is-done' : ''}" style="position:relative">
      <a href="#visit/${v.id}" class="visit__time">${v.time}<small>${v.status === 'on_site' ? mins(Date.now() - v.checkin.at) + '\u00a0мин' : v.status === 'done' && v.outcome === 'contract' ? rub(visitTotal(v)) : ''}</small></a>
      <a href="#visit/${v.id}" class="grow"><div class="visit__addr">${fullAddr(v)}</div><div class="visit__meta">${esc(v.client)} · ${esc(v.district)} · ${esc(v.source)}</div></a>
      <div class="row visit__right" style="gap:8px;flex-wrap:wrap;justify-content:flex-end">
        ${clash ? '<span class="chip chip--r">Накладка слота</span>' : ''}
        ${isStaff ? `<select class="select" style="min-height:44px;padding:0 12px;font-size:16px;width:auto" aria-label="Замерщик" data-assign="${v.id}">${MEASURERS.map(n => `<option ${(v.measurer || 'Айдар Г.') === n ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}
        ${statusChip(v)}
      </div>
    </div>`;
  }).join('')}
  </div>
  ${newVisitModal()}`;
}

function vCrm() {
  const thinking = S.visits.filter(v => v.outcome === 'thinking');
  const planned = S.visits.filter(v => v.status === 'planned' || v.status === 'on_site');
  const contracts = S.visits.filter(v => v.outcome === 'contract');
  const thinkSum = thinking.reduce((s, v) => s + visitTotal(v), 0);
  const shown = crmTab === 'thinking' ? thinking : crmTab === 'new' ? planned : S.visits;
  return `
  ${roleMobBar()}
  <div class="ph"><div><div class="eyebrow">Менеджер · контроль и дожим заявок</div><h1>Заявки и дожим</h1></div>
    <button class="btn btn--y" data-act="openmodal">${I.plus}Новая заявка</button></div>
  <div class="kpis">
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">На дожиме (Думают)</span><b>${thinking.length}</b><small class="down">ждут звонка</small></div>
    <div class="card kpi" style="background:var(--primary);border-color:var(--primary);color:#fff"><span style="font-weight:700;font-size:13px;color:#B5C4BC">Сумма на дожиме</span><b class="num" style="color:var(--yellow)">${rub(thinkSum)}</b><small style="color:#B5C4BC">можно закрыть в договор</small></div>
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">В графике замеров</span><b>${planned.length}</b><small class="muted">запланировано / на объекте</small></div>
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Закрыто в договор</span><b>${contracts.length}</b><small class="up num">${rub(contracts.reduce((s, v) => s + visitTotal(v), 0))}</small></div>
  </div>
  <div class="seg" style="margin-bottom:16px" role="group">
    <button data-act="crmtab" data-k="thinking" aria-pressed="${crmTab === 'thinking'}">На дожим (${thinking.length})</button>
    <button data-act="crmtab" data-k="new" aria-pressed="${crmTab === 'new'}">В работе (${planned.length})</button>
    <button data-act="crmtab" data-k="all" aria-pressed="${crmTab === 'all'}">Все (${S.visits.length})</button>
  </div>
  <div class="stack">
    ${shown.length ? shown.map(v => `
      <div class="card pad stack" style="gap:12px">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
          <div>
            <div style="font-weight:800;font-size:17px">${fullAddr(v)} · <span class="num" style="color:var(--secondary)">${v.rooms.length ? rub(visitTotal(v)) : 'без расчёта'}</span></div>
            <div class="muted" style="font-size:14px;margin-top:2px">${esc(v.client)} · ${esc(v.phone)} · Замерщик: <b>${esc(v.measurer || 'Айдар Г.')}</b> · ${esc(v.source)}</div>
          </div>
          <div class="row" style="gap:6px;flex-wrap:wrap">
            ${(() => { const sl = slaInfo(v); return sl && v.status === 'planned' ? `<span class="sla-tag ${sl.cls}">${sl.txt}</span>` : ''; })()}
            ${v.callbackAt ? `<span class="chip chip--y">Перезвонить: ${esc(v.callbackAt)}</span>` : ''}
            ${statusChip(v)}
          </div>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <input class="input grow" style="min-height:44px;font-size:16px" aria-label="Заметка менеджера" data-mgrnote="${v.id}" value="${esc(v.mgrNote || '')}" placeholder="Заметка менеджера: о чём договорились, когда перезвонить…">
          <select class="select" style="min-height:44px;font-size:16px;width:auto" aria-label="Замерщик" data-assign="${v.id}">${MEASURERS.map(n => `<option ${(v.measurer || 'Айдар Г.') === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
        </div>
        ${v.outcome === 'thinking' ? `
        ${v.rooms.length ? `<div class="recount-bar">
          <span style="font-size:13px;font-weight:700;color:var(--muted)">Пересчёт без выезда:</span>
          <div class="seg">${TIERS.map(t => `<button style="min-height:34px;padding:0 12px;font-size:13px" data-act="crmtier" data-id="${v.id}" data-k="${t.id}" aria-pressed="${v.tier === t.id}">${t.t} · ${rub(visitTotal(v, t.id))}</button>`).join('')}</div>
        </div>` : ''}
        <div class="reasons" aria-label="Возражение клиента">
          ${CRM_OBJECTIONS.map(o => `<button style="min-height:36px;padding:0 12px;font-size:13px" data-act="crmobj" data-id="${v.id}" data-k="${esc(o)}" aria-pressed="${v.objection === o}">${esc(o)}</button>`).join('')}
        </div>
        ${v.objection === 'Сравнивает с конкурентами' ? `<div class="row" style="gap:8px;flex-wrap:wrap">
          <span style="font-size:13px;font-weight:700;color:var(--muted)">Цена конкурента, ₽:</span>
          <input class="inline-num" inputmode="numeric" data-compprice="${v.id}" value="${v.compPrice || ''}" placeholder="0">
          ${v.compPrice && v.rooms.length ? `<span class="num" style="font-size:13px;font-weight:700;color:${visitTotal(v) <= v.compPrice ? 'var(--secondary)' : 'var(--danger)'}">${visitTotal(v) <= v.compPrice ? 'Мы дешевле на ' + rub(v.compPrice - visitTotal(v)) : 'Разница +' + rub(visitTotal(v) - v.compPrice)}</span>` : ''}
        </div>` : ''}
        <div class="tpl-bar">
          <button class="tpl-btn" data-act="crmtpl" data-id="${v.id}" data-k="24h">WA: 24ч мягко</button>
          <button class="tpl-btn" data-act="crmtpl" data-id="${v.id}" data-k="comp">WA: проверка конкурента</button>
          <button class="tpl-btn" data-act="crmtpl" data-id="${v.id}" data-k="budget">WA: пересчёт под бюджет</button>
          <button class="tpl-btn" data-act="crmtpl" data-id="${v.id}" data-k="slot">WA: свободная бригада</button>
        </div>` : ''}
        <div class="row" style="flex-wrap:wrap;gap:8px">
          <button class="btn btn--g" style="min-height:42px;padding:0 14px;font-size:14px" data-act="vatscall" data-phone="${esc(v.phone)}">${I.phone}Позвонить (АТС)</button>
          <a class="btn btn--o" style="min-height:42px;padding:0 14px;font-size:14px" href="https://wa.me/${v.phone.replace(/\D/g, '')}" target="_blank" rel="noopener">${I.msg}WhatsApp</a>
          ${v.status === 'planned' ? `<button class="btn ${v.confirmedT2 ? 'btn--g' : 'btn--o'}" style="min-height:42px;padding:0 14px;font-size:13px" data-act="t2confirm" data-id="${v.id}">${v.confirmedT2 ? '✓ Подтверждён T-2ч' : 'Подтвердить T-2ч'}</button>` : ''}
          ${v.rooms.length ? `<a class="btn btn--o" style="min-height:42px;padding:0 14px;font-size:14px" href="#sheet/${v.id}">${I.doc}КП / Лист</a>` : `<a class="btn btn--o" style="min-height:42px;padding:0 14px;font-size:14px" href="#visit/${v.id}">Карточка</a>`}
          ${v.outcome !== 'contract' ? `<button class="btn btn--y" style="min-height:42px;padding:0 16px;font-size:14px;margin-left:auto" data-act="crmwin" data-id="${v.id}">✓ Дожал в договор</button>` : ''}
          ${v.outcome === 'thinking' ? `<button class="btn btn--o" style="min-height:42px;padding:0 12px;font-size:13px;color:var(--danger)" data-act="crmlose" data-id="${v.id}">В отказ</button>` : ''}
        </div>
        ${(() => { const cs = callsForPhone(v.phone); return cs.length ? `<div class="calls-box"><div class="label" style="margin:0">Звонки по клиенту (АТС Летай)</div>${cs.slice(0, 3).map(c => renderCallRow(c, false)).join('')}</div>` : ''; })()}
      </div>`).join('') : `<div class="card pad">В этой вкладке пока пусто.</div>`}
  </div>
  ${newVisitModal()}`;
}

function vInstalls() {
  const ready = S.visits.filter(v => v.outcome === 'contract');
  return `
  ${roleMobBar()}
  <div class="ph"><div><div class="eyebrow">Монтажная бригада 1</div><h1>Монтажи</h1></div></div>
  ${ready.length ? `<div class="visits">${ready.map(v => `
    <a class="card visit ${v.installed ? 'is-done' : 'is-now'}" href="#install/${v.id}">
      <div class="visit__time">${v.rooms.length} комн<small>${m(visitArea(v)*100, 1)} м²</small></div>
      <div class="grow"><div class="visit__addr">${fullAddr(v)}</div>
        <div class="visit__meta">${esc(v.client)} · ${(v.techTags && v.techTags.length) ? v.techTags.join(', ') : 'обычный монтаж'}</div></div>
      ${v.installed ? '<span class="chip chip--g">Смонтировано</span>' : '<span class="chip chip--y">В работу</span>'}
    </a>`).join('')}</div>` : `<div class="card pad">Подписанных договоров пока нет.</div>`}`;
}

function vInstall(id) {
  const v = V(id); if (!v) return vInstalls();
  const lm = PRICE.lampModel[v.lampModel || 'none'];
  const tags = v.techTags || [];
  const noToua = tags.some(t => /керамогранит|гипсокартон|гкл|газобетон/i.test(t));
  const pay = calcCrewPay(v);
  const ic = v.instChecks || {};
  return `
  ${roleMobBar()}
  ${back('#installs', 'К монтажам')}
  <div class="ph"><div><div class="eyebrow">Техзадание для монтажников</div><h1>${fullAddr(v)}</h1>
    <div class="muted" style="margin-top:6px">${esc(v.client)} · ${esc(v.phone)}</div></div>
    <button class="btn ${v.installed ? 'btn--o' : 'btn--y'}" data-act="toggleinst" data-id="${v.id}">${v.installed ? '✓ Смонтировано' : 'Отметить: смонтировано'}</button></div>
  ${noToua ? `<div class="alert-banner" style="margin-bottom:16px"><div><b>БЕЗ ПИСТОЛЕТА TOUA — хрупкое основание (${esc(tags.filter(t => /керамогранит|гипсокартон|гкл|газобетон/i.test(t)).join(', '))})</b>Взять алмазные коронки с охлаждением / спецдюбели. Проверить скрытую проводку детектором до сверления.</div></div>` : ''}
  <div class="card pad stack payroll-card" style="margin-bottom:16px">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
      <div><h2 style="color:#fff">Сдельная ведомость бригады</h2><div class="muted" style="font-size:13px;margin-top:2px">Внутренние ставки — не зависят от скидки клиенту</div></div>
      <div class="row" style="gap:6px">
        ${pay.hasTile ? '<span class="chip chip--r">Керамогранит ×1.5</span>' : ''}
        ${pay.hasHigh ? '<span class="chip chip--y">Высота >3 м ×1.1</span>' : ''}
      </div>
    </div>
    <div class="payroll-grid">
      <div class="payroll-stat"><span>К выплате бригаде</span><b>${rub(pay.total)}</b></div>
      <div class="payroll-stat"><span>Натяжка (${m(pay.area*100, 1)} м²)</span><b>${rub(pay.baseCanvas)}</b></div>
      <div class="payroll-stat"><span>Профиль (${m(pay.perim*100, 1)} м)</span><b>${rub(pay.baseProfile + pay.tileBonus)}</b></div>
      <div class="payroll-stat"><span>Свет и карнизы</span><b>${rub(pay.baseLights)}</b></div>
    </div>
    <div class="opt-chips" style="margin-top:4px">
      <button class="opt-chip" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.2)" data-act="instchk" data-id="${v.id}" data-k="kit" aria-pressed="${!!ic.kit}">${ic.kit ? '✓' : '☐'} Комплект принят на складе</button>
      <button class="opt-chip" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.2)" data-act="instchk" data-id="${v.id}" data-k="hidden" aria-pressed="${!!ic.hidden}">${ic.hidden ? '✓' : '☐'} Фото скрытых работ (до натяжки)</button>
      <button class="opt-chip" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.2)" data-act="instchk" data-id="${v.id}" data-k="act" aria-pressed="${!!ic.act}">${ic.act ? '✓' : '☐'} Фото сдачи и акта приёмки</button>
    </div>
  </div>
  <div class="card pad stack" style="margin-bottom:16px">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
      <h2>Допработы и простой на месте</h2>
      <span class="muted" style="font-size:13px;font-weight:600">Уходит директору на согласование до выполнения</span>
    </div>
    <div class="tpl-bar">
      ${INST_EXTRAS.map((ex, i) => `<button class="tpl-btn" data-act="addinstex" data-id="${v.id}" data-i="${i}">+ ${esc(ex.title)} (${rub(ex.price)})</button>`).join('')}
    </div>
    ${(v.instExtras || []).length ? `<div class="stack" style="gap:6px">${v.instExtras.map(x => `<div class="row" style="justify-content:space-between;padding:8px 0;border-top:1px solid var(--border)">
      <span><b>${esc(x.title)}</b> · <span class="num">${rub(x.price)}</span></span>
      <span class="chip ${x.status === 'approved' ? 'chip--g' : x.status === 'rejected' ? 'chip--r' : 'chip--y'}">${x.status === 'approved' ? 'Согласовано' : x.status === 'rejected' ? 'Отклонено' : 'На согласовании'}</span>
    </div>`).join('')}</div>` : ''}
  </div>
  <div class="card pad stack" style="margin-bottom:16px">
    <div class="row" style="flex-wrap:wrap;gap:8px">
      ${(v.techTags || []).map(t => `<span class="chip chip--d">${esc(t)}</span>`).join('')}
      ${lm.p > 0 ? `<span class="chip chip--y">Взять со склада: ${lm.t} (${visitTotalLights(v)} шт)</span>` : ''}
      ${(v.extras || []).map(x => `<span class="chip chip--g">Доп: ${esc(x.title)}</span>`).join('')}
    </div>
    <div class="muted" style="font-size:14px;font-weight:600">${esc(v.note)}</div>
  </div>
  <div class="stack">
    ${v.rooms.map(r => {
      const g = roomCalc(r);
      const pipes = (r.pipes || []).length ? `Трубы: ${r.pipes.map(d => d + 'Ø').join(', ')}` : '';
      const cPipes = r.complexPipes ? ` · Сложный обвод: ${r.complexPipes} шт` : '';
      const corn = (r.cornices || []).length ? 'Карнизы: ' + r.cornices.map(cn => `${PRICE.cornice[cn.type]?.t || ''} (${cn.len} м.п.${cn.edge != null ? ', стена ' + String.fromCharCode(65 + cn.edge) : ''})`).join('; ') : '';
      return `<div class="card pad stack">
        <div class="row" style="justify-content:space-between"><h2>${esc(r.name)}</h2><span class="chip chip--g num">${m(g.area*100, 1)} м² · периметр ${m(g.perim*100, 1)} м</span></div>
        <div class="muted" style="font-size:14px;font-weight:600">
          ${PRICE.material[r.material].t} · ${PRICE.profile[r.profile].t}${r.insert && r.insert !== 'none' ? ' · ' + PRICE.insert[r.insert].t : ''}${r.film ? ' · Укрывная плёнка' : ''}${r.psuLoc ? ' · БП: ' + esc(r.psuLoc) : ''}
          ${corn ? '<br>' + corn : ''}${pipes || cPipes ? '<br>' + pipes + cPipes : ''}
        </div>
        <div class="canvas" style="border-radius:var(--r-md)">${drawing(r, { idAttr: '' })}</div>
      </div>`;
    }).join('')}
  </div>`;
}

function checklist(v) {
  const rooms = v.rooms.length > 0 && v.rooms.every(r => closed(r) && poly(r).length >= 3);
  const photos = v.rooms.length > 0 && v.rooms.every(r => (r.photos || 0) + (r.videos || 0) > 0);
  const outcome = !!v.outcome && (v.outcome !== 'refused' || !!v.reason);
  return [
    { t: 'Отметка «Я на месте» по GPS', ok: !!v.checkin },
    { t: 'Все комнаты начерчены', ok: rooms },
    { t: 'В каждой комнате есть фото или видео', ok: photos },
    { t: 'Итог визита и причина отказа', ok: outcome },
  ];
}

function vVisit(id) {
  const v = V(id); if (!v) return vToday();
  const cl = checklist(v), ready = cl.every(c => c.ok);
  const maps = 'https://yandex.ru/maps/?text=' + encodeURIComponent('Казань, ' + v.addr);
  const steps = [
    { h: `#rooms/${v.id}`, t: 'Комнаты и чертёж', d: v.rooms.length ? `${v.rooms.length} шт · ${m(visitArea(v)*100, 1)} м²` : 'Ещё нет комнат', ok: cl[1].ok },
    { h: `#photos/${v.id}`, t: 'Фото и видео помещений', d: `${v.rooms.reduce((s, r) => s + (r.photos || 0), 0)} фото · ${v.rooms.reduce((s, r) => s + (r.videos || 0), 0)} видео`, ok: cl[2].ok },
    { h: `#estimate/${v.id}`, t: 'Расчёт и варианты', d: v.rooms.length ? rub(visitTotal(v)) : '—', ok: v.rooms.length > 0 },
    { h: `#result/${v.id}`, t: 'Итог визита', d: v.outcome ? { contract: 'Договор', thinking: 'Думает', refused: 'Отказ' }[v.outcome] : 'Договор / думает / отказ', ok: cl[3].ok },
  ];
  let ci;
  if (!v.checkin) ci = `<div class="checkin"><div class="grow"><b>Вы ещё не на объекте</b><small>Нажмите, когда войдёте в квартиру. Мы сохраним координаты и время.</small></div><button class="btn btn--y" data-act="checkin" data-id="${v.id}">${I.pin}Я на месте</button></div>`;
  else if (!v.checkout) ci = `<div class="checkin"><div class="grow"><b>На объекте с ${hhmm(v.checkin.at)}</b><small>GPS: ${v.checkin.dist} м от адреса · точка сохранена</small></div><div class="timer" data-timer="${v.checkin.at}">${clock(Date.now() - v.checkin.at)}</div></div>`;
  else ci = `<div class="checkin"><div class="grow"><b>Визит завершён</b><small>${hhmm(v.checkin.at)}–${hhmm(v.checkout.at)} · ${mins(v.checkout.at - v.checkin.at)} мин на объекте · GPS ${v.checkin.dist} м</small></div>${statusChip(v)}</div>`;
  return `
  ${back('#today', 'Сегодня')}
  <div class="ph"><div><div class="eyebrow">${v.time} · ${esc(v.source)}</div><h1>${fullAddr(v)}</h1>
    <div class="muted" style="margin-top:6px">${esc(v.client)} · ${esc(v.district)}</div></div>
    ${v.rooms.length ? `<a class="btn btn--o" href="#sheet/${v.id}">${I.doc}Замерный лист</a>` : ''}</div>
  <div class="vgrid">
    <div class="stack">
      ${ci}
      <div class="card pad"><div class="label">Комментарий из заявки</div><div style="font-weight:600">${esc(v.note)}</div>
        <div class="hr" style="margin:14px 0"></div>
        <div class="label">Техпометки для монтажников</div>
        <div class="reasons">${TECH_TAGS.map(t => `<button data-act="techtag" data-id="${v.id}" data-k="${t}" aria-pressed="${(v.techTags || []).includes(t)}">${t}</button>`).join('')}</div>
        <div class="client">
          <button class="btn btn--g" data-act="vatscall" data-phone="${esc(v.phone)}">${I.phone}Позвонить (АТС)</button>
          <a class="btn btn--o" href="${maps}" target="_blank" rel="noopener">${I.route}Маршрут</a>
          <a class="btn btn--o" href="https://wa.me/${v.phone.replace(/\D/g, '')}" target="_blank" rel="noopener">${I.msg}WhatsApp</a>
        </div>
        ${(() => { const cs = callsForPhone(v.phone); return cs.length ? `<div class="calls-box" style="margin-top:12px"><div class="label" style="margin:0">История звонков (АТС Летай)</div>${cs.slice(0, 3).map(c => renderCallRow(c, false)).join('')}</div>` : ''; })()}</div>
      <div class="steps">${steps.map((s, i) => `
        <a class="card step ${s.ok ? 'is-ok' : ''}" href="${s.h}"><span class="step__n"><span>${i+1}</span></span>
          <span class="grow"><b style="display:block">${s.t}</b><span class="muted num" style="font-size:14px">${s.d}</span></span>${I.arrow}</a>`).join('')}
      </div>
    </div>
    <aside class="card pad stack">
      <h2>Чек-лист визита</h2>
      <ul class="check">${cl.map(c => `<li class="${c.ok ? 'ok' : ''}">${c.t}</li>`).join('')}</ul>
      ${v.checkout ? '' : `<button class="btn btn--y btn--block" data-act="checkout" data-id="${v.id}" ${ready ? '' : 'disabled'}>Завершить и уехать</button>
      <small class="muted">${ready ? 'Отчёт уйдёт руководителю в Telegram.' : 'Кнопка станет активной, когда все пункты будут выполнены.'}</small>`}
    </aside>
  </div>`;
}

function vRooms(id) {
  const v = V(id); if (!v) return vToday();
  return `
  ${back('#visit/' + v.id, 'К замеру')}
  <div class="ph"><div><div class="eyebrow">${esc(v.addr)}</div><h1>Комнаты</h1></div>
    <div class="muted num" style="font-weight:700">Итого ${m(visitArea(v)*100, 1)} м²</div></div>
  <div class="rooms">
    ${v.rooms.map(r => { const g = roomCalc(r); const pipes = (r.pipes || []).length ? ` · ${r.pipes.length} тр.` : ''; return `
      <div class="card room" style="padding-right:12px"><a class="row grow" style="gap:14px" href="#room/${v.id}/${r.id}"><span class="room__mini">${drawing(r, { mini: true })}</span>
        <span class="grow"><b style="display:block">${esc(r.name)}</b><span class="muted num" style="font-size:14px">${m(g.area*100, 1)} м² · периметр ${m(g.perim*100, 1)} м · ${r.lights.length} св.${pipes}</span></span></a>
        <button class="btn btn--o" style="min-height:38px;padding:0 12px;font-size:13px" data-act="duproom" data-id="${v.id}" data-r="${r.id}">Дубль</button>
      </div>`; }).join('')}
  </div>
  <div class="card pad stack" style="margin-top:16px">
    <div>
      <div class="label">Быстрый шаблон комнаты</div>
      <div class="preset-grid">${ROOM_TEMPLATES.map(t => `<button class="pick-btn" data-act="addtpl" data-id="${v.id}" data-k="${t.id}"><b>${t.label}</b><small>${t.tile ? '+ тег Керамогранит' : 'готовый контур'}</small></button>`).join('')}</div>
    </div>
    <div>
      <div class="label">Или добавить по названию</div>
      <div class="reasons">${ROOM_NAMES.map(n => `<button data-act="addroom" data-id="${v.id}" data-name="${n}">${I.plus.replace('<svg', '<svg width="16" height="16" style="display:inline;vertical-align:-3px;margin-right:4px" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"')}${n}</button>`).join('')}</div>
    </div>
  </div>`;
}

let editMode = 'contour';
let lightTool = 'spots'; // 'spots' | 'lines'
let lineStart = null; // [x, y] первая точка световой линии
let linePresetIdx = -1; // индекс предложенного варианта световых линий
let activePick = null; // { kind: 'edge', idx } | { kind: 'diag', k }
let snapStep = 10; // шаг сетки при рисовании/перетаскивании: 10 см по умолчанию
let wallDir = 'R'; // направление следующей стены: R, D, L, U
function vRoom(vid, rid) {
  const v = V(vid), r = v && v.rooms.find(x => x.id === rid); if (!r) return vRooms(vid);
  const g = roomCalc(r), diags = roomDiagonals(r);
  const roomSum = roomLines(r, v.tier).reduce((s, l) => s + l.sum, 0);
  const linkPar = r.linkParallel !== false;
  const dimInput = (k, t) => `<label><span class="label">${t}, см</span><input class="input num" inputmode="numeric" data-dim="${k}" value="${r.dims[k]}"></label>`;
  const counter = (k, t, step = 1, unit = 'шт') => `<div class="counter"><span><b style="display:block">${t}</b><small class="muted">${unit}</small></span><span class="counter__ctl"><button data-act="cnt" data-k="${k}" data-d="${-step}" aria-label="Меньше">−</button><output class="num">${String(r[k] ?? 0).replace('.', ',')}</output><button data-act="cnt" data-k="${k}" data-d="${step}" aria-label="Больше">+</button></span></div>`;
  const hint = editMode === 'lights'
    ? ({
        spots: 'Тапайте внутри комнаты или выберите готовую сетку выше',
        lines: lineStart ? 'Тапните в точку конца световой линии (прилипает к 90°)' : 'Тапните начало и конец линии или нажмите «↻ Другой вариант»',
        chand: 'Тапните внутри комнаты, чтобы поставить люстру · клик по люстре удалит её',
        pipe: 'Выберите диаметр выше и тапните на чертеже, где проходит труба · клик по трубе удалит её',
        cornice: 'Тапните по любой стене на чертеже, чтобы отметить, где идёт карниз',
      }[lightTool] || '')
    : r.shape === 'free' ? (r.closed ? 'Тяните жёлтые углы (шаг ' + snapStep + ' см) · клик по цифре введёт точный размер · клик по стене добавит угол' : 'Выберите стрелку и введите длину стены в см — или ставьте точки прямо на сетке') : 'Тапните прямо по любому размеру на чертеже · жёлтые углы можно тянуть';
  let qbar = '';
  if (activePick) {
    const isEdge = activePick.kind === 'edge';
    const curVal = isEdge ? edgeLen(r, activePick.idx) : ((diags.find(d => d.k === activePick.k) || {}).val || 0);
    const lbl = isEdge ? 'Стена ' + String.fromCharCode(65 + activePick.idx) + ', см' : 'Диагональ ' + ((diags.find(d => d.k === activePick.k) || {}).label || '') + ', см';
    const opp = r.shape === 'rect' ? String.fromCharCode(65 + ((activePick.idx + 2) % 4)) : '';
    const totalEdges = poly(r).length;
    const isLastEdge = isEdge && ((r.shape === 'rect' && linkPar && activePick.idx === 1) || activePick.idx >= totalEdges - 1);
    qbar = `<div class="qbar">
      <span class="qbar__lbl">${lbl}</span>
      <input class="qbar__inp" id="qInp" inputmode="numeric" aria-label="${lbl}" value="${curVal}">
      ${isEdge && r.shape === 'rect' ? `<button class="qbar__link" data-act="togglepar" aria-pressed="${linkPar}">⇄ Параллельная ${opp}</button>` : ''}
      <button class="btn ${isEdge && !isLastEdge ? 'btn--y' : 'btn--g'}" data-act="qnext">${isEdge && !isLastEdge ? 'Далее →' : 'Готово ✓'}</button>
      <button class="btn btn--o" style="min-width:44px;padding:0" data-act="qclose" aria-label="Закрыть">✕</button>
    </div>`;
  }
  let wbuild = '';
  if (r.shape === 'free' && editMode === 'contour' && !r.closed && !activePick) {
    const canClose = r.pts.length >= 3;
    const p0 = r.pts[0], pN = r.pts[r.pts.length - 1];
    const needsCorner = canClose && p0 && pN && p0[0] !== pN[0] && p0[1] !== pN[1];
    wbuild = `<div class="wbuild">
      <div class="wbuild__dirs" role="group" aria-label="Направление стены">
        ${[['L','←'],['U','↑'],['D','↓'],['R','→']].map(([k,sym]) => `<button data-act="wdir" data-k="${k}" aria-pressed="${wallDir === k}">${sym}</button>`).join('')}
      </div>
      <input class="wbuild__inp" id="wLen" inputmode="numeric" aria-label="Длина стены, см" placeholder="см…">
      <button class="btn btn--y" data-act="wadd">+ Стена</button>
      ${canClose ? `<button class="btn btn--g" data-act="wclose" data-mode="direct">Замкнуть</button>` : ''}
      ${needsCorner ? `<button class="btn btn--o" data-act="wclose" data-mode="ortho">Замкнуть 90°</button>` : ''}
    </div>`;
  }
  const topSub = r.shape === 'l'
    ? `<div class="subbar"><span>Г-образная:</span><button data-act="rotl">↻ Повернуть вырез 90°</button></div>`
    : (r.shape === 'free' ? `<div class="subbar"><span>Шаг угла:</span>
        <button data-act="snap" data-k="10" style="${snapStep === 10 ? 'background:var(--primary);color:#fff;border-color:var(--primary)' : ''}">10 см</button>
        <button data-act="snap" data-k="5" style="${snapStep === 5 ? 'background:var(--primary);color:#fff;border-color:var(--primary)' : ''}">5 см</button>
        <button data-act="snap" data-k="1" style="${snapStep === 1 ? 'background:var(--primary);color:#fff;border-color:var(--primary)' : ''}">1 см</button>
        <button data-act="resetpts" style="margin-left:auto">Начать заново (стрелками)</button>
      </div>` : '');
  const curTool = editMode === 'contour' ? 'contour' : lightTool;
  const toolbar = `<div class="toolbar" role="group" aria-label="Инструмент чертежа">
    ${[['contour','Контур'],['spots','Точки GX53'],['lines','Свет. линии'],['chand','Люстра'],['pipe','Труба'],['cornice','Карниз']].map(([k,t]) => `<button data-act="tool" data-k="${k}" aria-pressed="${curTool === k}">${t}</button>`).join('')}
  </div>`;
  const toolopts = editMode !== 'lights' ? '' : `<div class="toolopts">
    ${lightTool === 'spots' ? `
      <span>Сетка в 1 тап:</span>
      <button data-act="lgrid" data-c="1" data-r="1">1</button>
      <button data-act="lgrid" data-c="2" data-r="2">2×2</button>
      <button data-act="lgrid" data-c="3" data-r="2">3×2</button>
      <button data-act="lgrid" data-c="2" data-r="3">2×3</button>
      <button data-act="lgrid" data-c="3" data-r="3">3×3</button>
      <button data-act="lclear" style="margin-left:auto">Очистить</button>
    ` : lightTool === 'lines' ? `
      <button data-act="llauto" style="background:var(--yellow);color:var(--deep);border-color:var(--yellow)">${r.linePresetName ? '↻ Другой вариант' : '✨ Подобрать линии'}</button>
      ${r.linePresetName ? `<span><b>${esc(r.linePresetName)}</b> · <b class="num">${roomLineMeters(r).toFixed(2).replace('.', ',')} м.п.</b> (${rub(roomLineMeters(r) * PRICE.line.p)})</span>` : `<span>Всего: <b class="num">${roomLineMeters(r).toFixed(2).replace('.', ',')} м.п.</b></span>`}
      <button data-act="llclear" style="margin-left:auto">Очистить</button>
    ` : lightTool === 'pipe' ? `
      <span>Диаметр трубы:</span>
      ${PIPE_DIAMS.map(d => `<button data-act="pbrush" data-d="${d}" style="${pipeBrush === d ? 'background:#B4432F;color:#fff;border-color:#B4432F' : ''}">${d}Ø</button>`).join('')}
      <span style="margin-left:auto">Труб: <b class="num">${(r.pipes || []).length}</b></span>
    ` : lightTool === 'chand' ? `
      <span>Тапните внутри комнаты · люстр: <b class="num">${(r.chandeliers || []).length}</b> (${PRICE.chand.p} ₽/шт)</span>
    ` : `
      <span>Длина при тапе:</span>
      ${[['full','Вся стена'],[1.5,'1,5 м'],[2.0,'2,0 м'],[2.5,'2,5 м'],[3.0,'3,0 м']].map(([val, lbl]) => `<button data-act="cpreset" data-v="${val}" style="${String(cornicePreset) === String(val) ? 'background:var(--primary);color:var(--yellow);border-color:var(--primary)' : ''}">${lbl}</button>`).join('')}
      <input class="inline-num" style="width:68px;min-height:32px;font-size:13px;text-align:center" inputmode="decimal" data-cpreset-inp value="${cornicePreset === 'full' ? '' : String(cornicePreset).replace('.', ',')}" placeholder="свой, м" aria-label="Своя длина карниза, м">
      ${(r.cornices || []).length ? `<button data-act="clearcornice" style="margin-left:auto">Убрать все</button>` : ''}
    `}
  </div>`;
  return `
  ${back('#rooms/' + v.id, 'Комнаты')}
  <div class="ph ph--room"><div><div class="eyebrow">${esc(v.addr)}</div><h1>${esc(r.name)}</h1></div>
    <button class="btn btn--o" style="min-height:42px;padding:0 14px;font-size:13px" data-act="delroom">Удалить</button></div>
  <div class="room-tabs" role="tablist">
    <button data-act="rtab" data-k="sketch" aria-pressed="${roomTab === 'sketch'}">1. Чертёж (${m(g.area*100, 1)}\u00a0м²)</button>
    <button data-act="rtab" data-k="opts" aria-pressed="${roomTab === 'opts'}">2. Опции · ${rub(roomSum)}</button>
  </div>
  <div class="editor" data-rtab="${roomTab}">
    <div class="stack editor__sketch">
      <div class="canvas">
        <div class="canvas__bar">
          <div class="seg" role="group" aria-label="Форма">
            ${[['rect','Прямоугольник'],['l','Г-образная'],['free','Свой контур']].map(([k,t]) => `<button data-act="shape" data-k="${k}" aria-pressed="${r.shape === k}">${t}</button>`).join('')}
          </div>
        </div>
        ${topSub}
        ${toolbar}
        ${toolopts}
        ${drawing(r)}
        ${qbar}
        ${wbuild}
        <div class="canvas__hint">${hint}</div>
      </div>
      <div class="metrics">
        <div class="metric"><b>${m(g.area*100)}</b><span>площадь, м²</span></div>
        <div class="metric"><b>${m(g.perim*100)}</b><span>периметр, м</span></div>
        <div class="metric"><b>${g.corners}</b><span>углов</span></div>
      </div>
      <div class="room-bar" style="margin-top:4px">
        <div><small>Эта комната</small><b>${rub(roomSum)}</b></div>
        <div class="row">
          <button class="btn btn--y" style="min-height:42px;padding:0 16px;font-size:14px" data-act="rtab" data-k="opts">Опции →</button>
        </div>
      </div>
    </div>
    <div class="card pad stack editor__opts">
      ${r.shape === 'rect' ? `<div class="dims">${dimInput('a','Сторона A')}${dimInput('b','Сторона B')}</div>` : ''}
      ${r.shape === 'l' ? `<div class="dims">${dimInput('a','Ширина A')}${dimInput('b','Глубина F')}${dimInput('c','Вырез, ширина')}${dimInput('d','Вырез, глубина')}</div>` : ''}
      ${r.shape === 'free' ? `<div class="row"><button class="btn btn--o grow" data-act="undo">Отменить точку</button><button class="btn btn--o grow" data-act="resetpts">Сбросить</button></div>` : ''}
      ${diags.length ? `<div><span class="label">Диагонали, см</span><div class="diags">${diags.map(dg => {
        const err = diagCheck(r, dg);
        return `<label class="diag-row ${err ? 'is-err' : ''}"><b>${dg.label}</b><input class="input num" inputmode="numeric" data-diag="${dg.k}" value="${dg.val}">${err ? `<span class="diag-hint">Ожидается ${err.min}–${err.max} см</span>` : ''}</label>`;
      }).join('')}</div></div>` : ''}

      <div><span class="label">Марка полотна</span>
        <div class="pick-grid">
          ${Object.entries(PRICE.material).map(([k, x]) => `<button class="pick-btn" data-act="rsel" data-k="material" data-v="${k}" aria-pressed="${r.material === k}"><b>${x.t.replace('Немецкое полотно ', '').replace('Тканевое полотно ', 'Ткань ')}</b><small>${fmt(x.p)} ₽/м²</small></button>`).join('')}
        </div>
      </div>
      <div><span class="label">Профиль</span>
        <div class="pick-grid pick-grid--3">
          ${[['std','Стандарт','в цене'],['shadow','Теневой','1 100 ₽/м'],['float','Парящий','1 300 ₽/м']].map(([k,t,p]) => `<button class="pick-btn" data-act="rsel" data-k="profile" data-v="${k}" aria-pressed="${r.profile === k}"><b>${t}</b><small>${p}</small></button>`).join('')}
        </div>
      </div>
      ${v.rooms.length > 1 ? `<button class="btn btn--o clone-btn" data-act="cloneopts" data-id="${v.id}">Применить полотно и профиль ко всем комнатам (${v.rooms.length})</button>` : ''}

      <div>
        <span class="label">Добавить в комнату</span>
        <div class="opt-chips">
          <button class="opt-chip" data-act="opt" data-k="cornice" aria-pressed="${(r.cornices || []).length > 0}">${(r.cornices || []).length ? `✓ Карнизы (${r.cornices.length})` : '+ Карниз'}</button>
          <button class="opt-chip" data-act="opt" data-k="insert" aria-pressed="${!!(r.insert && r.insert !== 'none')}">${r.insert && r.insert !== 'none' ? '✓ Вставка' : '+ Вставка'}</button>
          <button class="opt-chip" data-act="togglefilm" aria-pressed="${!!r.film}">${r.film ? '✓ Плёнка' : '+ Плёнка'}</button>
          <button class="opt-chip" data-act="opt" data-k="track" aria-pressed="${!!(r.trackType && r.trackType !== 'none')}">${r.trackType && r.trackType !== 'none' ? '✓ Трек' : '+ Трек'}</button>
          <button class="opt-chip" data-act="opt" data-k="pipes" aria-pressed="${(r.pipes && r.pipes.length > 0) || r.complexPipes > 0 || !!r._showPipes}">${(r.pipes && r.pipes.length) || r.complexPipes ? `✓ Трубы (${(r.pipes || []).length + (r.complexPipes || 0)})` : '+ Трубы'}</button>
          ${r.shape !== 'free' ? `<button class="opt-chip" data-act="togglediags" aria-pressed="${!!r.showDiags}">${r.showDiags ? '✓ Диагонали' : '+ Сложные углы'}</button>` : ''}
        </div>
      </div>

      ${(r.cornices || []).length ? `<div class="opt-box">
        ${r.cornices.map((cn, idx) => `
          <div class="stack" style="gap:8px;${idx ? 'padding-top:10px;border-top:1px solid var(--border)' : ''}">
            <div class="row" style="justify-content:space-between">
              <span class="label" style="margin:0">Карниз #${idx + 1}${cn.edge != null ? ' · стена ' + String.fromCharCode(65 + cn.edge) : ''}</span>
              <button class="btn btn--o" style="min-height:40px;min-width:40px;padding:0;font-size:13px" data-act="delcornice" data-i="${idx}" aria-label="Удалить карниз">✕</button>
            </div>
            <div class="pick-grid">
              ${[['bp40','БП-40 + гардина','1 750 ₽/м'],['pk15','ПК-15','2 900 ₽/м'],['pk14','ПК-14','3 300 ₽/м'],['pk14_led','ПК-14 с подсв.','3 300 + LED']].map(([k,t,p]) => `<button class="pick-btn" data-act="csel" data-i="${idx}" data-v="${k}" aria-pressed="${cn.type === k}"><b>${t}</b><small>${p}</small></button>`).join('')}
            </div>
            <div class="counter"><span><b style="display:block">Длина, м</b><small class="muted">${cn.edge != null && cn.autoLen !== false ? 'вся стена ' + String.fromCharCode(65 + cn.edge) : (cn.edge != null ? `<button style="border:0;background:none;padding:0;color:var(--secondary);font-weight:800;text-decoration:underline;font-size:12px" data-act="cauto" data-i="${idx}">на всю стену (${(Math.round(edgeLen(r, cn.edge)/10)/10).toFixed(1).replace('.', ',')}\u00a0м)</button>` : 'м.п.')}</small></span><span class="counter__ctl"><button data-act="ccnt" data-i="${idx}" data-k="len" data-d="-0.1" aria-label="Уменьшить длину">−</button><input class="inline-num" style="width:66px;text-align:center;min-height:42px" inputmode="decimal" data-clen="${idx}" value="${String(cn.len).replace('.', ',')}" aria-label="Длина карниза, м"><button data-act="ccnt" data-i="${idx}" data-k="len" data-d="0.1" aria-label="Увеличить длину">+</button></span></div>
            <div class="gift-row">
              ${[1.5, 2.0, 2.5, 3.0].map(val => `<button data-act="clen" data-i="${idx}" data-v="${val}" aria-pressed="${cn.autoLen === false && Number(cn.len) === val}">${String(val).replace('.', ',')} м</button>`).join('')}
              ${cn.edge != null ? `<button data-act="cauto" data-i="${idx}" aria-pressed="${cn.autoLen !== false}">Вся стена</button>` : ''}
            </div>
            ${cn.edge != null && cn.len < (edgeLen(r, cn.edge) / 100 - 0.05) ? `<div class="seg" style="width:100%;justify-content:space-between" role="group" aria-label="Положение короткого карниза">
              <button style="flex:1;min-height:36px;padding:0 8px;font-size:12.5px" data-act="calign" data-i="${idx}" data-v="left" aria-pressed="${cn.align === 'left'}">← От ${String.fromCharCode(65 + cn.edge)}</button>
              <button style="flex:1;min-height:36px;padding:0 8px;font-size:12.5px" data-act="calign" data-i="${idx}" data-v="center" aria-pressed="${(cn.align || 'center') === 'center'}">По центру</button>
              <button style="flex:1;min-height:36px;padding:0 8px;font-size:12.5px" data-act="calign" data-i="${idx}" data-v="right" aria-pressed="${cn.align === 'right'}">От ${String.fromCharCode(65 + ((cn.edge + 1) % poly(r).length))} →</button>
            </div>` : ''}
            ${(cn.type === 'pk14' || cn.type === 'pk14_led') ? `<div class="counter"><span><b style="display:block">Заглушки ПК-14</b><small class="muted">шт · 1\u00a0000\u00a0₽</small></span><span class="counter__ctl"><button data-act="ccnt" data-i="${idx}" data-k="plugs" data-d="-1" aria-label="Уменьшить заглушки">−</button><output class="num">${cn.plugs || 0}</output><button data-act="ccnt" data-i="${idx}" data-k="plugs" data-d="1" aria-label="Увеличить заглушки">+</button></span></div>` : ''}
            ${cn.type === 'pk14_led' ? `<div class="counter"><span><b style="display:block">Подсветка (5\u00a0м + блок)</b><small class="muted">шт · 4\u00a0800\u00a0₽</small></span><span class="counter__ctl"><button data-act="ccnt" data-i="${idx}" data-k="ledPacks" data-d="-1" aria-label="Уменьшить комплекты подсветки">−</button><output class="num">${cn.ledPacks || 1}</output><button data-act="ccnt" data-i="${idx}" data-k="ledPacks" data-d="1" aria-label="Увеличить комплекты подсветки">+</button></span></div>` : ''}
          </div>`).join('')}
        <button class="btn btn--o" style="min-height:40px;font-size:13px" data-act="addcornice">+ Ещё карниз</button>
      </div>` : ''}

      ${r.insert && r.insert !== 'none' ? `<div class="opt-box">
        <span class="label" style="margin:0">Вставка по периметру (${m(g.perim*100, 1)} м.п.)</span>
        <div class="pick-grid">
          ${[['white','Белая','100 ₽/м.п.'],['black','Чёрная','150 ₽/м.п.']].map(([k,t,p]) => `<button class="pick-btn" data-act="rsel" data-k="insert" data-v="${k}" aria-pressed="${r.insert === k}"><b>${t}</b><small>${p}</small></button>`).join('')}
        </div>
      </div>` : ''}

      ${r.trackType && r.trackType !== 'none' ? `<div class="opt-box">
        <span class="label" style="margin:0">Тип трека</span>
        <div class="pick-grid pick-grid--3">
          ${[['overhead','Накладной','1 940 ₽/м'],['recessed','Встраив.','4 440 ₽/м'],['magnetic','Магнитный','7 800 ₽/м']].map(([k,t,p]) => `<button class="pick-btn" data-act="rsel" data-k="trackType" data-v="${k}" aria-pressed="${r.trackType === k}"><b>${t}</b><small>${p}</small></button>`).join('')}
        </div>
        ${counter('track', 'Длина трека', 0.5, 'м.п.')}
      </div>` : ''}

      ${((r.pipes && r.pipes.length > 0) || r.complexPipes > 0 || r._showPipes) ? `<div class="opt-box">
        <div>
          <span class="label">Обход труб (550 ₽/шт) — диаметры</span>
          <div class="pipes">
            ${(r.pipes || []).length ? r.pipes.map((d, i) => `<button class="pipe-tag" data-act="delpipe" data-i="${i}" title="Удалить">${d}Ø ✕</button>`).join('') : '<span class="muted" style="font-size:13px">Выберите диаметр или ставьте на чертеже</span>'}
          </div>
          <div class="pipe-add">${PIPE_DIAMS.map(d => `<button data-act="addpipe" data-d="${d}">+ ${d}Ø</button>`).join('')}</div>
        </div>
        ${counter('complexPipes', 'Сложный обвод трубы', 1, 'шт · 650 ₽')}
      </div>` : ''}

      <div class="hr" style="margin:2px 0"></div>
      <div class="counter"><span><b style="display:block">Светильники</b><small class="muted">на чертеже · ${PRICE.light.p} ₽</small></span><span class="counter__ctl"><output class="num">${r.lights.length}</output></span></div>
      ${roomLineMeters(r) > 0 ? `<div class="counter"><span><b style="display:block">Световые линии</b><small class="muted">${fmt(PRICE.line.p)} ₽/м.п.</small></span><span class="counter__ctl"><output class="num">${roomLineMeters(r).toFixed(2).replace('.', ',')} м</output></span></div>` : ''}
      ${(roomLineMeters(r) > 0 || r.profile === 'float' || (r.cornices || []).some(c => c.type === 'pk14_led')) ? `<div class="opt-box">
        <span class="label" style="margin:0">Точка блока питания LED (доступная зона)</span>
        <div class="gift-row">${PSU_LOCS.map(loc => `<button data-act="rsel" data-k="psuLoc" data-v="${esc(loc)}" aria-pressed="${r.psuLoc === loc}">${esc(loc)}</button>`).join('')}</div>
      </div>` : ''}
      ${counter('chand', 'Люстры', 1, 'шт · 550 ₽')}

      <div class="room-bar">
        <div><small>Эта комната</small><b>${rub(roomSum)}</b></div>
        <div class="row">
          <a class="btn btn--o" style="min-height:42px;padding:0 14px;font-size:14px" href="#rooms/${v.id}">+ Ещё комната</a>
          <a class="btn btn--y" style="min-height:42px;padding:0 16px;font-size:14px" href="#estimate/${v.id}">Расчёт →</a>
        </div>
      </div>
    </div>
  </div>`;
}

function vPhotos(id) {
  const v = V(id); if (!v) return vToday();
  return `
  ${back('#visit/' + v.id, 'К замеру')}
  <div class="ph"><div><div class="eyebrow">${esc(v.addr)}</div><h1>Фото и видео</h1></div></div>
  <p class="muted" style="margin:-8px 0 18px;font-weight:600">Съёмка только с камеры: время и GPS ставятся автоматически, загрузка из галереи отключена.</p>
  ${v.rooms.length ? v.rooms.map(r => `
    <div class="card pad" style="margin-bottom:12px"><div class="row" style="margin-bottom:12px"><h2 class="grow">${esc(r.name)}</h2><span class="muted num">${r.photos || 0} фото · ${r.videos || 0} видео</span></div>
      <div class="photos">
        ${Array.from({ length: r.photos || 0 }, (_, i) => `<div class="photo"><span class="num">${hhmm((v.checkin?.at || Date.now()) + (i+1)*90e3)} · GPS ✓</span></div>`).join('')}
        ${Array.from({ length: r.videos || 0 }, (_, i) => `<div class="photo" style="background:linear-gradient(135deg,#0B3021,#194B37)"><span class="num" style="background:var(--yellow);color:var(--deep)">▶ Видео 0:18 · GPS ✓</span></div>`).join('')}
        <button class="photo photo--add" data-act="photo" data-id="${v.id}" data-r="${r.id}"><span style="display:grid;place-items:center;gap:6px">${I.cam.replace('<svg', '<svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"')}Снять фото</span></button>
        <button class="photo photo--add" data-act="video" data-id="${v.id}" data-r="${r.id}" style="border-color:var(--secondary);color:var(--primary)"><span style="display:grid;place-items:center;gap:6px"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3Z"/></svg>Снять видео</span></button>
      </div></div>`).join('') : `<div class="card pad">Сначала добавьте комнаты. <a href="#rooms/${v.id}" style="font-weight:800;text-decoration:underline">К комнатам</a></div>`}`;
}

function vEstimate(id) {
  const v = V(id); if (!v) return vToday();
  const totalLights = visitTotalLights(v), lampSum = visitLampSum(v);
  const lm = PRICE.lampModel[v.lampModel || 'none'];
  const rows = v.rooms.map(r => {
    const L = roomLines(r, v.tier);
    return `<tr class="room-h"><td colspan="3">${esc(r.name)}</td><td class="r">${rub(L.reduce((s, l) => s + l.sum, 0))}</td></tr>` +
      L.map(l => `<tr><td>${l.title}</td><td class="r">${String(l.qty).replace('.', ',')} ${l.unit}</td><td class="r">${rub(l.price)}</td><td class="r">${rub(l.sum)}</td></tr>`).join('');
  }).join('');
  return `
  ${back('#visit/' + v.id, 'К замеру')}
  <div class="ph"><div><div class="eyebrow">${esc(v.addr)}</div><h1>Расчёт</h1></div>
    <a class="btn btn--o" href="#sheet/${v.id}">${I.doc}Замерный лист PDF</a></div>
  <div class="vgrid">
    <div class="stack">
      <div class="card pad">
        <div class="scroll-x"><table class="table"><thead><tr><th>Позиция</th><th class="r">Кол-во</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="muted">Нет комнат</td></tr>'}</tbody></table></div>
      </div>

      <div class="card pad stack">
        <div class="row" style="justify-content:space-between"><h2>Светильники и лампы (товар)</h2><span class="num" style="font-weight:800;font-size:16px">${totalLights} шт → ${rub(lampSum)}</span></div>
        <div class="pick-grid">
          ${Object.entries(PRICE.lampModel).map(([k, x]) => `<button class="pick-btn" data-act="vsel" data-k="lampModel" data-v="${k}" aria-pressed="${(v.lampModel || 'none') === k}"><b>${x.t.replace(' (без поставки)', '')}</b><small>${x.p ? x.p + ' ₽/шт' : 'без поставки'}</small></button>`).join('')}
        </div>
      </div>

      <div class="card pad stack">
        <h2>Доп. работы</h2>
        ${(v.extras || []).map(x => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)"><b>${esc(x.title)}</b><span class="row"><span class="num" style="font-weight:800">${rub(x.price)}</span><button class="btn btn--o" style="min-height:44px;min-width:44px;padding:0" data-act="delextra" data-eid="${x.id}" aria-label="Удалить доп. работу">✕</button></span></div>`).join('')}
        <div class="extra-row">
          <input class="input" id="exTitle" aria-label="Название доп. работы" placeholder="Например: поменять люстру…">
          <input class="input num" id="exPrice" inputmode="numeric" aria-label="Сумма доп. работы, ₽" placeholder="₽">
          <button class="btn btn--g" data-act="addextra" aria-label="Добавить доп. работу">+</button>
        </div>
      </div>
    </div>

    <aside class="stack">
      <div class="card pad stack">
        <h2>Варианты для клиента</h2>
        <div class="tiers">${TIERS.map(t => `<button class="tier" data-act="tier" data-k="${t.id}" aria-pressed="${v.tier === t.id}"><span style="font-weight:800">${t.t}</span><small>${t.d}</small><b>${rub(visitTotal(v, t.id))}</b></button>`).join('')}</div>
        <div><span class="label">Скидка на работы</span><div class="seg">${[0, 5, 10, 15].map(d => `<button data-act="disc" data-k="${d}" aria-pressed="${(v.discount || 0) === d}">${d ? '−' + d + '%' : 'нет'}</button>`).join('')}</div></div>
        ${(v.discount || 0) > 5 ? `<div class="alert-banner alert-banner--warn" style="padding:10px 12px;font-size:13px"><div><b>Скидка −${v.discount}% ${v.discApproved ? 'согласована РОП ✓' : 'требует согласования РОП'}</b>Альтернатива без потери маржи: закрепите подарок клиенту ниже.</div></div>` : ''}
        <div><span class="label">Подарок вместо скидки</span><div class="gift-row">${GIFT_PRESETS.map(g => `<button data-act="gift" data-id="${v.id}" data-k="${esc(g)}" aria-pressed="${v.gift === g}">${esc(g)}</button>`).join('')}</div></div>
        <div class="hr" style="margin:0"></div>
        <div class="total"><span class="muted" style="font-weight:700">Итого</span><b>${rub(visitTotal(v))}</b></div>
        ${lm.p > 0 && totalLights ? `<small class="muted num">Включая ${lm.t} (${totalLights} шт): ${rub(lampSum)}</small>` : ''}
        <a class="btn btn--y btn--block" href="#result/${v.id}">К итогу визита</a>
      </div>
    </aside>
  </div>`;
}

function vSheet(id) {
  const v = V(id); if (!v) return vToday();
  const totalLights = visitTotalLights(v), lampSum = visitLampSum(v);
  const lm = PRICE.lampModel[v.lampModel || 'none'];
  const workRows = v.rooms.map(r => {
    const L = roomLines(r, v.tier);
    return `<tr style="background:#f3f6f4"><td colspan="3"><b>${esc(r.name)}</b> (${m(roomCalc(r).area*100, 1)} м², периметр ${m(roomCalc(r).perim*100, 1)} м)</td><td class="r"><b>${rub(L.reduce((s, l) => s + l.sum, 0))}</b></td></tr>` +
      L.map(l => `<tr><td>${l.title}</td><td class="r">${String(l.qty).replace('.', ',')} ${l.unit}</td><td class="r">${rub(l.price)}</td><td class="r">${rub(l.sum)}</td></tr>`).join('');
  }).join('');
  return `
  <div class="no-print">
    ${back('#estimate/' + v.id, 'К расчёту')}
    <div class="ph"><div><div class="eyebrow">Печатная форма</div><h1>Замерный лист</h1></div>
      <div class="row" style="flex-wrap:wrap">
        <button class="btn btn--g" data-act="share" data-id="${v.id}">${I.send}Поделиться</button>
        <a class="btn btn--o" href="https://wa.me/${v.phone.replace(/\D/g, '')}?text=${encodeURIComponent('Замерный лист «Всем потолок» (' + v.addr + '): итого ' + rub(visitTotal(v)))}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn btn--o" href="https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent('Замерный лист «Всем потолок» (' + v.addr + '): итого ' + rub(visitTotal(v)))}" target="_blank" rel="noopener">Telegram</a>
        <button class="btn btn--y" data-act="print">${I.doc}PDF / Печать</button>
      </div></div>
  </div>
  <div class="sheet-wrap">
    <div class="sheet">
      <div class="sheet__bar">Замерный лист (Приложение № 1 к Договору подряда)</div>
      <div class="sheet__body">
        <table class="sheet__meta">
          <tr><td>Заказчик</td><td>${esc(v.client)}</td></tr>
          <tr><td>Тел., e-mail</td><td>${esc(v.phone)}</td></tr>
          <tr><td>Адрес</td><td>${fullAddr(v)}</td></tr>
        </table>
        ${(v.techTags && v.techTags.length) ? `<div class="sheet__tags">${v.techTags.map(t => `<span class="chip chip--d">${esc(t)}</span>`).join('')}</div>` : ''}
        <table class="sheet__table">
          <thead><tr><th>Позиция</th><th class="r">Кол-во</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead>
          <tbody>
            ${workRows}
            ${lm.p > 0 && totalLights ? `<tr><td><b>${lm.t}</b></td><td class="r">${totalLights} шт</td><td class="r">${rub(lm.p)}</td><td class="r"><b>${rub(lampSum)}</b></td></tr>` : ''}
            ${(v.extras || []).map(x => `<tr><td>${esc(x.title)}</td><td class="r">1 шт</td><td class="r">${rub(x.price)}</td><td class="r">${rub(x.price)}</td></tr>`).join('')}
          </tbody>
        </table>
        <div class="sheet__total">
          ${v.discount ? `<span class="muted">Скидка −${v.discount}%</span>` : ''}
          <span>Итого к оплате:</span>
          <b>${rub(visitTotal(v))}</b>
        </div>
        <div class="trust-box">
          <b>Фиксация цены и гарантии:</b> итоговая стоимость «под ключ» (включая базовые 4 угла и стеновой профиль — 0 ₽ скрытых доплат${v.gift ? `; подарок: ${esc(v.gift)}` : ''}) зафиксирована и не меняется в процессе монтажа. Гарантия: <b>15 лет</b> на полотно и <b>3 года</b> на монтажные работы.<br>
          <b>Подготовка комнаты:</b> достаточно освободить 1–1,5 м вдоль стен, выносить мебель целиком не нужно — мы укроем её плёнкой.
        </div>
        ${(() => {
          const st = v.installed ? 4 : v.outcome === 'contract' ? 2 : 0;
          const labels = [['1. Замер','выполнен'],['2. Раскрой','в цехе'],['3. Бригада','назначена'],['4. Монтаж','на объекте'],['5. Приёмка','и гарантия']];
          return `<div class="tracker no-print">${labels.map(([a, b], i) => `<div class="tracker__step ${i < st ? 'is-done' : i === st ? 'is-cur' : ''}"><b>${a}</b>${b}</div>`).join('')}</div>`;
        })()}
        <div class="sheet__sketches">
          ${v.rooms.map(r => {
            const g = roomCalc(r);
            return `<div class="sheet__sketch"><h3><span>${esc(r.name)}</span><span class="num">${m(g.area*100, 1)} м²</span></h3>${drawing(r, { idAttr: '' })}</div>`;
          }).join('')}
        </div>
        <div class="sheet__sign">
          <div>Замерщик: ${esc(v.measurer || 'Айдар Г.')} _________________</div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span>Заказчик: ${esc(v.client)}</span>${v.signature ? `<img src="${v.signature}" alt="Подпись клиента" style="height:44px;width:auto;vertical-align:middle">` : '<span>_________________</span>'}</div>
        </div>
      </div>
      <div class="sheet__foot"></div>
    </div>
  </div>`;
}

function vResult(id) {
  const v = V(id); if (!v) return vToday();
  return `
  ${back('#visit/' + v.id, 'К замеру')}
  <div class="ph"><div><div class="eyebrow">${esc(v.addr)} · ${rub(visitTotal(v))}</div><h1>Итог визита</h1></div></div>
  <div class="vgrid">
    <div class="stack">
      <div class="outcomes">
        ${[['contract','Договор','✓'],['thinking','Думает','…'],['refused','Отказ','✕']].map(([k,t,s]) => `<button class="outcome" data-act="outcome" data-k="${k}" data-v="${k}" aria-pressed="${v.outcome === k}"><span style="font:700 20px var(--head)">${s}</span>${t}</button>`).join('')}
      </div>
      ${v.outcome === 'refused' ? `<div class="card pad"><span class="label">Причина отказа (обязательно)</span><div class="reasons">${REASONS.map(x => `<button data-act="reason" data-k="${x}" aria-pressed="${v.reason === x}">${x}</button>`).join('')}</div>${!v.reason ? '<small class="down" style="display:block;margin-top:8px;font-weight:700">Выберите причину, чтобы закрыть визит в чек-листе</small>' : ''}</div>` : ''}
      ${v.outcome === 'thinking' ? `<div class="card pad stack"><label><span class="label">Перезвонить</span><input class="input" type="date" data-callback value="${esc(v.callbackDate || '')}"></label><small class="muted">${v.callbackAt ? `Сохранено в CRM: <b>${esc(v.callbackAt)}</b>` : 'Задача на перезвон появится у менеджера.'}</small></div>` : ''}
      ${v.outcome === 'contract' ? `
        <div class="card pad stack">
          <label><span class="label">Предоплата, ₽</span><input class="input num" inputmode="numeric" data-prepay value="${v.prepay || ''}" placeholder="0"></label>
          <div class="trust-checks">
            <label class="trust-check"><input type="checkbox" checked><span>Бренд полотна и чертёж с проекцией проверены</span></label>
            <label class="trust-check"><input type="checkbox" checked><span>Итоговая цена «под ключ» зафиксирована, скрытых доплат нет</span></label>
            <label class="trust-check"><input type="checkbox" checked><span>Памятка по подготовке комнаты (1–1,5 м вдоль стен) получена</span></label>
          </div>
          <div><span class="label">Подпись клиента${v.signature ? ' · сохранена ✓' : ''}</span><div class="sign"><canvas id="sign"></canvas><span>Распишитесь пальцем</span></div></div>
          <div class="row"><button class="btn btn--o grow" data-act="clearsign">Очистить</button><a class="btn btn--g grow" href="#sheet/${v.id}">${I.doc}Замерный лист PDF</a></div>
        </div>` : ''}
    </div>
    <aside class="card pad stack">
      <h2>Отправить клиенту</h2>
      <p class="muted" style="margin:0;font-size:14px;font-weight:600">Замерный лист с чертежами и вариантами цены уйдёт в WhatsApp или Telegram клиента.</p>
      <button class="btn btn--g btn--block" data-act="sendkp">${I.send}Отправить КП</button>
      <a class="btn btn--y btn--block" href="#visit/${v.id}">Готово</a>
    </aside>
  </div>`;
}

function vPrice() {
  const isBoss = activeRole === 'boss';
  const sections = [
    ['Полотна (цена зависит от марки)', Object.entries(PRICE.material).map(([k, x]) => ({ ...x, u: 'м²', pk: 'material.' + k }))],
    ['Профили и вставка по периметру', [...Object.entries(PRICE.profile).filter(([, x]) => x.p > 0).map(([k, x]) => ({ ...x, pk: 'profile.' + k })), ...Object.entries(PRICE.insert).filter(([, x]) => x.p > 0).map(([k, x]) => ({ ...x, pk: 'insert.' + k })), { ...PRICE.film, pk: 'film' }].map(x => ({ ...x, u: 'м.п.' }))],
    ['Карнизы и ниши', [...Object.entries(PRICE.cornice).filter(([, x]) => x.p > 0).map(([k, x]) => ({ ...x, u: 'м.п.', pk: 'cornice.' + k })), { ...PRICE.gardina, pk: 'gardina' }, { ...PRICE.pkPlug, pk: 'pkPlug' }, { ...PRICE.pkLedPack, pk: 'pkLedPack' }]],
    ['Треки и световые линии', [{ ...PRICE.line, pk: 'line' }, ...Object.entries(PRICE.trackType).filter(([, x]) => x.p > 0).map(([k, x]) => ({ ...x, u: 'м.п.', pk: 'trackType.' + k }))]],
    ['Работы', [{ ...PRICE.light, pk: 'light' }, { ...PRICE.chand, pk: 'chand' }, { ...PRICE.pipe, pk: 'pipe' }, { ...PRICE.pipeComplex, pk: 'pipeComplex' }, { ...PRICE.corner, pk: 'corner' }]],
    ['Светильники и лампы (товар)', Object.entries(PRICE.lampModel).filter(([, x]) => x.p > 0).map(([k, x]) => ({ ...x, u: 'шт', pk: 'lampModel.' + k }))],
  ];
  return `
  ${roleMobBar()}
  <div class="ph"><div><div class="eyebrow">${isBoss ? 'Режим директора · цены обновляются сразу во всех сметах' : 'Справочник по вашим бланкам'}</div><h1>Прайс</h1></div></div>
  <div class="card pad">
  <div class="scroll-x"><table class="table"><thead><tr><th>Позиция</th><th class="r">Ед.</th><th class="r">Цена</th></tr></thead><tbody>
  ${sections.map(([title, items]) => `<tr class="room-h"><td colspan="3">${title}</td></tr>` + items.map(x => `<tr><td>${x.t}</td><td class="r">${x.u}</td><td class="r">${isBoss ? `<input class="inline-num" inputmode="numeric" data-pricekey="${x.pk}" value="${x.p}" aria-label="${esc(x.t)}">` : rub(x.p)}</td></tr>`).join('')).join('')}
  </tbody></table></div></div>`;
}

function vBoss() {
  const feed = [];
  S.visits.forEach(v => {
    if (v.checkin) feed.push({ t: v.checkin.at, h: `<b>${esc(v.measurer || 'Айдар Г.')}</b> на месте: ${esc(v.addr)} <span class="chip chip--g">GPS ${v.checkin.dist} м</span>` });
    if (v.checkout) feed.push({ t: v.checkout.at, h: `<b>${esc(v.measurer || 'Айдар Г.')}</b> закрыл замер: ${esc(v.addr)}, ${statusChip(v)} <span class="num">${v.outcome === 'contract' ? rub(visitTotal(v)) : ''}</span>` });
  });
  const now = Date.now();
  feed.push(
    { t: now - 3.9 * 3600e3, h: '<b>Руслан М.</b> на месте: ул. Гвардейская, 33 <span class="chip chip--g">GPS 15 м</span>' },
    { t: now - 2.6 * 3600e3, h: '<b>Ильнар С.</b> на месте: ул. Амирхана, 21 <span class="chip chip--r">GPS 2,4 км от адреса</span>' },
    { t: now - 2.35 * 3600e3, h: '<b>Ильнар С.</b> закрыл замер за 14 мин: <span class="chip chip--r">Отказ · Дорого</span> <span class="chip chip--r">мало фото</span>' },
    { t: now - 1.2 * 3600e3, h: '<b>Руслан М.</b> опаздывает на ул. Фатыха Амирхана, 10 <span class="chip chip--y">+25 мин</span>' },
  );
  feed.sort((a, b) => b.t - a.t);
  const team = [
    ['Айдар Г.', 14, 8, 44100, 52, 0], ['Руслан М.', 13, 6, 39800, 41, 1], ['Ильнар С.', 11, 3, 36500, 18, 3],
  ];
  const reasons = [['Дорого', 41], ['Сравнивает цены', 27], ['Не устроили сроки', 14], ['Ремонт не готов', 10], ['Другое', 8]];
  return `
  ${roleMobBar()}
  <div class="ph"><div><div class="eyebrow">Руководитель · эта неделя</div><h1>Контроль замеров</h1></div>
    <button class="btn btn--o" data-act="reset">Сбросить демо</button></div>
  <div class="kpis--5">
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Замеров</span><b>38</b><small class="up">+12% к прошлой</small></div>
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Конверсия в договор</span><b>45%</b><small class="up">+4 п.п.</small></div>
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Средний чек</span><b class="num">${rub(41200)}</b><small class="down">−3%</small></div>
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Валовая маржа</span><b>41%</b><small class="up">цель ≥ 38%</small></div>
    <div class="card kpi" style="background:var(--primary);border-color:var(--primary);color:#fff"><span style="font-weight:700;font-size:13px;color:#B5C4BC">Договоров на сумму</span><b class="num" style="color:var(--yellow)">${rub(700400)}</b><small style="color:#B5C4BC">17 договоров</small></div>
  </div>
  <div class="redflags">
    <div class="redflag"><span>GPS-аномалия: Ильнар С. отметился в 2,4 км от адреса (ул. Амирхана, 21) и закрыл визит за 14 мин</span><span class="chip chip--r">Разобрать</span></div>
    ${S.visits.filter(v => (v.discount || 0) > 5 && !v.discApproved).map(v => `<div class="redflag"><span>Скидка −${v.discount}% по адресу ${esc(v.addr)} (${esc(v.measurer || 'Айдар Г.')}) — выше лимита 5%</span><span class="row" style="gap:6px"><button class="btn btn--g" style="min-height:36px;padding:0 12px;font-size:13px" data-act="appdisc" data-id="${v.id}">Согласовать</button><button class="btn btn--o" style="min-height:36px;padding:0 12px;font-size:13px" data-act="rejdisc" data-id="${v.id}">Сбросить на 5%</button></span></div>`).join('')}
    ${S.visits.flatMap(v => (v.instExtras || []).filter(x => x.status === 'pending').map(x => `<div class="redflag"><span>Допработа бригады (${esc(v.addr)}): ${esc(x.title)} · ${rub(x.price)}</span><span class="row" style="gap:6px"><button class="btn btn--g" style="min-height:36px;padding:0 12px;font-size:13px" data-act="appinstex" data-id="${v.id}" data-eid="${x.id}">Согласовать</button><button class="btn btn--o" style="min-height:36px;padding:0 12px;font-size:13px" data-act="rejinstex" data-id="${v.id}" data-eid="${x.id}">Отклонить</button></span></div>`)).join('')}
  </div>
  <div class="card pad" style="margin-bottom:16px"><h2 style="margin-bottom:12px">Замерщики</h2>
    <div class="scroll-x"><table class="table"><thead><tr><th>Сотрудник</th><th class="r">Замеры</th><th class="r">Договоры</th><th class="r">Конверсия</th><th class="r">Ср. чек</th><th class="r">На объекте</th><th class="r">Опоздания</th></tr></thead><tbody>
    ${team.map(([n, z, d, c, t, late]) => { const conv = Math.round(d / z * 100); return `<tr><td style="font-weight:800">${n}</td><td class="r">${z}</td><td class="r">${d}</td><td class="r"><span class="chip ${conv >= 45 ? 'chip--g' : conv < 30 ? 'chip--r' : ''}">${conv}%</span></td><td class="r">${rub(c)}</td><td class="r">${t < 25 ? `<span class="chip chip--r">${t} мин</span>` : t + ' мин'}</td><td class="r">${late}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="muted" style="font-size:13px;font-weight:600;margin:12px 0 0">Красным отмечено то, что стоит разобрать: низкая конверсия, подозрительно короткие визиты, отметка далеко от адреса.</p>
  </div>
  <div class="bgrid">
    <div class="card pad"><h2 style="margin-bottom:14px">Причины отказов</h2>
      <div class="bars">${reasons.map(([t, p]) => `<div class="bar"><span>${t}</span><span class="num muted">${p}%</span><i style="--w:${p}%"></i></div>`).join('')}</div></div>
    <div class="card pad"><h2 style="margin-bottom:6px">Лента сегодня</h2><p class="muted" style="font-size:13px;font-weight:600;margin:0 0 6px">То же самое дублируется в Telegram-чат.</p>
      <ul class="feed">${feed.map(f => `<li><time>${hhmm(f.t)}</time><div>${f.h}</div></li>`).join('')}</ul></div>
  </div>
  <div class="card pad stack" style="margin-top:16px">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
      <div>
        <h2>Журнал звонков · ВАТС Летай</h2>
        <div class="muted" style="font-size:13px;font-weight:600;margin-top:2px">Все входящие, исходящие и записи разговоров · вебхук <code>/api/vats/letai</code></div>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="chip ${vatsState.configured ? 'chip--g' : 'chip--y'}">${vatsState.configured ? 'АТС Летай: подключена' : 'АТС Летай: ждёт ключи .env'}</span>
        <div class="seg" role="group">
          <button style="min-height:34px;padding:0 11px;font-size:12.5px" data-act="callflt" data-k="all" aria-pressed="${bossCallFilter === 'all'}">Все (${allCalls().length})</button>
          <button style="min-height:34px;padding:0 11px;font-size:12.5px" data-act="callflt" data-k="missed" aria-pressed="${bossCallFilter === 'missed'}">Пропущенные (${allCalls().filter(c => c.status === 'missed').length})</button>
          <button style="min-height:34px;padding:0 11px;font-size:12.5px" data-act="callflt" data-k="rec" aria-pressed="${bossCallFilter === 'rec'}">С записью (${allCalls().filter(c => c.link).length})</button>
        </div>
      </div>
    </div>
    <div class="calls-box">
      ${(() => {
        const list = allCalls().filter(c => bossCallFilter === 'missed' ? c.status === 'missed' : bossCallFilter === 'rec' ? !!c.link : true);
        return list.length ? list.slice(0, 12).map(c => renderCallRow(c, true)).join('') : '<div class="muted" style="font-size:13px">Звонков по этому фильтру пока нет.</div>';
      })()}
    </div>
  </div>`;
}

function buildProcurement(visits) {
  const groups = {
    canvas: {},   // марка -> м²
    profile: {},  // тип профиля / вставка / плёнка -> { u, qty }
    cornice: {},  // карнизы, гардина, заглушки, подсветка -> { u, qty }
    light: {},    // светильники, платформы, люстры, линии, треки -> { u, qty }
    pipes: {},    // диаметры труб -> шт
  };
  const add = (g, name, qty, u) => {
    if (!qty || qty <= 0) return;
    if (!groups[g][name]) groups[g][name] = { qty: 0, u };
    groups[g][name].qty = Math.round((groups[g][name].qty + qty) * 100) / 100;
  };
  visits.forEach(v => {
    const tLights = visitTotalLights(v);
    const lm = PRICE.lampModel[v.lampModel || 'none'];
    if (lm && lm.p > 0 && tLights > 0) add('light', lm.t, tLights, 'шт');
    v.rooms.forEach(r => {
      const g = roomCalc(r);
      add('canvas', PRICE.material[r.material].t, g.area, 'м²');
      const profName = r.profile === 'std' ? 'Багет стеновой стандартный' : PRICE.profile[r.profile].t;
      add('profile', profName, g.perim, 'м.п.');
      if (r.insert && r.insert !== 'none') add('profile', PRICE.insert[r.insert].t, g.perim, 'м.п.');
      if (r.film) add('profile', 'Укрывная плёнка', g.perim, 'м.п.');
      (r.cornices || []).forEach(cn => {
        if (!cn.type || cn.type === 'none' || !(cn.len > 0)) return;
        if (cn.type === 'bp40') {
          add('cornice', 'Профиль БП-40 (скрытая ниша)', cn.len, 'м.п.');
          add('cornice', 'Гардина 2-рядная к БП-40', cn.len, 'м.п.');
        } else {
          add('cornice', 'Карниз ' + (cn.type === 'pk14_led' ? 'ПК-14' : PRICE.cornice[cn.type].t), cn.len, 'м.п.');
          add('cornice', 'Монтажные уголки и бегунки к ПК', Math.ceil(cn.len * 3), 'шт');
        }
        if ((cn.type === 'pk14' || cn.type === 'pk14_led') && cn.plugs > 0) add('cornice', 'Торцевые заглушки ПК-14', cn.plugs, 'шт');
        if (cn.type === 'pk14_led') add('cornice', 'Комплект подсветки 5 м + блок питания', cn.ledPacks > 0 ? cn.ledPacks : Math.ceil(cn.len / 5), 'шт');
      });
      if (r.lights.length) add('light', 'Платформа + термокольцо GX53', r.lights.length, 'шт');
      if (r.chand > 0) add('light', 'Закладная под люстру', r.chand, 'шт');
      const lm2 = roomLineMeters(r);
      if (lm2 > 0) {
        add('light', 'Световая линия (профиль + рассеиватель + лента)', lm2, 'м.п.');
        add('light', 'Блок питания LED 24V (запас мощности +20%)', Math.max(1, Math.ceil(lm2 / 5)), 'шт');
      }
      if (r.profile === 'float') add('light', 'Блок питания LED 24V для парящего (запас +20%)', Math.max(1, Math.ceil(g.perim / 10)), 'шт');
      if (r.trackType && r.trackType !== 'none' && r.track > 0) add('light', PRICE.trackType[r.trackType].t, r.track, 'м.п.');
      (r.pipes || []).forEach(d => add('pipes', `Обвод трубы ${d}Ø`, 1, 'шт'));
      if (r.complexPipes > 0) add('pipes', 'Сложный обвод трубы (комплект)', r.complexPipes, 'шт');
    });
  });
  const wideRoom = visits.some(v => v.rooms.some(r => Math.min(r.dims?.a || 0, r.dims?.b || 0) > 320));
  return [
    ['Полотна (с учётом усадки 7–9%)', Object.entries(groups.canvas).map(([t, x]) => ({ t, qty: x.qty, u: x.u, note: `раскрой с усадкой ≈ ${(x.qty * 0.92).toFixed(1).replace('.', ',')} м²${wideRoom ? ' · есть ширина >3,2 м (рулон 3,6/5,0 м)' : ''}` }))],
    ['Профили, вставка, плёнка (хлысты 2,5 м +7% подрезка)', Object.entries(groups.profile).map(([t, x]) => ({ t, qty: x.qty, u: x.u, note: t.includes('Багет') || t.includes('Профиль') || t.includes('Теневой') || t.includes('Парящий') ? `${Math.ceil(x.qty * 1.07 / 2.5)} хлыстов по 2,5 м` : '' }))],
    ['Карнизы и комплектующие (ПК в хлыстах 3,2 м)', Object.entries(groups.cornice).map(([t, x]) => ({ t, qty: x.qty, u: x.u, note: t.includes('ПК-') ? `${Math.ceil(x.qty * 1.05 / 3.2)} хлыстов по 3,2 м` : '' }))],
    ['Освещение, линии, треки', Object.entries(groups.light).map(([t, x]) => ({ t, qty: x.qty, u: x.u, note: '' }))],
    ['Обводы труб', Object.entries(groups.pipes).map(([t, x]) => ({ t, qty: x.qty, u: x.u, note: '' }))],
  ].filter(([, items]) => items.length > 0);
}

function getBuyVisits() {
  const withRooms = S.visits.filter(v => v.rooms.length > 0);
  if (buySelected === null) {
    buySelected = new Set(withRooms.filter(v => v.outcome === 'contract' && !v.installed).map(v => v.id));
  }
  return { withRooms, selected: withRooms.filter(v => buySelected.has(v.id)) };
}

function vBuy() {
  const { withRooms, selected: scopeVisits } = getBuyVisits();
  const sections = buildProcurement(scopeVisits);
  const allItems = sections.flatMap(([, items]) => items);
  const boughtCount = allItems.filter(it => boughtSet.has(it.t)).length;
  const totalArea = scopeVisits.reduce((s, v) => s + visitArea(v), 0);
  const totalRev = scopeVisits.reduce((s, v) => s + visitTotal(v), 0);

  return `
  ${roleMobBar()}
  <div class="ph">
    <div><div class="eyebrow">Владелец · комплектация и закуп</div><h1>Смета для закупа</h1></div>
    <div class="row no-print" style="flex-wrap:wrap">
      <button class="btn btn--g" data-act="copybuy" ${scopeVisits.length ? '' : 'disabled'}>${I.send}Скопировать поставщику</button>
      <button class="btn btn--y" data-act="print" ${scopeVisits.length ? '' : 'disabled'}>${I.doc}Печать / PDF</button>
    </div>
  </div>
  <div class="card pad stack no-print" style="margin-bottom:16px">
    <div class="row" style="flex-wrap:wrap;justify-content:space-between">
      <span class="label" style="margin:0">Выберите заказы в закуп (отмечено ${scopeVisits.length} из ${withRooms.length})</span>
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <button class="btn btn--o" style="min-height:40px;padding:0 12px;font-size:13px" data-act="buyall" data-k="contracts">Активные договоры</button>
        <button class="btn btn--o" style="min-height:40px;padding:0 12px;font-size:13px" data-act="buyall" data-k="all">Выбрать все</button>
        <button class="btn btn--o" style="min-height:40px;padding:0 12px;font-size:13px" data-act="buyall" data-k="none">Снять все</button>
      </div>
    </div>
    <div class="opt-chips">
      ${withRooms.map(v => {
        const on = buySelected.has(v.id);
        const st = v.outcome === 'contract' ? 'Договор' : v.status === 'on_site' ? 'На объекте' : 'Замер';
        return `<button class="opt-chip" data-act="buytoggle" data-id="${v.id}" aria-pressed="${on}">${on ? '☑' : '☐'} ${esc(v.addr)} · ${st} (${visitArea(v).toFixed(1).replace('.', ',')} м²)</button>`;
      }).join('')}
    </div>
  </div>
  <div class="kpis">
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Объектов в закупе</span><b>${scopeVisits.length}</b><small class="muted">${scopeVisits.reduce((s, v) => s + v.rooms.length, 0)} комнат</small></div>
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Всего полотна</span><b class="num">${totalArea.toFixed(1).replace('.', ',')} м²</b><small class="muted">с запасом ≈ ${(totalArea * 1.1).toFixed(1).replace('.', ',')} м²</small></div>
    <div class="card kpi"><span class="muted" style="font-weight:700;font-size:13px">Позиций к закупу</span><b>${boughtCount}/${allItems.length}</b><small class="${boughtCount === allItems.length && allItems.length ? 'up' : 'muted'}">отмечено купленным</small></div>
    <div class="card kpi" style="background:var(--primary);border-color:var(--primary);color:#fff"><span style="font-weight:700;font-size:13px;color:#B5C4BC">Сумма договоров</span><b class="num" style="color:var(--yellow)">${rub(totalRev)}</b><small style="color:#B5C4BC">выручка по выборке</small></div>
  </div>
  ${sections.length ? `<div class="card pad"><div class="scroll-x"><table class="table">
    <thead><tr><th class="no-print" style="width:36px"></th><th>Позиция для закупа</th><th>Примечание</th><th class="r">Нужно</th><th class="r no-print">На складе</th><th class="r">К заказу</th></tr></thead>
    <tbody>
      ${sections.map(([title, items]) => `<tr class="room-h"><td colspan="6">${title}</td></tr>` + items.map(it => {
        const ok = boughtSet.has(it.t);
        const stock = (S.stock && S.stock[it.t]) || 0;
        const need = Math.max(0, Math.round((it.qty - stock) * 100) / 100);
        return `<tr style="${ok ? 'opacity:.5;text-decoration:line-through' : ''}">
          <td class="no-print"><label class="chk-hit"><input type="checkbox" data-buychk="${esc(it.t)}" aria-label="Отметить купленным: ${esc(it.t)}" ${ok ? 'checked' : ''}></label></td>
          <td style="font-weight:700">${esc(it.t)}</td>
          <td class="muted" style="font-size:13px">${esc(it.note)}</td>
          <td class="r">${String(it.qty).replace('.', ',')}\u00a0${it.u}</td>
          <td class="r no-print"><input class="inline-num" style="width:72px" inputmode="decimal" data-stock="${esc(it.t)}" value="${stock || ''}" placeholder="0"></td>
          <td class="r" style="font-weight:800;color:${need === 0 ? 'var(--secondary)' : 'inherit'}">${String(need).replace('.', ',')}\u00a0${it.u}</td>
        </tr>`;
      }).join('')).join('')}
    </tbody>
  </table></div></div>` : `<div class="card pad">Отметьте нужные заказы выше — смета для закупа соберётся автоматически.</div>`}`;
}

function vTeam() {
  const staff = S.staff || [];
  const roleLabel = { measurer: 'Замерщик', manager: 'Менеджер', installer: 'Монтажник', boss: 'Директор' };
  const roleChip = { measurer: 'chip--g', manager: 'chip--y', installer: 'chip--d', boss: 'chip--d' };
  const modal = !showStaffModal ? '' : `<div class="modal-bg" data-act="closestaff">
    <form class="modal" id="newStaffForm" onclick="event.stopPropagation()" novalidate>
      <div class="row" style="justify-content:space-between"><h2>Добавить сотрудника</h2><button type="button" class="btn btn--o" style="min-height:44px;min-width:44px;padding:0" data-act="closestaff" aria-label="Закрыть">✕</button></div>
      <label><span class="label">Имя и фамилия *</span><input class="input" name="name" required autocomplete="name" placeholder="Тимур В.…"></label>
      <label><span class="label">Телефон *</span><input class="input" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="+7 917 000-00-00…"></label>
      <label><span class="label">PIN-код для входа (4 цифры) *</span><input class="input num" name="pin" inputmode="numeric" maxlength="8" value="${Math.floor(1000 + Math.random() * 9000)}" required></label>
      <label><span class="label">Роль</span><select class="select" name="role">
        <option value="measurer">Замерщик (только свои замеры)</option>
        <option value="manager">Менеджер (заявки и дожим)</option>
        <option value="installer">Монтажник (техзадания)</option>
        <option value="boss">Директор (полный доступ)</option>
      </select></label>
      <div class="row"><button type="button" class="btn btn--o grow" data-act="closestaff">Отмена</button><button type="submit" class="btn btn--y grow">Создать доступ</button></div>
    </form>
  </div>`;
  return `
  ${roleMobBar()}
  <div class="ph"><div><div class="eyebrow">Директор · управление доступами</div><h1>Сотрудники</h1></div>
    <button class="btn btn--y" data-act="openstaff">${I.plus}Добавить сотрудника</button></div>
  <div class="stack">
    ${staff.map(u => `
      <div class="card pad row" style="justify-content:space-between;flex-wrap:wrap;gap:12px;${u.active ? '' : 'opacity:.55'}">
        <div class="row" style="gap:12px">
          <span class="avatar" style="${u.active ? '' : 'background:#d5dcd8;color:#718078'}">${esc(u.name.split(' ').map(w => w[0]).join('').slice(0, 2))}</span>
          <div>
            <div style="font-weight:800;font-size:16px">${esc(u.name)} <span class="chip ${roleChip[u.role] || ''}" style="margin-left:6px">${roleLabel[u.role] || u.role}</span> ${u.active ? '' : '<span class="chip chip--r">Заблокирован</span>'}</div>
            <div class="muted" style="font-size:13px;margin-top:2px">${esc(u.phone)} · PIN: <b class="num">${esc(u.pin || '1111')}</b> · ${esc(u.device || 'ещё не входил')}</div>
          </div>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${u.active ? `<button class="btn btn--o" style="min-height:40px;padding:0 14px;font-size:13px" data-act="setpin" data-uid="${u.id}">Сменить PIN</button>` : ''}
          ${u.active ? `<button class="btn btn--o" style="min-height:40px;padding:0 14px;font-size:13px" data-act="invite" data-uid="${u.id}">${I.send}Ссылка-вход</button>` : ''}
          ${u.id !== 'boss0' ? `<button class="btn ${u.active ? 'btn--o' : 'btn--g'}" style="min-height:40px;padding:0 14px;font-size:13px;${u.active ? 'color:var(--danger)' : ''}" data-act="togglestaff" data-uid="${u.id}">${u.active ? 'Заблокировать' : 'Вернуть доступ'}</button>` : ''}
        </div>
      </div>`).join('')}
  </div>
  ${modal}`;
}

/* ---------- Навигация по ролям ---------- */
const NAV_ICONS = {
  today: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  crm:   '<svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.35 1.9.68 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.33 1.85.56 2.81.68A2 2 0 0 1 22 16.92Z"/></svg>',
  price: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  boss:  '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  buy:   '<svg viewBox="0 0 24 24"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 3H2"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></svg>',
  team:  '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  inst:  '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9Z"/></svg>',
};
function updateShell(navKey) {
  const nav = document.getElementById('nav');
  const isMob = window.innerWidth < 900;
  const items = activeRole === 'boss'
    ? (isMob
      ? [['boss','Контроль','boss'], ['buy','Закуп','buy'], ['crm','Дожим','crm'], ['today','Замеры','today']]
      : [['boss','Контроль','boss'], ['buy','Закуп','buy'], ['crm','Дожим','crm'], ['today','Все замеры','today'], ['team','Сотрудники','team'], ['price','Прайс','price']])
    : activeRole === 'manager'
    ? [['crm','Дожим','crm'], ['today','Замеры','today'], ['price','Прайс','price']]
    : activeRole === 'installer'
    ? [['installs','Монтажи','inst'], ['price','Прайс','price']]
    : [['today','Сегодня','today'], ['price','Прайс','price']];
  nav.style.gridTemplateColumns = `repeat(${items.length}, 1fr)`;
  nav.innerHTML = items.map(([k, t, ic]) => `<a href="#${k}" data-nav="${k}" class="${navKey === k ? 'is-active' : ''}">${NAV_ICONS[ic]}<span>${t}</span></a>`).join('');
  const roleSub = { boss: 'директор · полный доступ', manager: 'менеджер · заявки и дожим', measurer: 'замерщик · Казань', installer: 'монтажник · бригада' }[activeRole] || '';
  const uName = (authUser && authUser.name) || (ROLES[activeRole] && ROLES[activeRole].name) || 'Сотрудник';
  const uAv = uName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const su = document.getElementById('sideUser');
  if (su) su.innerHTML = `<span class="avatar">${esc(uAv)}</span><span><b>${esc(uName)}</b><small>${esc(roleSub)}</small></span>`;

  // Нативная мобильная шапка (App Bar)
  const mbar = document.getElementById('mbar');
  if (mbar) {
    const backMap = {
      visit: '#today', rooms: '#visit/' + current.a, room: '#rooms/' + current.a,
      photos: '#visit/' + current.a, estimate: '#visit/' + current.a,
      sheet: '#estimate/' + current.a, result: '#visit/' + current.a, install: '#installs',
    };
    const titleMap = {
      today: activeRole === 'boss' || activeRole === 'manager' ? 'Все замеры' : 'Мои замеры',
      crm: 'Заявки и дожим', boss: 'Контроль', buy: 'Смета закупа', team: 'Сотрудники',
      price: 'Прайс', installs: 'Монтажи', visit: 'Карточка замера', rooms: 'Комнаты',
      room: (V(current.a)?.rooms.find(x => x.id === current.b)?.name) || 'Комната',
      photos: 'Фото и видео', estimate: 'Расчёт', sheet: 'Замерный лист', result: 'Итог визита', install: 'Техзадание',
    };
    const backHref = backMap[current.name];
    const leftHtml = backHref
      ? `<a class="mbar__btn" href="${backHref}" aria-label="Назад"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg></a><span class="mbar__title">${esc(titleMap[current.name] || '')}</span>`
      : `<span class="mbar__brand">ВСЕМ <b>ПОТОЛОК</b></span><span class="grow"></span>`;
    mbar.innerHTML = `${leftHtml}<button class="mbar__role" id="mbarRoleBtn" type="button" aria-expanded="${showRoleMenu}" aria-haspopup="menu"><i>${esc(uAv)}</i>${esc(uName.split(' ')[0])} ▾</button>`;
    document.getElementById('mbarRoleBtn').onclick = e => { e.stopPropagation(); showRoleMenu = !showRoleMenu; updateShell(navKey); };
  }
  let rm = document.getElementById('rmenu');
  if (showRoleMenu) {
    if (!rm) { rm = document.createElement('div'); rm.id = 'rmenu'; rm.className = 'rmenu'; rm.setAttribute('role', 'menu'); document.body.appendChild(rm); }
    rm.innerHTML = `<div style="padding:8px 12px;font-size:13px;color:#B5C4BC"><b style="display:block;color:#fff;font-size:14px">${esc(uName)}</b>${esc(roleSub)}</div>
      ${activeRole === 'boss' ? `<div class="rmenu__sep"></div><a href="#team" data-mclose>Сотрудники</a><a href="#price" data-mclose>Прайс</a>` : ''}
      <div class="rmenu__sep"></div>
      <button type="button" data-mlogout style="color:#FFB4A9">Выйти из аккаунта</button>`;
    rm.onclick = e => {
      e.stopPropagation();
      if (e.target.closest('[data-mlogout]')) { showRoleMenu = false; rm.remove(); doLogout(); return; }
      if (e.target.closest('[data-mclose]')) { showRoleMenu = false; rm.remove(); }
    };
  } else if (rm) rm.remove();
}
document.addEventListener('click', e => {
  if (showRoleMenu && !e.target.closest('#rmenu') && !e.target.closest('#mbarRoleBtn')) {
    showRoleMenu = false;
    if (current) updateShell(current.name);
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (showRoleMenu) { showRoleMenu = false; if (current) updateShell(current.name); return; }
  if (showNewModal) { showNewModal = false; render(false); return; }
  if (showStaffModal) { showStaffModal = false; render(false); return; }
  if (activePick) { activePick = null; render(false); }
});
window.addEventListener('resize', () => { if (current) updateShell(current.name); });
function setRole(role) {
  if (!ROLES[role]) return;
  activeRole = role;
  location.hash = '#' + ROLES[role].home;
  render();
}
document.getElementById('roleSw')?.addEventListener('click', e => {
  const b = e.target.closest('[data-role]');
  if (b) setRole(b.dataset.role);
});

/* ---------- Роутер (строгая изоляция ролей) ---------- */
function route() {
  let [name, a, b] = (location.hash.slice(1) || ROLES[activeRole].home).split('/');
  const allowed = {
    boss: null,
    manager: new Set(['crm', 'today', 'visit', 'rooms', 'room', 'photos', 'estimate', 'sheet', 'result', 'price']),
    measurer: new Set(['today', 'visit', 'rooms', 'room', 'photos', 'estimate', 'sheet', 'result', 'price']),
    installer: new Set(['installs', 'install', 'price']),
  }[activeRole];
  if (allowed && !allowed.has(name)) {
    name = ROLES[activeRole].home;
    a = b = undefined;
    history.replaceState(null, '', '#' + name);
  }
  const map = { today: vToday, crm: vCrm, team: vTeam, visit: vVisit, rooms: vRooms, room: vRoom, photos: vPhotos, estimate: vEstimate, sheet: vSheet, result: vResult, price: vPrice, boss: vBoss, buy: vBuy, installs: vInstalls, install: vInstall };
  const view = map[name] || map[ROLES[activeRole].home] || vToday;
  return { name, a, b, html: () => view(a, b) };
}
let current;
function render(animate = true) {
  current = route();
  $view.innerHTML = current.html();
  document.body.style.overflow = (showNewModal || showStaffModal) ? 'hidden' : '';
  if (animate) { $view.classList.remove('view-enter'); void $view.offsetWidth; $view.classList.add('view-enter'); }
  const navKey = current.name === 'boss' ? 'boss' : current.name === 'buy' ? 'buy' : current.name === 'crm' ? 'crm' : current.name === 'team' ? 'team' : current.name === 'price' ? 'price' : (current.name === 'installs' || current.name === 'install') ? 'installs' : 'today';
  updateShell(navKey);
  if (current.name === 'result') initSign();
  if (current.name === 'room') bindSketch();
  const sf = document.getElementById('newStaffForm');
  if (sf) {
    if (window.matchMedia('(pointer:fine)').matches) setTimeout(() => sf.querySelector('input')?.focus(), 20);
    sf.onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(sf);
      const name = String(fd.get('name') || '').trim();
      const phone = String(fd.get('phone') || '').trim();
      if (!name) { toast('Укажите имя и фамилию'); sf.querySelector('[name="name"]')?.focus(); return; }
      if (!isValidPhone(phone)) { toast('Введите корректный телефон (10+ цифр)'); sf.querySelector('[name="phone"]')?.focus(); return; }
      const pin = String(fd.get('pin') || '1111').trim() || '1111';
      const nu = { id: uid(), name, phone, pin, role: fd.get('role') || 'measurer', active: true, device: 'ещё не входил' };
      S.staff = S.staff || [];
      S.staff.unshift(nu);
      if (nu.role === 'measurer' && !MEASURERS.includes(nu.name)) MEASURERS.push(nu.name);
      showStaffModal = false; save(); render(false);
      toast(`Доступ создан: ${nu.name} · PIN ${nu.pin}`);
    };
  }
  const f = document.getElementById('newVisitForm');
  if (f) {
    if (window.matchMedia('(pointer:fine)').matches) setTimeout(() => f.querySelector('input')?.focus(), 20);
    f.onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(f);
      const addr = String(fd.get('addr') || '').trim();
      const client = String(fd.get('client') || '').trim();
      const phone = String(fd.get('phone') || '').trim();
      if (!addr) { toast('Укажите адрес объекта'); f.querySelector('[name="addr"]')?.focus(); return; }
      if (!client) { toast('Укажите имя клиента'); f.querySelector('[name="client"]')?.focus(); return; }
      if (!isValidPhone(phone)) { toast('Введите корректный телефон (10+ цифр)'); f.querySelector('[name="phone"]')?.focus(); return; }
      const nv = {
        id: uid(), time: fd.get('time') || '18:30', measurer: fd.get('measurer') || 'Айдар Г.',
        addr, flat: String(fd.get('flat') || '').trim(),
        district: 'Казань', client,
        phone, source: fd.get('source') || 'Звонок',
        note: String(fd.get('note') || '').trim() || 'Новый замер',
        status: 'planned', checkin: null, checkout: null, outcome: null, reason: null,
        prepay: 0, tier: 'opt', discount: 0, installed: false,
        techTags: [], lampModel: 'none', extras: [], rooms: [],
      };
      S.visits.unshift(nv); showNewModal = false; save();
      toast('Замер создан'); location.hash = '#visit/' + nv.id;
    };
  }
}
window.addEventListener('hashchange', () => { render(); window.scrollTo({ top: 0 }); });

function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.add('is-on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('is-on'), 2600); }

/* ---------- Действия ---------- */
const curRoom = () => { const v = V(current.a); return v && v.rooms.find(r => r.id === current.b); };
$view.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, v = V(el.dataset.id || current.a), r = curRoom();
  switch (act) {
    case 'role': setRole(el.dataset.k); return;
    case 'callflt': bossCallFilter = el.dataset.k; render(false); return;
    case 'vatscall': {
      const phone = el.dataset.phone || '';
      const digits = normPhone(phone);
      const user = (ROLES[activeRole] && ROLES[activeRole].name) || '';
      fetch('/api/vats/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, user })
      }).then(r => r.json()).then(res => {
        if (res && res.ok) {
          toast('Звонок запущен через АТС Летай · идёт запись');
        } else {
          toast('АТС Летай без ключей .env — звоним с телефона');
          if (digits.length >= 10) location.href = 'tel:+' + digits;
        }
      }).catch(() => {
        if (digits.length >= 10) location.href = 'tel:+' + digits;
      });
      return;
    }
    case 'dist': activeDistrict = el.dataset.k; render(false); return;
    case 't2confirm': v.confirmedT2 = !v.confirmedT2; toast(v.confirmedT2 ? 'Выезд подтверждён за 2 часа (T-2ч)' : 'Отметка T-2ч снята'); break;
    case 'crmobj': v.objection = v.objection === el.dataset.k ? null : el.dataset.k; toast(v.objection ? `Возражение: ${v.objection}` : 'Возражение снято'); break;
    case 'crmtpl': {
      const txt = buildFollowupText(v, el.dataset.k);
      if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
      window.open(`https://wa.me/${v.phone.replace(/\D/g, '')}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
      toast('Шаблон дожима открыт в WhatsApp и скопирован');
      return;
    }
    case 'cloneopts': {
      if (!v || !r) return;
      v.rooms.forEach(rm => { rm.material = r.material; rm.profile = r.profile; rm.insert = r.insert; });
      toast(`Полотно и профиль применены ко всем комнатам (${v.rooms.length})`);
      break;
    }
    case 'instchk': {
      v.instChecks = v.instChecks || {};
      v.instChecks[el.dataset.k] = !v.instChecks[el.dataset.k];
      toast(v.instChecks[el.dataset.k] ? 'Пункт отмечен' : 'Отметка снята');
      break;
    }
    case 'crmtier': v.tier = el.dataset.k; toast('Тариф обновлён: ' + rub(visitTotal(v))); break;
    case 'gift': v.gift = v.gift === el.dataset.k ? '' : el.dataset.k; toast(v.gift ? 'Подарок закреплён: ' + v.gift : 'Подарок снят'); break;
    case 'appdisc': v.discApproved = true; toast('Скидка согласована'); break;
    case 'rejdisc': v.discount = 5; v.discApproved = true; toast('Скидка ограничена до 5%'); break;
    case 'addinstex': {
      const tpl = INST_EXTRAS[+el.dataset.i];
      if (tpl) {
        v.instExtras = v.instExtras || [];
        v.instExtras.push({ id: uid(), title: tpl.title, price: tpl.price, status: 'pending' });
        toast('Отправлено директору на согласование');
      }
      break;
    }
    case 'appinstex': {
      const ex = (v.instExtras || []).find(x => x.id === el.dataset.eid);
      if (ex) { ex.status = 'approved'; toast('Допработа согласована и добавлена в ведомость'); }
      break;
    }
    case 'rejinstex': {
      const ex = (v.instExtras || []).find(x => x.id === el.dataset.eid);
      if (ex) { ex.status = 'rejected'; toast('Допработа отклонена'); }
      break;
    }
    case 'duproom': {
      const src = v.rooms.find(x => x.id === el.dataset.r);
      if (src) {
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = uid(); copy.name = src.name + ' (копия)'; copy.photos = 0; copy.videos = 0;
        v.rooms.push(copy); toast('Комната продублирована');
      }
      break;
    }
    case 'addtpl': {
      const tpl = ROOM_TEMPLATES.find(t => t.id === el.dataset.k);
      if (tpl) {
        const prev = v.rooms[v.rooms.length - 1];
        const nr = { id: uid(), name: tpl.name, shape: tpl.shape, dims: tpl.dims ? { ...tpl.dims } : { a: 400, b: 300, c: 0, d: 0 }, linkParallel: true, rot: 0, pts: tpl.pts ? tpl.pts.map(q => [...q]) : [], closed: !!tpl.pts, diags: {}, showDiags: false, lights: [], lightLines: [], chandeliers: [], chand: 0, trackType: 'none', track: 0, cornices: [], insert: prev ? prev.insert : 'none', film: prev ? !!prev.film : false, pipes: [], pipePts: [], complexPipes: 0, material: prev ? prev.material : 'bauf', profile: prev ? prev.profile : 'std', photos: 0, videos: 0 };
        if (tpl.tile) { v.techTags = v.techTags || []; if (!v.techTags.includes('Керамогранит')) v.techTags.push('Керамогранит'); }
        v.rooms.push(nr); save(); activePick = { kind: 'edge', idx: 0 }; location.hash = `#room/${v.id}/${nr.id}`; return;
      }
      break;
    }
    case 'rtab': roomTab = el.dataset.k; render(false); window.scrollTo({ top: 0 }); return;
    case 'crmtab': crmTab = el.dataset.k; render(false); return;
    case 'crmwin': v.outcome = 'contract'; v.status = 'done'; buySelected = null; toast('Заявка дожата в договор! Попала в Закуп и Монтаж'); break;
    case 'crmlose': if (!confirm(`Перевести заявку (${v.addr}) в отказ?`)) return; v.outcome = 'refused'; v.reason = v.reason || 'Передумал'; toast('Переведено в отказ'); break;
    case 'buytoggle': {
      getBuyVisits();
      const id = el.dataset.id;
      if (buySelected.has(id)) buySelected.delete(id); else buySelected.add(id);
      render(false); return;
    }
    case 'buyall': {
      const withRooms = S.visits.filter(v => v.rooms.length > 0);
      if (el.dataset.k === 'contracts') buySelected = new Set(withRooms.filter(v => v.outcome === 'contract' && !v.installed).map(v => v.id));
      else if (el.dataset.k === 'all') buySelected = new Set(withRooms.map(v => v.id));
      else buySelected = new Set();
      render(false); return;
    }
    case 'copybuy': {
      const { selected: sv } = getBuyVisits();
      const sec = buildProcurement(sv);
      const addrs = sv.map(v => v.addr).join(', ');
      const text = `ЗАКУП · Всем потолок (${sv.length} об.: ${addrs})\n` + sec.map(([title, items]) => `\n${title}:\n` + items.map(it => `— ${it.t}: ${String(it.qty).replace('.', ',')} ${it.u}${it.note ? ' (' + it.note + ')' : ''}`).join('\n')).join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Список закупа скопирован для поставщика')).catch(() => toast('Готово к печати'));
      else toast('Список закупа готов');
      return;
    }
    case 'openstaff': showStaffModal = true; render(false); return;
    case 'closestaff': showStaffModal = false; render(false); return;
    case 'togglestaff': {
      const u = (S.staff || []).find(x => x.id === el.dataset.uid);
      if (u) {
        if (u.active && !confirm(`Заблокировать доступ для ${u.name}? Активная сессия будет сброшена.`)) return;
        u.active = !u.active; save(); render(false); toast(u.active ? `Доступ возвращён: ${u.name}` : `Доступ заблокирован: ${u.name} (сессия сброшена)`);
      }
      return;
    }
    case 'setpin': {
      const u = (S.staff || []).find(x => x.id === el.dataset.uid);
      if (u) {
        const np = prompt(`Новый PIN-код для ${u.name}:`, u.pin || '');
        if (np && np.trim().length >= 4) { u.pin = np.trim(); save(); render(false); toast(`PIN обновлён для ${u.name}`); }
      }
      return;
    }
    case 'invite': {
      const u = (S.staff || []).find(x => x.id === el.dataset.uid);
      const link = `${location.origin}/admin/ · Телефон: ${u ? u.phone : ''} · PIN: ${u ? (u.pin || '1111') : ''}`;
      if (navigator.clipboard) navigator.clipboard.writeText(link).catch(() => {});
      toast(`Данные для входа (${u ? u.name : ''}) скопированы`);
      return;
    }
    case 'openmodal': showNewModal = true; render(false); return;
    case 'closemodal': showNewModal = false; render(false); return;
    case 'toggleinst': v.installed = !v.installed; toast(v.installed ? 'Монтаж отмечен выполненным' : 'Возвращено в работу'); break;
    case 'opt': {
      const k = el.dataset.k;
      if (k === 'cornice') {
        r.cornices = r.cornices || [];
        if (r.cornices.length) r.cornices = [];
        else r.cornices.push({ id: uid(), type: 'pk15', len: Math.max(0.5, Math.round(edgeLen(r, 0) / 10) / 10), edge: 0, autoLen: true, plugs: 0, ledPacks: 0 });
      } else if (k === 'insert') {
        r.insert = (r.insert && r.insert !== 'none') ? 'none' : 'black';
      } else if (k === 'track') {
        if (r.trackType && r.trackType !== 'none') { r.trackType = 'none'; r.track = 0; }
        else { r.trackType = 'magnetic'; r.track = 2.0; }
      } else if (k === 'pipes') {
        r._showPipes = !r._showPipes;
      }
      break;
    }
    case 'pbrush': pipeBrush = +el.dataset.d; break;
    case 'cpreset': cornicePreset = el.dataset.v === 'full' ? 'full' : parseFloat(el.dataset.v); break;
    case 'clen': {
      const cn = r.cornices[+el.dataset.i];
      if (cn) {
        const maxM = cn.edge != null ? Math.round(edgeLen(r, cn.edge) / 10) / 10 : 10;
        cn.len = Math.min(maxM, parseFloat(el.dataset.v));
        cn.autoLen = false;
        cn.align = cn.align || 'center';
      }
      break;
    }
    case 'calign': {
      const cn = r.cornices[+el.dataset.i];
      if (cn) cn.align = el.dataset.v;
      break;
    }
    case 'clearcornice': r.cornices = []; break;
    case 'addcornice': {
      r.cornices = r.cornices || [];
      const used = new Set(r.cornices.map(c => c.edge));
      const freeEdge = [0, 1, 2, 3].find(i => !used.has(i) && i < poly(r).length);
      const lenM = freeEdge != null ? Math.max(0.5, Math.round(edgeLen(r, freeEdge) / 10) / 10) : 3.0;
      r.cornices.push({ id: uid(), type: 'pk15', len: lenM, edge: freeEdge != null ? freeEdge : null, autoLen: freeEdge != null, plugs: 0, ledPacks: 0 });
      break;
    }
    case 'cauto': {
      const cn = r.cornices[+el.dataset.i];
      if (cn && cn.edge != null) { cn.autoLen = true; syncCornices(r); }
      break;
    }
    case 'rsel': r[el.dataset.k] = el.dataset.v; break;
    case 'vsel': v[el.dataset.k] = el.dataset.v; break;
    case 'csel': {
      const cn = r.cornices[+el.dataset.i];
      if (cn) {
        cn.type = el.dataset.v;
        if ((cn.type === 'pk14' || cn.type === 'pk14_led') && !cn.plugs) cn.plugs = 2;
        if (cn.type === 'pk14_led' && !cn.ledPacks) cn.ledPacks = Math.max(1, Math.ceil((cn.len || 3) / 5));
      }
      break;
    }
    case 'delcornice': r.cornices.splice(+el.dataset.i, 1); break;
    case 'ccnt': {
      const cn = r.cornices[+el.dataset.i], k = el.dataset.k, d = +el.dataset.d;
      if (cn) {
        cn[k] = Math.max(0, Math.round(((cn[k] || 0) + d) * 10) / 10);
        if (k === 'len') cn.autoLen = false;
      }
      break;
    }
    case 'checkin': {
      el.disabled = true; el.textContent = 'Определяем место…';
      const done = dist => { v.checkin = { at: Date.now(), dist }; v.status = 'on_site'; save(); render(false); toast('Отметка сохранена · руководитель увидит в Telegram'); };
      if (navigator.geolocation) navigator.geolocation.getCurrentPosition(() => done(31), () => done(31), { timeout: 2500 }); else done(31);
      return;
    }
    case 'checkout': v.checkout = { at: Date.now() }; v.status = 'done'; save(); toast('Визит закрыт · отчёт ушёл руководителю'); location.hash = '#today'; return;
    case 'techtag': {
      v.techTags = v.techTags || [];
      const k = el.dataset.k, i = v.techTags.indexOf(k);
      if (i >= 0) v.techTags.splice(i, 1); else v.techTags.push(k);
      break;
    }
    case 'addroom': {
      const prev = v.rooms[v.rooms.length - 1];
      const nr = { id: uid(), name: el.dataset.name, shape: 'rect', dims: { a: 400, b: 300, c: 150, d: 120 }, linkParallel: true, rot: 0, pts: [], closed: false, diags: {}, showDiags: false, lights: [], lightLines: [], chandeliers: [], chand: 0, trackType: 'none', track: 0, cornices: [], insert: prev ? prev.insert : 'none', film: prev ? !!prev.film : false, pipes: [], pipePts: [], complexPipes: 0, material: prev ? prev.material : 'msd_classic', profile: prev ? prev.profile : 'std', photos: 0, videos: 0 };
      v.rooms.push(nr); save(); activePick = { kind: 'edge', idx: 0 }; location.hash = `#room/${v.id}/${nr.id}`; return;
    }
    case 'delroom': if (confirm('Удалить комнату?')) { v.rooms = v.rooms.filter(x => x !== r); save(); activePick = null; location.hash = '#rooms/' + v.id; } return;
    case 'shape': {
      const prevPoly = poly(r);
      r.shape = el.dataset.k; r.lights = []; r.diags = {}; activePick = null;
      if (r.shape === 'free') {
        editMode = 'contour';
        if (!r.pts || !r.pts.length) {
          // конвертируем текущую фигуру в редактируемые углы по центру холста
          const xs = prevPoly.map(q => q[0]), ys = prevPoly.map(q => q[1]);
          const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
          const ox = Math.max(50, Math.round((900 - w) / 2 / 50) * 50);
          const oy = Math.max(50, Math.round((600 - h) / 2 / 50) * 50);
          r.pts = prevPoly.map(([x, y]) => [Math.min(850, ox + x), Math.min(550, oy + y)]);
          r.closed = true;
        }
      }
      if (r.shape === 'l' && !r.dims.c) { r.dims.c = Math.round(r.dims.a / 2.5); r.dims.d = Math.round(r.dims.b / 2.5); }
      break;
    }
    case 'snap': snapStep = +el.dataset.k; break;
    case 'wdir': wallDir = el.dataset.k; break;
    case 'wadd': {
      const wInp = document.getElementById('wLen');
      const len = parseInt((wInp ? wInp.value : '').replace(/\D/g, '')) || 0;
      if (len < 10) { toast('Введите длину стены в см'); return; }
      if (!r.pts.length) r.pts.push([0, 0]);
      const last = r.pts[r.pts.length - 1];
      const delta = { R: [len, 0], L: [-len, 0], D: [0, len], U: [0, -len] }[wallDir] || [len, 0];
      const nx = last[0] + delta[0], ny = last[1] + delta[1];
      if (r.pts.length >= 3 && Math.hypot(nx - r.pts[0][0], ny - r.pts[0][1]) <= 15) {
        r.closed = true; toast('Контур замкнут');
      } else {
        r.pts.push([nx, ny]);
        // автоповорот следующей стрелки по часовой для удобства
        wallDir = { R: 'D', D: 'L', L: 'U', U: 'R' }[wallDir] || 'R';
      }
      r.diags = {};
      break;
    }
    case 'wclose': {
      if (r.pts.length >= 3) {
        const p0 = r.pts[0], pN = r.pts[r.pts.length - 1];
        if (el.dataset.mode === 'ortho' && p0[0] !== pN[0] && p0[1] !== pN[1]) {
          // замыкаем под 90° через промежуточный угол
          r.pts.push([p0[0], pN[1]]);
        }
        r.closed = true; r.diags = {}; toast('Контур замкнут');
      }
      break;
    }
    case 'rotl': r.rot = ((r.rot || 0) + 1) % 4; r.lights = r.lights.filter(l => inside(l, poly(r))); break;
    case 'lgrid': fillLightGrid(r, +el.dataset.c, +el.dataset.r); break;
    case 'lclear': r.lights = []; break;
    case 'tool': {
      const k = el.dataset.k;
      lineStart = null; activePick = null;
      if (k === 'contour') { editMode = 'contour'; break; }
      if (!closed(r)) { toast('Сначала замкните контур'); return; }
      editMode = 'lights';
      lightTool = k;
      if (lightTool === 'lines' && (!r.lightLines || !r.lightLines.length)) {
        const ps = lightLinePresets(r);
        if (ps.length) {
          linePresetIdx = 0;
          r.lightLines = ps[0].lines;
          r.linePresetName = ps[0].name;
        }
      }
      break;
    }
    case 'ltool': {
      lightTool = el.dataset.k; lineStart = null;
      if (lightTool === 'lines' && (!r.lightLines || !r.lightLines.length)) {
        const ps = lightLinePresets(r);
        if (ps.length) {
          linePresetIdx = 0;
          r.lightLines = ps[0].lines;
          r.linePresetName = ps[0].name;
          toast('Подобран оптимальный вариант: ' + ps[0].name);
        }
      }
      break;
    }
    case 'llauto': {
      const ps = lightLinePresets(r);
      if (!ps.length) { toast('Сначала замкните контур комнаты'); return; }
      linePresetIdx = (linePresetIdx + 1) % ps.length;
      r.lightLines = ps[linePresetIdx].lines;
      r.linePresetName = ps[linePresetIdx].name;
      toast(`Вариант ${linePresetIdx + 1}/${ps.length}: ${ps[linePresetIdx].name}`);
      break;
    }
    case 'llclear': r.lightLines = []; r.linePresetName = ''; lineStart = null; linePresetIdx = -1; break;
    case 'togglepar': r.linkParallel = r.linkParallel === false; if (r.linkParallel) { r.dims.c2 = r.dims.a; r.dims.d2 = r.dims.b; } suppressQFocus = true; break;
    case 'qclose': activePick = null; break;
    case 'qnext': {
      const inp = document.getElementById('qInp');
      const val = parseInt((inp ? inp.value : '').replace(/\D/g, '')) || 0;
      if (activePick && activePick.kind === 'edge') {
        if (val >= 10) applyEdgeLen(r, activePick.idx, val);
        const total = poly(r).length;
        const isLast = (r.shape === 'rect' && r.linkParallel !== false && activePick.idx === 1) || activePick.idx >= total - 1;
        if (isLast) {
          activePick = null;
          toast('Размеры стен сохранены');
        } else {
          activePick = { kind: 'edge', idx: activePick.idx + 1 };
        }
      } else if (activePick && activePick.kind === 'diag') {
        if (val >= 10) { r.diags = r.diags || {}; r.diags[activePick.k] = val; }
        activePick = null;
      }
      break;
    }
    case 'mode': if (el.dataset.k === 'lights' && !closed(r)) { toast('Сначала замкните контур'); return; } editMode = el.dataset.k; activePick = null; break;
    case 'undo': r.closed = false; r.pts.pop(); r.diags = {}; break;
    case 'resetpts': r.pts = []; r.closed = false; r.lights = []; r.diags = {}; break;
    case 'togglediags': r.showDiags = !r.showDiags; break;
    case 'togglefilm': r.film = !r.film; break;
    case 'addpipe': r.pipes = r.pipes || []; r.pipes.push(+el.dataset.d); break;
    case 'delpipe': r.pipes.splice(+el.dataset.i, 1); if (r.pipePts && r.pipePts.length) r.pipePts.splice(+el.dataset.i, 1); break;
    case 'cnt': { const d = +el.dataset.d; r[el.dataset.k] = Math.max(0, Math.round(((r[el.dataset.k] || 0) + d) * 10) / 10); break; }
    case 'photo': { const rr = v.rooms.find(x => x.id === el.dataset.r); rr.photos = (rr.photos || 0) + 1; save(); render(false); toast('Фото сохранено · ' + hhmm(Date.now()) + ' · GPS ✓'); return; }
    case 'video': { const rr = v.rooms.find(x => x.id === el.dataset.r); rr.videos = (rr.videos || 0) + 1; save(); render(false); toast('Видео сохранено · 0:18 · GPS ✓'); return; }
    case 'tier': v.tier = el.dataset.k; break;
    case 'disc': v.discount = +el.dataset.k; break;
    case 'addextra': {
      const tEl = document.getElementById('exTitle'), pEl = document.getElementById('exPrice');
      const title = (tEl?.value || '').trim();
      const price = parseInt((pEl?.value || '').replace(/\D/g, '')) || 0;
      if (!title) { toast('Укажите название доп. работы'); tEl?.focus(); return; }
      if (!price) { toast('Укажите сумму в рублях'); pEl?.focus(); return; }
      v.extras = v.extras || []; v.extras.push({ id: uid(), title, price });
      toast('Доп. работа добавлена');
      break;
    }
    case 'delextra': v.extras = (v.extras || []).filter(x => x.id !== el.dataset.eid); break;
    case 'outcome': v.outcome = el.dataset.k; if (v.outcome !== 'refused') v.reason = null; break;
    case 'reason': v.reason = el.dataset.k; break;
    case 'clearsign': if (v) { v.signature = null; save(); } initSign(); toast('Подпись очищена'); return;
    case 'print': window.print(); return;
    case 'share': {
      const summary = `Замерный лист «Всем потолок»\n${v.addr}, ${v.flat}\nКлиент: ${v.client}\nКомнаты: ${v.rooms.map(x => `${x.name} (${m(roomCalc(x).area*100, 1)} м²)`).join(', ')}\nИтого: ${rub(visitTotal(v))}`;
      if (navigator.share) {
        navigator.share({ title: 'Замерный лист · Всем потолок', text: summary }).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(summary).then(() => toast('Сводка скопирована — вставьте в MAX / Telegram / WhatsApp')).catch(() => toast('Скопируйте текст или нажмите PDF / Печать'));
      } else {
        toast('На телефоне/планшете откроется меню: MAX, Telegram, WhatsApp');
      }
      return;
    }
    case 'sendkp': toast('Замерный лист отправлен клиенту ' + v.client); return;
    case 'reset': if (confirm('Вернуть демо-данные?')) { S = seed(); save(); render(); toast('Демо сброшено'); } return;
  }
  save(); render(false);
});
$view.addEventListener('change', e => {
  const r = curRoom(), t = e.target;
  if (t.dataset.assign) { const vv = V(t.dataset.assign); if (vv) { vv.measurer = t.value; save(); toast('Назначен: ' + t.value); } return; }
  if (t.dataset.mgrnote) { const vv = V(t.dataset.mgrnote); if (vv) { vv.mgrNote = t.value; save(); toast('Заметка сохранена'); } return; }
  if (t.dataset.compprice) { const vv = V(t.dataset.compprice); if (vv) { vv.compPrice = parseInt(t.value.replace(/\D/g, '')) || 0; save(); render(false); } return; }
  if (t.dataset.pricekey) {
    const val = Math.max(0, parseInt(t.value.replace(/\D/g, '')) || 0);
    S.priceOverrides = S.priceOverrides || {};
    S.priceOverrides[t.dataset.pricekey] = val;
    applyPriceOverrides(); save(); render(false); toast('Прайс обновлён'); return;
  }
  if (t.dataset.stock) {
    const val = Math.max(0, parseFloat(t.value.replace(',', '.')) || 0);
    S.stock = S.stock || {};
    S.stock[t.dataset.stock] = val;
    save(); render(false); return;
  }
  if (t.dataset.clen != null && r) {
    const cn = r.cornices && r.cornices[+t.dataset.clen];
    if (cn) {
      const parsed = parseFloat(t.value.replace(',', '.'));
      if (!isNaN(parsed) && parsed > 0) {
        const maxM = cn.edge != null ? Math.round(edgeLen(r, cn.edge) / 10) / 10 : 30;
        cn.len = Math.max(0.2, Math.min(maxM, Math.round(parsed * 100) / 100));
        cn.autoLen = false;
        cn.align = cn.align || 'center';
      }
      save(); render(false);
    }
    return;
  }
  if (t.hasAttribute('data-cpreset-inp')) {
    const parsed = parseFloat(t.value.replace(',', '.'));
    cornicePreset = (!isNaN(parsed) && parsed >= 0.2) ? Math.round(parsed * 100) / 100 : 'full';
    render(false); return;
  }
  if (t.dataset.buychk != null) { if (t.checked) boughtSet.add(t.dataset.buychk); else boughtSet.delete(t.dataset.buychk); render(false); return; }
  if (t.dataset.dim && r) { const val = Math.max(10, Math.min(3000, parseInt(t.value.replace(/\D/g, '')) || 0)); r.dims[t.dataset.dim] = val; if (r.shape === 'l') { r.dims.c = Math.min(r.dims.c, r.dims.a - 10); r.dims.d = Math.min(r.dims.d, r.dims.b - 10); } r.lights = r.lights.filter(l => inside(l, poly(r))); syncCornices(r); save(); render(false); }
  if (t.dataset.diag && r) { r.diags = r.diags || {}; r.diags[t.dataset.diag] = Math.max(10, parseInt(t.value.replace(/\D/g, '')) || 0); save(); render(false); }
  if (t.dataset.csel != null && r) {
    const cn = r.cornices[+t.dataset.csel];
    if (cn) {
      cn.type = t.value;
      if ((cn.type === 'pk14' || cn.type === 'pk14_led') && !cn.plugs) cn.plugs = 2;
      if (cn.type === 'pk14_led' && !cn.ledPacks) cn.ledPacks = Math.max(1, Math.ceil((cn.len || 3) / 5));
    }
    save(); render(false); return;
  }
  if (t.dataset.sel && r) {
    r[t.dataset.sel] = t.value;
    if (t.dataset.sel === 'trackType' && t.value !== 'none' && !r.track) r.track = 2.0;
    save(); render(false);
  }
  if (t.dataset.visitSel) { V(current.a)[t.dataset.visitSel] = t.value; save(); render(false); }
  if (t.hasAttribute('data-prepay')) { V(current.a).prepay = parseInt(t.value.replace(/\D/g, '')) || 0; save(); }
  if (t.hasAttribute('data-callback')) {
    const vv = V(current.a);
    if (vv) {
      vv.callbackDate = t.value;
      vv.callbackAt = t.value ? new Date(t.value + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '';
      save(); render(false); toast(vv.callbackAt ? 'Перезвон назначен на ' + vv.callbackAt : 'Дата перезвона очищена');
    }
  }
});
let noteTimer;
$view.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.mgrnote) {
    const vv = V(t.dataset.mgrnote);
    if (vv) { vv.mgrNote = t.value; clearTimeout(noteTimer); noteTimer = setTimeout(save, 400); }
  }
});
$view.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.target.id === 'exTitle' || e.target.id === 'exPrice')) {
    e.preventDefault();
    $view.querySelector('[data-act="addextra"]')?.click();
  }
});

/* ---------- Чертёж: тапы и перетаскивание углов ---------- */
let suppressQFocus = false;
function bindSketch() {
  const inp = document.getElementById('qInp');
  if (inp) {
    if (!suppressQFocus) setTimeout(() => { inp.focus(); inp.select(); }, 20);
    suppressQFocus = false;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const btn = $view.querySelector('[data-act="qnext"]'); if (btn) btn.click(); } });
  }
  const wInp = document.getElementById('wLen');
  if (wInp) {
    if (window.matchMedia('(pointer:fine)').matches) setTimeout(() => wInp.focus(), 20);
    wInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); const btn = $view.querySelector('[data-act="wadd"]'); if (btn) btn.click(); }
      const dMap = { ArrowRight: 'R', ArrowLeft: 'L', ArrowDown: 'D', ArrowUp: 'U' };
      if (dMap[e.key]) { e.preventDefault(); wallDir = dMap[e.key]; render(false); }
    });
  }
  const svg = document.getElementById('sketch'); if (!svg) return;
  const toWorld = (e, customT) => {
    const r = curRoom(), T = customT || transform(r);
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [(p.x - T.ox) / T.s, (p.y - T.oy) / T.s];
  };
  const ensureFree = r => {
    if (r.shape !== 'free') {
      r.pts = poly(r).map(([x, y]) => [Math.round(x), Math.round(y)]);
      r.closed = true;
      r.shape = 'free';
    }
  };
  let dragIdx = -1, dragT = null, moved = false;

  svg.addEventListener('dblclick', e => {
    const r = curRoom();
    const vt = e.target.closest('[data-vtx]');
    if (vt && poly(r).length > 3) {
      ensureFree(r);
      r.pts.splice(+vt.dataset.vtx, 1);
      r.diags = {};
      save(); render(false); toast('Угол удалён');
    }
  });

  svg.addEventListener('pointerdown', e => {
    const r = curRoom();
    const dc = e.target.closest('[data-del-cornice]');
    if (dc && r && r.cornices) {
      e.stopPropagation();
      r.cornices.splice(+dc.dataset.delCornice, 1);
      save(); render(false); toast('Карниз удалён');
      return;
    }
    const ep = e.target.closest('[data-edge]');
    if (ep) { activePick = { kind: 'edge', idx: +ep.dataset.edge }; render(false); return; }
    const dp = e.target.closest('[data-dpill]');
    if (dp) { activePick = { kind: 'diag', k: dp.dataset.dpill }; render(false); return; }

    // перетаскивание угла на ЛЮБОЙ фигуре (прямоугольник/Г-образная/свой контур)
    const vt = e.target.closest('[data-vtx]');
    if (vt && editMode === 'contour') {
      const idx = +vt.dataset.vtx;
      if (r.shape === 'free' && !r.closed && idx === 0 && r.pts.length >= 3) {
        r.closed = true; save(); render(false); toast('Контур замкнут — можно тянуть углы или тапать по размерам'); return;
      }
      dragT = transform(r);
      ensureFree(r);
      dragIdx = idx; moved = false;
      svg.setPointerCapture(e.pointerId);
      return;
    }

    // клик по стене: в «Контуре» добавляет угол, в «Элементах → Карниз» вешает карниз на эту стену
    const wl = e.target.closest('[data-wall]');
    if (wl && closed(r)) {
      const i = +wl.dataset.wall;
      if (editMode === 'lights' && lightTool === 'cornice') {
        r.cornices = r.cornices || [];
        const ex = r.cornices.findIndex(c => c.edge === i);
        if (ex >= 0) {
          r.cornices.splice(ex, 1);
          toast('Карниз убран со стены ' + String.fromCharCode(65 + i));
        } else {
          const wallM = Math.max(0.5, Math.round(edgeLen(r, i) / 10) / 10);
          const isShort = cornicePreset !== 'full' && Number(cornicePreset) < wallM;
          const lenM = isShort ? Number(cornicePreset) : wallM;
          let align = 'center';
          if (isShort) {
            const [wx, wy] = toWorld(e);
            const ps = poly(r), a = ps[i], b = ps[(i + 1) % ps.length];
            const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
            const proj = ((wx - a[0]) * dx + (wy - a[1]) * dy) / l2;
            align = proj < 0.33 ? 'left' : proj > 0.67 ? 'right' : 'center';
          }
          r.cornices.push({ id: uid(), type: 'pk15', len: lenM, edge: i, autoLen: !isShort, align, plugs: 0, ledPacks: 0 });
          toast(isShort ? `Короткий карниз ${String(lenM).replace('.', ',')} м на стене ${String.fromCharCode(65 + i)}` : `Карниз на всю стену ${String.fromCharCode(65 + i)}`);
        }
        save(); render(false);
        return;
      }
      if (editMode === 'contour') {
        const w = toWorld(e);
        ensureFree(r);
        const sx = Math.round(w[0] / snapStep) * snapStep, sy = Math.round(w[1] / snapStep) * snapStep;
        r.pts.splice(i + 1, 0, [sx, sy]);
        r.diags = {};
        save(); render(false); toast('Добавлен угол — потяните его куда нужно');
        return;
      }
    }

    const w = toWorld(e), T = transform(r);
    if (editMode === 'lights') {
      if (lightTool === 'lines') {
        const ll = e.target.closest('[data-lline]');
        if (ll) { r.lightLines.splice(+ll.dataset.lline, 1); save(); render(false); toast('Линия удалена'); return; }
        let sx = Math.round(w[0] / 10) * 10, sy = Math.round(w[1] / 10) * 10;
        if (!lineStart) {
          lineStart = [sx, sy]; render(false); return;
        } else {
          if (Math.abs(sx - lineStart[0]) <= 20) sx = lineStart[0];
          if (Math.abs(sy - lineStart[1]) <= 20) sy = lineStart[1];
          if (Math.hypot(sx - lineStart[0], sy - lineStart[1]) >= 20) {
            r.lightLines = r.lightLines || [];
            r.lightLines.push([lineStart[0], lineStart[1], sx, sy]);
          }
          lineStart = null;
        }
      } else if (lightTool === 'chand') {
        const ch = e.target.closest('[data-chand]');
        r.chandeliers = r.chandeliers || [];
        if (ch) { r.chandeliers.splice(+ch.dataset.chand, 1); r.chand = r.chandeliers.length; toast('Люстра удалена'); }
        else if (inside(w, poly(r))) { r.chandeliers.push([Math.round(w[0] / 5) * 5, Math.round(w[1] / 5) * 5]); r.chand = r.chandeliers.length; }
        else { toast('Люстра ставится внутри комнаты'); return; }
      } else if (lightTool === 'pipe') {
        const pp = e.target.closest('[data-pipept]');
        r.pipePts = r.pipePts || []; r.pipes = r.pipes || [];
        if (pp) { const idx = +pp.dataset.pipept; r.pipePts.splice(idx, 1); r.pipes.splice(idx, 1); toast('Труба удалена'); }
        else if (inside(w, poly(r))) { r.pipePts.push({ x: Math.round(w[0] / 5) * 5, y: Math.round(w[1] / 5) * 5, d: pipeBrush }); r.pipes.push(pipeBrush); }
        else { toast('Труба ставится внутри контура'); return; }
      } else if (lightTool === 'cornice') {
        toast('Нажмите прямо на линию стены, где будет карниз'); return;
      } else {
        const hit = r.lights.findIndex(l => Math.hypot(l[0] - w[0], l[1] - w[1]) < 18 / T.s);
        if (hit >= 0) r.lights.splice(hit, 1);
        else if (inside(w, poly(r))) r.lights.push([Math.round(w[0] / 5) * 5, Math.round(w[1] / 5) * 5]);
        else { toast('Светильник ставится внутри контура'); return; }
      }
    } else if (r.shape === 'free' && !r.closed) {
      let sx = Math.round(w[0] / snapStep) * snapStep, sy = Math.round(w[1] / snapStep) * snapStep;
      const last = r.pts[r.pts.length - 1];
      if (last) {
        if (Math.abs(sx - last[0]) <= 20) sx = last[0];
        if (Math.abs(sy - last[1]) <= 20) sy = last[1];
      }
      if (r.pts.length >= 3 && Math.hypot(sx - r.pts[0][0], sy - r.pts[0][1]) < 40) { r.closed = true; toast('Контур замкнут — можно тянуть углы или тапать по размерам'); }
      else r.pts.push([sx, sy]);
    } else return;
    save(); render(false);
  });

  svg.addEventListener('pointermove', e => {
    if (dragIdx < 0) return;
    const r = curRoom(), w = toWorld(e, dragT);
    let sx = Math.round(w[0] / snapStep) * snapStep;
    let sy = Math.round(w[1] / snapStep) * snapStep;
    // мягкое прилипание к соседним вершинам (ровные 90°) только в пределах 10 см
    const n = r.pts.length;
    const prev = r.pts[(dragIdx - 1 + n) % n], next = r.pts[(dragIdx + 1) % n];
    if (prev && Math.abs(sx - prev[0]) <= 10) sx = prev[0];
    if (prev && Math.abs(sy - prev[1]) <= 10) sy = prev[1];
    if (next && Math.abs(sx - next[0]) <= 10) sx = next[0];
    if (next && Math.abs(sy - next[1]) <= 10) sy = next[1];
    if (r.pts[dragIdx][0] !== sx || r.pts[dragIdx][1] !== sy) {
      r.pts[dragIdx] = [sx, sy];
      r.diags = {};
      moved = true;
      // лёгкое обновление только SVG и метрик без потери pointerCapture
      const tmp = document.createElement('div');
      tmp.innerHTML = drawing(r);
      svg.innerHTML = tmp.firstElementChild.innerHTML;
      const g = roomCalc(r);
      const ms = $view.querySelectorAll('.metric b');
      if (ms.length >= 3) { ms[0].textContent = m(g.area * 100); ms[1].textContent = m(g.perim * 100); ms[2].textContent = g.corners; }
    }
  });

  svg.addEventListener('pointerup', () => {
    if (dragIdx < 0) return;
    dragIdx = -1; dragT = null;
    if (moved) { syncCornices(curRoom()); save(); render(false); }
  });
}

/* ---------- Подпись ---------- */
function initSign() {
  const c = document.getElementById('sign'); if (!c) return;
  const v = V(current.a);
  const dpr = window.devicePixelRatio || 1, rect = c.getBoundingClientRect();
  c.width = rect.width * dpr; c.height = rect.height * dpr;
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#062619';
  const hint = c.parentElement.querySelector('span');
  if (v && v.signature) {
    const img = new Image();
    img.onload = () => { ctx.drawImage(img, 0, 0, rect.width, rect.height); if (hint) hint.style.opacity = 0; };
    img.src = v.signature;
  } else if (hint) {
    hint.style.opacity = 1;
  }
  let draw = false, dirty = false;
  const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.onpointerdown = e => { draw = true; dirty = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); if (hint) hint.style.opacity = 0; };
  c.onpointermove = e => { if (!draw) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); };
  c.onpointerup = c.onpointercancel = () => {
    if (draw && dirty && v) { v.signature = c.toDataURL('image/png'); save(); }
    draw = false;
  };
}

/* ---------- Таймер на объекте, Полевой режим и синхронизация заявок ---------- */
setInterval(() => document.querySelectorAll('[data-timer]').forEach(el => { el.textContent = clock(Date.now() - +el.dataset.timer); }), 1000);

const $sunToggle = document.getElementById('sunToggle');
if ($sunToggle) $sunToggle.addEventListener('click', () => { sunMode = !sunMode; updateSyncUI(); toast(sunMode ? 'Включён высококонтрастный режим «Солнце»' : 'Обычный режим интерфейса'); });
window.addEventListener('online', updateSyncUI);
window.addEventListener('offline', updateSyncUI);
updateSyncUI();

const $loginScreen = document.getElementById('loginScreen');
const $loginForm = document.getElementById('loginForm');
const $loginErr = document.getElementById('loginErr');
function showLogin(show) {
  if ($loginScreen) $loginScreen.hidden = !show;
}
function doLogout() {
  fetch('/api/auth/logout', { method: 'POST' }).catch(() => {}).finally(() => {
    authUser = null;
    showLogin(true);
    toast('Вы вышли из аккаунта');
  });
}
document.getElementById('logoutBtn')?.addEventListener('click', doLogout);

async function loadAuthedData() {
  try {
    const r = await fetch('/api/crm/state');
    if (r.status === 401) { showLogin(true); return; }
    const data = r.ok ? await r.json() : null;
    if (data && data.ok && data.state && Array.isArray(data.state.visits)) {
      S = data.state;
      applyPriceOverrides();
      localStorage.setItem(KEY, JSON.stringify(S));
    }
  } catch {}
  try {
    const r2 = await fetch('/api/crm/leads');
    const data2 = r2.ok ? await r2.json() : null;
    if (data2 && Array.isArray(data2.leads) && data2.leads.length) {
      let added = 0;
      data2.leads.forEach(l => {
        if (!S.visits.some(v => v.id === l.id)) {
          S.visits.unshift({
            id: l.id, createdAt: l.createdAt || Date.now(), time: l.time || '18:00', measurer: 'Айдар Г.',
            addr: l.city ? `${l.city} · новая заявка` : 'Уточнить адрес', flat: '', district: l.city || 'Казань',
            client: l.client || 'Клиент с сайта', phone: l.phone || '', source: l.source || 'Сайт',
            note: l.note || '', status: 'planned', checkin: null, checkout: null, outcome: null, reason: null,
            callbackAt: '', mgrNote: '', prepay: 0, tier: 'opt', discount: 0, installed: false,
            techTags: [], lampModel: 'none', extras: [], rooms: []
          });
          added++;
        }
      });
      if (added) { save(); toast(`Новых заявок с сайта: ${added}`); }
    }
  } catch {}
  try {
    const r3 = await fetch('/api/vats/calls');
    const data3 = r3.ok ? await r3.json() : null;
    if (data3 && data3.ok) vatsState = { configured: !!data3.configured, calls: Array.isArray(data3.calls) ? data3.calls : [] };
  } catch {}
  render();
}

if ($loginForm) {
  $loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    if ($loginErr) $loginErr.hidden = true;
    const fd = new FormData($loginForm);
    const phone = String(fd.get('phone') || '').trim();
    const pin = String(fd.get('pin') || '').trim();
    if (!phone) {
      if ($loginErr) { $loginErr.textContent = 'Введите номер телефона'; $loginErr.hidden = false; }
      $loginForm.querySelector('[name="phone"]')?.focus();
      return;
    }
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, pin })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) {
        if ($loginErr) { $loginErr.textContent = data.message || 'Неверный телефон или PIN'; $loginErr.hidden = false; }
        return;
      }
      authUser = data.user;
      activeRole = authUser.role;
      location.hash = '#' + ROLES[activeRole].home;
      showLogin(false);
      await loadAuthedData();
      toast(`Добро пожаловать, ${authUser.name}`);
    } catch {
      if ($loginErr) { $loginErr.textContent = 'Нет связи с сервером'; $loginErr.hidden = false; }
    }
  });
}

(async () => {
  try {
    const r = await fetch('/api/auth/me');
    if (r.ok) {
      const data = await r.json();
      if (data && data.ok && data.user) {
        authUser = data.user;
        activeRole = authUser.role;
        showLogin(false);
        await loadAuthedData();
        return;
      }
    }
    showLogin(true);
  } catch {
    showLogin(true);
  }
})();
})();
