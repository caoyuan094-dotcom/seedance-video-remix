#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/seedance-video-remix}"
APP_USER="${APP_USER:-seedanceapp}"
SERVICE_NAME="${SERVICE_NAME:-seedance-video-remix}"
PORT="${PORT:-3012}"
INSTALL_NGINX="${INSTALL_NGINX:-0}"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root: sudo bash deploy/install-server.sh"
  exit 1
fi

apt-get update
apt-get install -y ca-certificates curl

if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

if ! command -v npm >/dev/null 2>&1; then
  apt-get install -y npm
fi

if ! id "$APP_USER" >/dev/null 2>&1; then
  useradd --system --create-home --shell /usr/sbin/nologin "$APP_USER"
fi

mkdir -p "$APP_DIR"

if [ ! -f "$APP_DIR/.env.production" ]; then
  if [ -f "$APP_DIR/.env.production.example" ]; then
    cp "$APP_DIR/.env.production.example" "$APP_DIR/.env.production"
  elif [ -f "$APP_DIR/.env.example" ]; then
    cp "$APP_DIR/.env.example" "$APP_DIR/.env.production"
  else
    touch "$APP_DIR/.env.production"
  fi
  chmod 600 "$APP_DIR/.env.production"
  echo "Created $APP_DIR/.env.production. Fill API keys before restarting the service."
fi

cd "$APP_DIR"
npm ci
npm run build

chown -R "$APP_USER":"$APP_USER" "$APP_DIR"
chmod 600 "$APP_DIR/.env.production"

cat >/etc/systemd/system/"$SERVICE_NAME".service <<SERVICE
[Unit]
Description=Seedance Video Remix Workbench
After=network.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=HOSTNAME=0.0.0.0
Environment=PORT=$PORT
EnvironmentFile=$APP_DIR/.env.production
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
SERVICE

systemctl daemon-reload
systemctl enable "$SERVICE_NAME"
systemctl restart "$SERVICE_NAME"

if [ "$INSTALL_NGINX" = "1" ]; then
  apt-get install -y nginx
  cat >/etc/nginx/sites-available/"$SERVICE_NAME" <<NGINX
server {
  listen 80;
  server_name _;

  client_max_body_size 500m;
  proxy_read_timeout 300s;
  proxy_connect_timeout 300s;
  proxy_send_timeout 300s;

  location / {
    proxy_pass http://127.0.0.1:$PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }
}
NGINX

  ln -sf /etc/nginx/sites-available/"$SERVICE_NAME" /etc/nginx/sites-enabled/"$SERVICE_NAME"
  nginx -t
  systemctl reload nginx
fi

echo "Service started: $SERVICE_NAME"
echo "Check status: systemctl status $SERVICE_NAME --no-pager"
echo "Logs: journalctl -u $SERVICE_NAME -f"
echo "Local URL: http://127.0.0.1:$PORT"
echo "Public URL: http://SERVER_PUBLIC_IP:$PORT"
