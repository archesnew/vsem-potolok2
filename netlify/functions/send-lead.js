exports.handler = async function(event, context) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  const TOKEN = '9239538519:AAF6BkSselHXNd4LKe4DUm6E82ucg0Lamow';
  const CHAT_ID = '-5142591306';

  let d = {};
  try {
    d = JSON.parse(event.body || '{}');
  } catch(e) {
    d = {};
  }

  const lines = ['🔔 Новая заявка с сайта'];
  if (d.name) lines.push('👤 Имя: ' + d.name);
  if (d.phone) lines.push('📞 Тел: ' + d.phone);
  if (d.gift) lines.push('🎁 Подарок: ' + d.gift);
  if (d.slot) lines.push('📅 Время замера: ' + d.slot);
  if (d.calc) lines.push('💰 Расчёт: ' + d.calc);
  if (d.time) lines.push('⏰ Время: ' + d.time);
  if (d.form) lines.push('📋 Форма: ' + d.form);
  if (d.page) lines.push('🌐 Страница: ' + d.page);
  const text = lines.join('\n');

  try {
    const tgUrl = 'https://api.telegram.org/bot' + TOKEN + '/sendMessage';
    const response = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT_ID, text: text })
    });
    const tgData = await response.json();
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