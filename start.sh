#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

export NO_PROXY="127.0.0.1,localhost,::1,${NO_PROXY:-}"
export no_proxy="$NO_PROXY"

if [ ! -f ".env.local" ] && [ -f ".env.example" ]; then
  cp .env.example .env.local
  echo "已创建 .env.local，请填写 Seedance API 配置后再生成视频。"
fi

PORT="${PORT:-3012}"
HOST="${HOST:-127.0.0.1}"
URL="http://${HOST}:${PORT}"

if [ ! -d "node_modules" ]; then
  echo "正在安装依赖..."
  npm install
fi

OLD_PID="$(lsof -tiTCP:${PORT} -sTCP:LISTEN || true)"
if [ -n "$OLD_PID" ]; then
  echo "检测到 ${PORT} 端口已有旧服务，正在关闭..."
  kill $OLD_PID || true
  sleep 1
fi

echo "启动商品视频复刻生成器..."
echo "访问地址：${URL}"
echo "备用地址：http://localhost:${PORT}"
echo "提示：会议记录软件请使用它自己的项目目录和端口，不要共用本目录。"
npm run dev
