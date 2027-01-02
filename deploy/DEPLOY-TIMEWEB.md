# Деплой «Всем-Потолок» (сайт + CRM + ВАТС Летай) на VPS Timeweb Cloud

## 1. Какой VPS выбрать в Timeweb Cloud
- **ОС:** Ubuntu 24.04 LTS (чистый образ)
- **Локация:** Россия (Москва или Санкт-Петербург)
- **Тариф:** минимум **1–2 vCPU / 2 ГБ RAM / 30 ГБ NVMe** — этого с запасом хватит на сайт, CRM, Telegram-бота и архив тысяч `.mp3` записей звонков Летай.

## 2. Настройка DNS домена
В панели управления доменом (`всем-потолок.рф` / `xn----ctbjveepabgsr.xn--p1ai`) укажите **A-записи**:
- `@` → `<IP вашего VPS>`
- `www` → `<IP вашего VPS>`

## 3. Первый запуск на VPS (3 команды)
Подключитесь к серверу по SSH (`ssh root@<IP_VPS>`) и выполните:

```bash
git clone https://github.com/archesnew/vsem-potolok2.git /opt/vsem-potolok
sudo bash /opt/vsem-potolok/deploy/setup-vps.sh
nano /opt/vsem-potolok/.env
```

В файле `.env` обязательно пропишите:
- `CRM_PASSWORD` — пароль входа в `/zamer-demo/` (логин `admin`)
- `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`
- `VATS_API_URL`, `VATS_API_KEY`, `VATS_CRM_TOKEN`, `VATS_DEFAULT_USER` (когда получите от Летай)

После сохранения `.env` перезапустите сервис:
```bash
sudo systemctl restart vsem-potolok
```

Caddy автоматически получит бесплатный SSL-сертификат Let's Encrypt для `https://всем-потолок.рф`.

## 4. Обновление сайта и CRM в будущем (1 команда)
```bash
cd /opt/vsem-potolok && git pull && sudo systemctl restart vsem-potolok
```

## 5. Бэкап базы CRM и записей звонков
Все живые данные лежат в одной папке `/opt/vsem-potolok/data/`:
- `crm-state.json` — замеры, комнаты, прайс, склад
- `crm-leads.json` — заявки с сайта и звонки
- `vats-calls.json` + `recordings/*.mp3` — журнал и архив записей ВАТС Летай
