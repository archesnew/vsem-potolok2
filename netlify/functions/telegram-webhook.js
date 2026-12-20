const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '9239538519:AAF6BkSselHXNd4LKe4DUm6E82ucg0Lamow';

const esc = (s) => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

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

function extractMessengerRow(replyMarkup) {
  const rows = replyMarkup && replyMarkup.inline_keyboard;
  if (!Array.isArray(rows) || !rows.length) return null;
  const first = rows[0];
  if (Array.isArray(first) && first.some((b) => b && b.url)) return first;
  return null;
}

function buildStatusKeyboard(status, tsMin, cityCode, attempt, messengerRow) {
  const rows = [];
  if (messengerRow) rows.push(messengerRow);

  if (status === 'called') {
    rows.push([
      { text: '📏 Назначил замер', callback_data: `st:measured:${tsMin}:${cityCode}` },
      { text: '🗑 Отказ', callback_data: `st:rejected:${tsMin}:${cityCode}` }
    ]);
    rows.push([
      { text: '↩️ Вернуть в новые', callback_data: `st:reset:${tsMin}:${cityCode}` }
    ]);
  } else if (status === 'noanswer') {
    const nextAttempt = (attempt || 1) + 1;
    rows.push([
      { text: '✅ Позвонил', callback_data: `st:called:${tsMin}:${cityCode}` },
      { text: `📵 Недозвон (${nextAttempt})`, callback_data: `st:noanswer:${tsMin}:${cityCode}:${nextAttempt}` }
    ]);
    rows.push([
      { text: '📏 Замер', callback_data: `st:measured:${tsMin}:${cityCode}` },
      { text: '🗑 Отказ', callback_data: `st:rejected:${tsMin}:${cityCode}` }
    ]);
  } else if (status === 'measured' || status === 'rejected') {
    rows.push([
      { text: '↩️ Вернуть в новые', callback_data: `st:reset:${tsMin}:${cityCode}` }
    ]);
  } else {
    rows.push([
      { text: '✅ Позвонил', callback_data: `st:called:${tsMin}:${cityCode}` },
      { text: '📏 Замер', callback_data: `st:measured:${tsMin}:${cityCode}` }
    ]);
    rows.push([
      { text: '📵 Недозвон', callback_data: `st:noanswer:${tsMin}:${cityCode}:1` },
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

exports.handler = async function (event) {
  const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8' };

  // One-click webhook registration: GET /.netlify/functions/telegram-webhook?setup=1
  if (event.httpMethod === 'GET') {
    const qs = event.queryStringParameters || {};
    if (qs.setup === '1') {
      const host = event.headers && (event.headers['x-forwarded-host'] || event.headers.host);
      const webhookUrl = `https://${host}/.netlify/functions/telegram-webhook`;
      const result = await tgCall('setWebhook', {
        url: webhookUrl,
        allowed_updates: ['callback_query']
      });
      return {
        statusCode: 200,
        headers: jsonHeaders,
        body: JSON.stringify({ webhookUrl, result })
      };
    }
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true }) };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: jsonHeaders, body: JSON.stringify({ ok: false }) };
  }

  let update = {};
  try {
    update = JSON.parse(event.body || '{}');
  } catch (e) {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true }) };
  }

  const cq = update.callback_query;
  if (!cq || !cq.data || !cq.data.startsWith('st:')) {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true }) };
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
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true }) };
  }

  // Extract lead #ID from original first line if present
  const origLines = msg.text.split('\n');
  const idMatch = (origLines[0] || '').match(/#\d+/);
  const idTag = idMatch ? `  <code>${idMatch[0]}</code>` : '';

  // Rebuild body preserving all lines after the first status line
  const restLines = origLines.slice(1).map((line) => esc(line));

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

  // Strip previous manager line (👨‍💼 ...) and keep phone 1-tap copyable via <code>
  const cleanedRest = restLines
    .filter((l) => !l.startsWith('👨‍💼 '))
    .map((l) => l.replace(/(\+7[\d\s()-]{10,18})/g, '<code>$1</code>'));
  const newText = statusHeader + '\n' + cleanedRest.join('\n');
  const messengerRow = extractMessengerRow(msg.reply_markup);
  const newMarkup = buildStatusKeyboard(action, tsMin, cityCode, attempt, messengerRow);

  await tgCall('editMessageText', {
    chat_id: msg.chat.id,
    message_id: msg.message_id,
    text: newText,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: newMarkup
  });

  await tgCall('answerCallbackQuery', {
    callback_query_id: cq.id,
    text: toastText
  });

  return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true }) };
};
