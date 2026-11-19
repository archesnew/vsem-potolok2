const http = require('http');
const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');

const TOKEN   = '9239538519:AAF6BkSselHXNd4LKe4DUm6E82ucg0Lamow';
const CHAT_ID = '-5142591306';

http.createServer(function(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.method !== 'POST')    { res.writeHead(404); res.end(); return; }

  var body = '';
  req.on('data', function(c){ body += c; });
  req.on('end', function(){
    var d = {};
    try { d = JSON.parse(body); } catch(e) {}

    var lines = ['Новая заявка с сайта'];
    if (d.name)  lines.push('Имя: '    + d.name);
    if (d.phone) lines.push('Тел: '     + d.phone);
    if (d.calc)  lines.push('Расчет: '  + d.calc);
    if (d.form)  lines.push('Форма: '   + d.form);
    if (d.page)  lines.push('Страница: '+ d.page);
    var text = lines.join('\n');

    // Write payload to temp file, then PowerShell reads it
    var tmpFile = path.join(os.tmpdir(), 'tg_lead_' + Date.now() + '.json');
    var payload = JSON.stringify({ chat_id: CHAT_ID, text: text });
    fs.writeFileSync(tmpFile, payload, 'utf8');

    var cmd = 'powershell -NoProfile -Command "' +
      '$body = Get-Content -Path \'' + tmpFile + '\' -Raw -Encoding UTF8; ' +
      'Invoke-RestMethod -Uri \'https://api.telegram.org/bot' + TOKEN + '/sendMessage\'' +
      ' -Method POST -Body $body -ContentType \'application/json; charset=utf-8\'"';

    exec(cmd, { timeout: 15000 }, function(err, stdout, stderr) {
      fs.unlink(tmpFile, function(){});
      if (err) {
        console.error('Error:', err.message, stderr);
        res.writeHead(500);
        res.end(JSON.stringify({ error: 'telegram error' }));
      } else {
        console.log('OK:', stdout.trim());
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok' }));
      }
    });
  });
}).listen(3001, function(){ console.log('Proxy on http://localhost:3001'); });
