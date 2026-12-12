exports.handler = async function(event, context) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  // Only allow POST requests; ignore GET/HEAD crawlers & scanners without triggering Telegram
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Method Not Allowed' })
    };
  }

  const TOKEN = '9239538519:AAF6BkSselHXNd4LKe4DUm6E82ucg0Lamow';
  const CHAT_ID = '-5142591306';

  let rawBody = event.body || '';
  if (event.isBase64Encoded && rawBody) {
    rawBody = Buffer.from(rawBody, 'base64').toString('utf8');
  }

  let d = {};
  const contentType = (event.headers && (event.headers['content-type'] || event.headers['Content-Type']) || '').toLowerCase();

  if (rawBody.trim()) {
    if (contentType.includes('application/x-www-form-urlencoded') && !rawBody.trim().startsWith('{')) {
      const params = new URLSearchParams(rawBody);
      for (const [k, v] of params.entries()) {
        d[k] = v;
      }
    } else {
      try {
        d = JSON.parse(rawBody);
      } catch (e) {
        // Fallback for URL-encoded native form submissions when Content-Type header is omitted/custom
        const params = new URLSearchParams(rawBody);
        for (const [k, v] of params.entries()) {
          d[k] = v;
        }
      }
    }
  }

  if (!d || typeof d !== 'object') {
    d = {};
  }

  const clean = (v) => (typeof v === 'string' ? v.trim() : (v != null ? String(v).trim() : ''));

  // Honeypot anti-spam check
  if (clean(d.company_url)) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ status: 'ok' })
    };
  }

  const name = clean(d.name);
  const phone = clean(d.phone);
  const gift = clean(d.gift);
  const slot = clean(d.slot);
  const calc = clean(d.calc);
  const lightScheme = clean(d.light_scheme);
  const comment = clean(d.comment || d.message);
  const time = clean(d.time);
  const contactVia = clean(d.contact_via);
  const form = clean(d.form || d.form_type);
  const page = clean(d.page);
  const rawCity = clean(d.city).toLowerCase();
  const isPenza = rawCity === 'penza' || rawCity === 'пенза' || page.startsWith('/penza');
  const cityLabel = isPenza ? 'Пенза' : 'Казань';

  // Reject empty payloads so blank notifications never reach Telegram
  if (!phone && !name && !calc && !comment && !lightScheme) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ status: 'error', message: 'Empty lead payload' })
    };
  }

  const lines = [
    isPenza
      ? '🔴🔴🔴 <b>ПЕНЗА · НОВАЯ ЗАЯВКА</b> 🔴🔴🔴'
      : '🟢🟢🟢 <b>КАЗАНЬ · НОВАЯ ЗАЯВКА</b> 🟢🟢🟢',
    '🏙 <b>Город:</b> ' + cityLabel
  ];
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (name) lines.push('👤 Имя: ' + esc(name));
  if (phone) lines.push('📞 Тел: <b>' + esc(phone) + '</b>');
  if (gift) lines.push('🎁 Подарок: ' + esc(gift));
  if (slot) lines.push('📅 Время замера: ' + esc(slot));
  if (calc) lines.push('💰 Расчёт: ' + esc(calc));
  if (lightScheme) lines.push('💡 Схема света: ' + esc(lightScheme));
  if (comment) lines.push('💬 Комментарий: ' + esc(comment));
  if (time) lines.push('⏰ Время: ' + esc(time));
  if (contactVia) lines.push('📲 Способ связи: ' + esc(contactVia));
  if (form) lines.push('📋 Форма: ' + esc(form));
  if (page) lines.push('🌐 Страница: ' + esc(page));
  const text = lines.join('\n');

  try {
    const tgUrl = 'https://api.telegram.org/bot' + TOKEN + '/sendMessage';
    const response = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT_ID, text: text, parse_mode: 'HTML' })
    });
    const tgData = await response.json();

    const accept = (event.headers && (event.headers['accept'] || event.headers['Accept']) || '').toLowerCase();
    if (accept.includes('text/html') && !accept.includes('application/json')) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Заявка принята — Всем-Потолок</title><style>body{font-family:sans-serif;background:#062619;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;text-align:center}.card{background:#0E3625;padding:36px;border-radius:20px;max-width:440px;border:1px solid rgba(255,255,255,.15)}a{display:inline-block;margin-top:20px;background:#FFD400;color:#062619;text-decoration:none;padding:12px 24px;border-radius:99px;font-weight:700}</style></head><body><div class="card"><h2>Заявка отправлена!</h2><p>Спасибо за обращение. Специалист свяжется с вами в ближайшее рабочее время (ежедневно с 9:00 до 21:00).</p><a href="/">Вернуться на сайт</a></div></body></html>'
      };
    }

    return {
      statusCode: 200,
      headers: headers,
      body: JSON.stringify({ status: 'ok', telegram: tgData })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: headers,
      body: JSON.stringify({ status: 'error', message: err.message })
    };
  }
};