#!/usr/bin/env bash
set -euo pipefail

# Автоустановка сайта + CRM «Всем-Потолок» на чистый VPS Timeweb (Ubuntu 22.04 / 24.04)
# Запуск: sudo bash deploy/setup-vps.sh

APP_DIR="/opt/vsem-potolok"
REPO_URL="${REPO_URL:-https://github.com/archesnew/vsem-potolok2.git}"

echo "==> 1. Настройка swap 1 ГБ (для VPS с 1 ГБ RAM) и базовых пакетов"
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
apt-get update -y
apt-get install -y curl git ufw debian-keyring debian-archive-keyring apt-transport-https

echo "==> 2. Установка Node.js 22 LTS"
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v

echo "==> 3. Установка Caddy (авто-SSL Let's Encrypt)"
if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

echo "==> 4. Клонирование / обновление репозитория в $APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" pull --ff-only
else
  git clone "$REPO_URL" "$APP_DIR"
fi

mkdir -p "$APP_DIR/data/recordings"

if [ ! -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/deploy/.env.example" "$APP_DIR/.env"
  chmod 600 "$APP_DIR/.env"
  echo "!!! Создан $APP_DIR/.env — обязательно заполните пароли и ключи: nano $APP_DIR/.env"
fi

echo "==> 5. Настройка systemd и Caddy"
cp "$APP_DIR/deploy/vsem-potolok.service" /etc/systemd/system/vsem-potolok.service
cp "$APP_DIR/deploy/Caddyfile" /etc/caddy/Caddyfile

systemctl daemon-reload
systemctl enable --now vsem-potolok
systemctl reload caddy || systemctl restart caddy

echo "==> 6. Настройка фаервола (SSH 22, HTTP 80, HTTPS 443)"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> ГОТОВО! Проверьте статус:"
systemctl status vsem-potolok --no-pager -l
echo "Локальная проверка: curl -s http://127.0.0.1:3000/health"
