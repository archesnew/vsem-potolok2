const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '9239538519:AAF6BkSselHXNd4LKe4DUm6E82ucg0Lamow';
const CHAT_ID = process.env.TELEGRAM_CHAT_ID || '-5142591306';
const GREEN_API_URL = (process.env.GREEN_API_URL || 'https://api.green-api.com').replace(/\/$/, '');
const GREEN_API_ID = process.env.GREEN_API_ID || '';
const GREEN_API_TOKEN = process.env.GREEN_API_TOKEN || '';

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

function humanizeCalc(raw) {
  if (!raw) return '';
  return raw
    .replace(/\bmatte\b/gi, 'Матовый ПВХ')
    .replace(/\bsatin\b/gi, 'Сатиновый ПВХ')
    .replace(/\bgloss\b/gi, 'Глянцевый ПВХ')
    .replace(/\bpvx\b/gi, 'ПВХ')
    .replace(/\btkan\b/gi, 'Ткань Descor')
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

function buildClientMessage({ name, cityLabel, calc, gift, slot, contactVia }) {
  const hi = name ? `${name}, добрый день!` : 'Добрый день!';
  const intro = `${hi} Это «Всем-Потолок» (${cityLabel}).`;
  if (calc) {
    const noCall = contactVia === 'Telegram' || contactVia === 'WhatsApp'
      ? 'Звонить без вашего согласия не будем — просто напишите здесь, если нужно уточнить детали или выбрать день бесплатного замера с образцами.'
      : 'Привезём образцы полотен и светильников на бесплатный замер и посчитаем точную смету с фиксацией цены в договоре. Подскажите, когда удобнее замер — сегодня или завтра?';
    return [
      intro,
      `Вы рассчитали потолок на сайте: ${calc}.`,
      '',
      'Расчёт закреплён за вашим номером на 14 дней.',
      noCall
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

exports.handler = async function (event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  // 1-tap dialer redirect for Telegram "📞 Позвонить" button (Telegram blocks raw tel: URLs)
  if (event.httpMethod === 'GET') {
    const callParam = event.queryStringParameters && event.queryStringParameters.call;
    const digits = normalizePhoneDigits(callParam);
    if (digits.length >= 11) {
      const tel = '+' + digits;
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Звонок ${tel}</title><meta http-equiv="refresh" content="0;url=tel:${tel}"><style>body{font-family:system-ui,sans-serif;background:#062619;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;text-align:center}.btn{display:inline-block;margin-top:16px;background:#FFD600;color:#062619;text-decoration:none;padding:16px 28px;border-radius:99px;font-weight:800;font-size:18px}</style></head><body><div><h2>${tel}</h2><a class="btn" href="tel:${tel}">📞 Позвонить</a></div><script>location.href='tel:${tel}';</script></body></html>`
      };
    }
    return { statusCode: 405, headers, body: JSON.stringify({ status: 'error', message: 'Method Not Allowed' }) };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Method Not Allowed' })
    };
  }

  let rawBody = event.body || '';
  if (event.isBase64Encoded && rawBody) {
    rawBody = Buffer.from(rawBody, 'base64').toString('utf8');
  }

  let d = {};
  const contentType = ((event.headers && (event.headers['content-type'] || event.headers['Content-Type'])) || '').toLowerCase();

  if (rawBody.trim()) {
    if (contentType.includes('application/x-www-form-urlencoded') && !rawBody.trim().startsWith('{')) {
      for (const [k, v] of new URLSearchParams(rawBody).entries()) d[k] = v;
    } else {
      try {
        d = JSON.parse(rawBody);
      } catch (e) {
        for (const [k, v] of new URLSearchParams(rawBody).entries()) d[k] = v;
      }
    }
  }

  if (!d || typeof d !== 'object') d = {};
  const clean = (v) => (typeof v === 'string' ? v.trim() : (v != null ? String(v).trim() : ''));

  // Honeypot anti-spam check
  if (clean(d.company_url)) {
    return { statusCode: 200, headers, body: JSON.stringify({ status: 'ok' }) };
  }

  const name = clean(d.name);
  const phone = clean(d.phone);
  const gift = clean(d.gift);
  const slot = clean(d.slot);
  const calc = humanizeCalc(clean(d.calc));
  const fixPrice = clean(d.fix_price);
  const lightScheme = clean(d.light_scheme);
  const comment = clean(d.comment || d.message);
  const time = clean(d.time);
  const contactVia = clean(d.contact_via);
  const utmObj = (d.utm && typeof d.utm === 'object') ? d.utm : null;
  const utmStr = utmObj
    ? Object.entries(utmObj).filter(([, v]) => clean(v)).map(([k, v]) => `${k}=${clean(v)}`).join(', ')
    : '';
  const interest = clean(d.interest || d.product);
  const form = clean(d.form || d.form_type);
  const page = clean(d.page);
  const rawCity = clean(d.city).toLowerCase();
  const isPenza = rawCity === 'penza' || rawCity === 'пенза' || page.startsWith('/penza');
  const cityLabel = isPenza ? 'Пенза' : 'Казань';
  const cityCode = isPenza ? 'p' : 'k';

  if (!phone && !name && !calc && !comment && !lightScheme) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Empty lead payload' })
    };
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

  const lines = [
    headerLine,
    `⏱ ${mskTime} · ${esc(sourceLabel)}`,
    ''
  ];

  // Client contact block (1-tap copyable phone via <code>)
  const clientParts = [];
  if (name) clientParts.push(`<b>${esc(name)}</b>`);
  if (phone) clientParts.push(`<code>${esc(phone)}</code>`);
  if (clientParts.length) {
    lines.push('👤 ' + clientParts.join(' — '));
  }

  // Structured details inside blockquote
  const details = [];
  if (interest && (!calc || !calc.includes(interest))) details.push(`<b>Вариант:</b> ${esc(interest)}`);
  if (calc) details.push(`<b>Смета:</b> ${esc(calc)}`);
  if (fixPrice && (!calc || !calc.includes(fixPrice))) details.push(`<b>Фикс. цена:</b> ${esc(fixPrice)}`);
  if (gift) details.push(`<b>Подарок:</b> ${esc(gift)}`);
  if (slot) details.push(`<b>Удобно:</b> ${esc(slot)}`);
  if (time && time !== slot) details.push(`<b>Время:</b> ${esc(time)}`);
  if (lightScheme) details.push(`<b>Схема света:</b> ${esc(lightScheme)}`);
  if (contactVia) details.push(`<b>Ответить:</b> ${esc(contactVia)}`);
  if (comment) details.push(`<b>Комментарий:</b> ${esc(comment)}`);
  if (utmStr) details.push(`<b>UTM:</b> ${esc(utmStr)}`);

  if (details.length) {
    lines.push('<blockquote>' + details.join('\n') + '</blockquote>');
  }

  if (page && page !== '/' && page !== '/penza/') {
    lines.push(`<i>Страница: ${esc(page)}</i>`);
  }

  const clientMsg = buildClientMessage({ name, cityLabel, calc, gift, slot, contactVia });
  const shouldSendAutoWa = contactVia !== 'Telegram';
  const waRes = shouldSendAutoWa
    ? await sendGreenApiWhatsApp(phoneDigits, clientMsg)
    : { configured: false, ok: false };

  if (waRes.configured) {
    lines.push(waRes.ok
      ? '✉️ <i>Авто-WhatsApp клиенту: отправлено ✓</i>'
      : '✉️ <i>Авто-WhatsApp: не отправлено (лимит или нет WA) — напишите кнопкой ниже</i>');
  }

  const host = (event.headers && (event.headers['x-forwarded-host'] || event.headers.host)) || 'vsempotolok.netlify.app';
  const callBaseUrl = `https://${host}/.netlify/functions/send-lead`;
  const text = lines.join('\n');
  const replyMarkup = buildInitialKeyboard(phoneDigits, tsMin, cityCode, callBaseUrl, clientMsg);

  try {
    const tgUrl = 'https://api.telegram.org/bot' + TOKEN + '/sendMessage';
    const response = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: replyMarkup
      })
    });
    const tgData = await response.json();

    const accept = ((event.headers && (event.headers.accept || event.headers.Accept)) || '').toLowerCase();
    if (accept.includes('text/html') && !accept.includes('application/json')) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Заявка принята — Всем-Потолок</title><style>body{font-family:sans-serif;background:#062619;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;text-align:center}.card{background:#0E3625;padding:36px;border-radius:20px;max-width:440px;border:1px solid rgba(255,255,255,.15)}a{display:inline-block;margin-top:20px;background:#FFD400;color:#062619;text-decoration:none;padding:12px 24px;border-radius:99px;font-weight:700}</style></head><body><div class="card"><h2>Заявка отправлена!</h2><p>Спасибо за обращение. Специалист свяжется с вами в ближайшее рабочее время (ежедневно с 9:00 до 21:00).</p><a href="/">Вернуться на сайт</a></div></body></html>'
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ status: 'ok', telegram: tgData })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ status: 'error', message: err.message })
    };
  }
};
